/* AI에게 보내는 문구와 답 읽기.
   내 키로 쓸 때만 여기 문구를 쓰고, 관리자가 서버 키로 쓸 때는 서버 함수(recommend)가 같은 문구를 만든다. */
const AI = (() => {
  'use strict';
  const MODELS = [['claude-sonnet-5-6', 'Claude Sonnet 5.6 (품질 우선)'], ['claude-haiku-4-5-20251001', 'Claude Haiku 4.5 (빠르고 저렴)']];

  function buildPrompt(items, staples, mode, wish, servings = 2) {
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
  const IMPORT_PROMPT = `아래는 사용자가 SNS(인스타그램, 유튜브, 블로그 등)에서 본 레시피의 본문 또는 캡처 이미지입니다.
여기서 레시피 하나를 찾아 정리하세요. 본문에 없는 재료나 단계는 지어내지 마세요. 해시태그, 광고, 인사말은 빼세요.
재료명은 한국 마트에서 쓰는 짧은 일반 명사로, 양은 amount에 따로 쓰세요(예: {"name":"대파","amount":"1/2대"}).
조리 시간이 안 나와 있으면 단계를 보고 대략 추정하세요. 몇 인분인지 안 나와 있으면 servings는 2로 쓰세요. 본문에 대체 재료나 팁이 있으면 substitutes에 쓰세요.
레시피를 찾을 수 없으면 {"error":"레시피를 찾지 못했어요"}만 답하세요.
다른 말 없이 JSON 객체 하나만 답하세요. 형식:
{"name":"요리 이름","minutes":15,"servings":2,"ingredients":[{"name":"계란","amount":"2개"}],"steps":["1단계 설명","2단계 설명"],"substitutes":[]}`;

  const list = (v) => (Array.isArray(v) ? v : []);
  const int = (v, max) => { const n = Math.round(Number(v)); return n >= 1 && n <= max ? n : null; };
  function clean(r) {
    return {
      name: String(r.name).slice(0, 80), minutes: int(r.minutes, 600), servings: int(r.servings, 20) || 2,
      why: r.why ? String(r.why).slice(0, 300) : '',
      ingredients: list(r.ingredients).map((x) => (typeof x === 'string' ? { name: x, amount: '' } : { name: String(x?.name || ''), amount: String(x?.amount || '') })).filter((x) => x.name),
      steps: list(r.steps).map(String).filter(Boolean),
      substitutes: list(r.substitutes).map(String).filter(Boolean),
    };
  }
  // 답에서 JSON만 꺼내 정리
  function parse(text) {
    const raw = String(text || ''), tries = [raw.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1], raw.slice(raw.search(/\[\s*\{/)), raw.slice(raw.indexOf('{'))];
    let d;
    for (const t of tries.filter(Boolean).flatMap((x) => [x, x.replace(/[“”]/g, '"')])) {
      try { d = JSON.parse(t.slice(t.search(/[[{]/), Math.max(t.lastIndexOf(']'), t.lastIndexOf('}')) + 1)); break; } catch { /* 다음 방법 */ }
    }
    if (!d || typeof d !== 'object') throw { code: 'parse' };
    if (d && d.error) throw { code: 'none', message: String(d.error) };
    if (!Array.isArray(d)) d = d.recipes || [d];
    return d.filter((r) => r && r.name).map(clean);
  }

  async function direct({ key, model, content, signal }) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal,
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model, max_tokens: 5000, messages: [{ role: 'user', content }] }),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw { code: res.status === 401 ? 'badkey' : 'api', message: out?.error?.message };
    return (out.content || []).map((c) => c.text || '').join('');
  }
  return { MODELS, buildPrompt, IMPORT_PROMPT, clean, parse, direct };
})();
if (typeof module !== 'undefined') module.exports = AI;
