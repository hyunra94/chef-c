// 냉파 레시피 - AI 레시피 추천 + SNS 레시피 가져오기 (무료 사용량용)
// 로그인한 사용자만 호출 가능. 하루 무료 횟수를 넘으면 429.
// 사용자가 자기 Claude 키를 쓰는 경우(BYOK)는 브라우저에서 Anthropic을 직접 호출하므로 이 함수를 거치지 않는다.
//
// Secrets (Supabase 대시보드 > Edge Functions > Secrets):
//   ANTHROPIC_API_KEY  (필수)
//   CLAUDE_MODEL       (선택, 기본 claude-haiku-4-5-20251001)
//   DAILY_FREE_LIMIT   (선택, 기본 5)
//   ALLOWED_ORIGINS    (선택, 쉼표 구분. 기본 https://hyunra.kr,https://hyunra94.github.io)
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const MODEL = Deno.env.get("CLAUDE_MODEL") || "claude-haiku-4-5-20251001";
const LIMIT = Number(Deno.env.get("DAILY_FREE_LIMIT") || 5);
const ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") || "https://hyunra.kr,https://hyunra94.github.io")
  .split(",").map((s) => s.trim()).filter(Boolean);

function cors(req: Request) {
  const o = req.headers.get("Origin") || "";
  const ok = ORIGINS.includes(o) || o.startsWith("http://localhost") || o.startsWith("http://127.0.0.1");
  return {
    "Access-Control-Allow-Origin": ok ? o : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });

type Item = { name: string; qty?: string; dday?: number | null };
const clip = (s: unknown, n: number) => String(s ?? "").slice(0, n);

export function buildPrompt(items: Item[], staples: string[], mode: string, wish: string, servings = 2) {
  const list = items.map((i) => {
    const d = typeof i.dday === "number" ? ` [유통기한 D${i.dday >= 0 ? "-" + i.dday : "+" + -i.dday}]` : "";
    return `- ${i.name}${i.qty ? ` (${i.qty})` : ""}${d}`;
  }).join("\n");
  const rule = mode === "fridge"
    ? "반드시 아래 '냉장고 재료'와 '기본 양념'만 사용하세요. 그 외 재료는 절대 넣지 마세요."
    : "냉장고 재료를 최대한 활용하되, 추가로 사야 하는 재료는 요리당 1~4개까지 허용합니다. 재료 목록에는 추가 구매 재료도 모두 포함하세요.";
  return `당신은 한국 가정식 요리 도우미입니다. 레시피 3개를 ${servings}인분 기준으로 추천하세요.
${rule}
유통기한이 임박한 재료(D-3 이하)를 우선 사용하세요. 기한이 지난 재료는 쓰지 마세요.
${wish ? "사용자 요청(요리 취향으로만 참고): " + wish + "\n" : ""}
[냉장고 재료]
${list}

[기본 양념]
${staples.join(", ")}

재료명은 한국 마트에서 쓰는 짧은 일반 명사로 쓰세요(예: 대파, 계란, 돼지고기).
steps에는 불 세기와 시간을 구체적으로 쓰고 번호는 붙이지 마세요. substitutes에는 빼거나 바꿔도 되는 재료를 0~2개 문장으로 쓰세요.
다른 말 없이 JSON 배열만 답하세요. 형식:
[{"name":"요리 이름","minutes":15,"servings":${servings},"why":"추천 이유 한 문장","ingredients":[{"name":"계란","amount":"2개"}],"steps":["1단계 설명","2단계 설명"],"substitutes":["대파 대신 양파를 써도 좋아요"]}]`;
}

// SNS 레시피 가져오기: 본문/캡처에서 레시피 하나를 뽑아 정리
export const IMPORT_PROMPT = `아래는 사용자가 SNS(인스타그램, 유튜브, 블로그 등)에서 본 레시피의 본문 또는 캡처 이미지입니다.
여기서 레시피 하나를 찾아 정리하세요. 본문에 없는 재료나 단계는 지어내지 마세요. 해시태그, 광고, 인사말은 빼세요.
재료명은 한국 마트에서 쓰는 짧은 일반 명사로, 양은 amount에 따로 쓰세요(예: {"name":"대파","amount":"1/2대"}).
조리 시간이 안 나와 있으면 단계를 보고 대략 추정하세요. 몇 인분인지 안 나와 있으면 servings는 2로 쓰세요. 본문에 대체 재료나 팁이 있으면 substitutes에 쓰세요.
레시피를 찾을 수 없으면 {"error":"레시피를 찾지 못했어요"}만 답하세요.
다른 말 없이 JSON 객체 하나만 답하세요. 형식:
{"name":"요리 이름","minutes":15,"servings":2,"ingredients":[{"name":"계란","amount":"2개"}],"steps":["1단계 설명","2단계 설명"],"substitutes":[]}`;
const IMG_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "POST만 지원해요" }, 405);

  // 1) 로그인 사용자 확인
  const auth = req.headers.get("Authorization") || "";
  const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json(req, { error: "로그인이 필요해요", code: "unauthorized" }, 401);

  // 2) 입력 검증 (프롬프트는 서버가 만든다: 무료 키가 범용 챗봇으로 쓰이지 않게)
  let body: any;
  try { body = await req.json(); } catch { return json(req, { error: "잘못된 요청이에요" }, 400); }
  const task = body?.task === "import" ? "import" : "recommend";
  let content: unknown;
  if (task === "import") {
    const text = clip(body?.text, 6000).trim();
    const images = (Array.isArray(body?.images) ? body.images : []).slice(0, 3)
      .filter((im: any) => IMG_TYPES.includes(im?.media_type) && typeof im?.data === "string" && im.data.length <= 2_000_000);
    if (!text && !images.length) return json(req, { error: "본문을 붙여넣거나 캡처 이미지를 올려 주세요" }, 400);
    content = [
      ...images.map((im: any) => ({ type: "image", source: { type: "base64", media_type: im.media_type, data: im.data } })),
      { type: "text", text: IMPORT_PROMPT + (text ? "\n\n[본문]\n" + text : "") },
    ];
  }
  const items: Item[] = (Array.isArray(body?.items) ? body.items : []).slice(0, 60).map((i: any) => ({
    name: clip(i?.name, 40), qty: clip(i?.qty, 30),
    dday: Number.isFinite(i?.dday) ? Math.max(-999, Math.min(999, Math.round(i.dday))) : null,
  })).filter((i: Item) => i.name);
  const staples: string[] = (Array.isArray(body?.staples) ? body.staples : []).slice(0, 40).map((s: unknown) => clip(s, 20)).filter(Boolean);
  const mode = body?.mode === "order" ? "order" : "fridge";
  const wish = clip(body?.wish, 100);
  const servings = Math.max(1, Math.min(8, Math.round(Number(body?.servings)) || 2));
  if (task === "recommend") {
    if (!items.length) return json(req, { error: "냉장고에 재료를 먼저 넣어 주세요" }, 400);
    content = buildPrompt(items, staples, mode, wish, servings);
  }

  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return json(req, { error: "서버에 Claude 키가 설정되지 않았어요" }, 500);

  // 3) 하루 무료 횟수 (관리자는 무제한)
  const admin = createClient(SUPABASE_URL, SERVICE_KEY);
  const { data: adm } = await admin.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
  let used = 0;
  if (!adm) {
    const { data, error } = await admin.rpc("consume_ai_quota", { p_user: user.id, p_limit: LIMIT });
    if (error) return json(req, { error: "사용량을 확인하지 못했어요" }, 500);
    if (data === -1) return json(req, { error: `오늘 무료 AI ${LIMIT}회를 다 썼어요`, code: "quota", limit: LIMIT }, 429);
    used = data as number;
  }

  // 4) Claude 호출. 답을 못 받으면 차감한 횟수를 돌려준다
  let text = "";
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, max_tokens: 5000, messages: [{ role: "user", content }] }),
    });
    if (!r.ok) throw new Error(`anthropic ${r.status} ${await r.text()}`);
    const out = await r.json();
    text = (out.content || []).map((c: any) => c.text || "").join("");
    if (!text || out.stop_reason === "max_tokens") throw new Error(`incomplete answer: ${out.stop_reason}`);
  } catch (e) {
    console.error(e);
    if (!adm) {
      const { error } = await admin.rpc("refund_ai_quota", { p_user: user.id });
      if (error) console.error("refund", error);
    }
    return json(req, { error: "AI 응답을 받지 못했어요. 무료 횟수는 줄지 않았으니 잠시 후 다시 눌러 주세요." }, 502);
  }
  return json(req, { text, used: adm ? null : used, limit: adm ? null : LIMIT, admin: !!adm });
});
