/* 붙여넣은 글을 레시피 칸으로 나누는 코드.
   1) AI가 정해진 JSON 형식으로 준 답 → 그대로 읽기
   2) 그 밖의 글 → "재료", "만드는 법", 번호 목록 같은 단서로 나누기
   양(qty)은 "100", "1/3" 같은 글자로 돌려주고, 숫자 변환은 폼 저장 때 합니다. */
const RecipeImporter = (() => {
  'use strict';

  const FORMAT = `{
  "title": "요리 이름",
  "minutes": 15,
  "servings": 1,
  "category": "'매일의 한 끼' 또는 '간단 요리' 중 하나, 애매하면 빈 문자열",
  "ingredients": [{ "name": "소면", "qty": "100", "unit": "g" }],
  "steps": ["한 단계씩 한 문장으로"],
  "substitutes": ["대파 대신 쪽파를 써도 좋아요"]
}

규칙: qty는 숫자나 "1/3" 같은 분수만 적어줘. '약간'처럼 양이 없으면 qty는 ""로 두고 unit에 "약간"이라고 적어줘. steps에는 번호를 붙이지 마.`;

  // 이미 받은(또는 지금 요청하는) 레시피를 형식에 맞춰 달라는 문구
  const PROMPT = `위 레시피를 아래 JSON 형식으로만 답해줘. 설명이나 인사말 없이 JSON 하나만.
(아직 레시피가 없다면, 내가 요청한 요리의 레시피를 이 형식으로 써줘.)

${FORMAT}`;

  // 냉장고에 있는 재료로 만들 레시피를 추천해 달라는 문구
  function fridgePrompt(have, knownTitles = []) {
    const skip = knownTitles.length ? `\n이미 가지고 있는 레시피(${knownTitles.join(', ')})와는 다른 요리로 골라줘.` : '';
    return `지금 냉장고에 있는 재료야: ${have.join(', ')}

이 재료를 주로 써서 만들 수 있는 요리 하나를 골라 레시피를 알려줘.
소금, 설탕, 식용유, 물 같은 기본 양념은 있다고 봐도 돼.
없는 재료가 꼭 필요하면 2개까지만 쓰고, 그 재료를 뺄 때의 대체 방법을 substitutes에 적어줘.${skip}

답은 아래 JSON 형식으로만 해줘. 설명이나 인사말 없이 JSON 하나만.

${FORMAT}`;
  }

  const CATEGORIES = ['매일의 한 끼', '간단 요리'];
  const FRACS = { '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4' };
  const VAGUE = /^(.*\S)\s+(약간|조금|적당량|적당히|소량|취향껏|넉넉히|톡톡|한\s?줌|한\s?꼬집)$/;
  const NUM = '(?:\\d+\\s+)?\\d+(?:[./]\\d+)?';
  const SENTENCE = /[.!?~]$|요$|니다$/;

  const ING = /^(?:필요한\s*|준비\s*|주\s*|부\s*|기본\s*)?(?:재료|준비물|양념장?|소스|고명|토핑|ingredients)(?:\s*재료)?\s*(?:\([^)]*\))?\s*([:：])?\s*(.*)$/i;
  const STEP = /^(?:만드는\s*(?:법|방법|순서)|조리\s*(?:법|방법|순서|과정)|요리\s*(?:법|방법|순서)|만들기|순서|방법|레시피|instructions|directions|steps|method)\s*(?:\([^)]*\))?\s*([:：])?\s*(.*)$/i;
  const TIP = /^(?:꿀?팁|tips?|참고|대체\s*재료|메모|포인트|노트|notes?)\s*([:：])?\s*(.*)$/i;
  const META = /^(?:(?:총\s*)?(?:조리|소요|준비|요리)?\s*시간|분량|난이도|칼로리|인분)/;
  const STEP_NO = /^(?:(?:step\s*)?\d+\s*(?:단계)?\s*[.):：]|[①-⑳])\s*/i;

  const empty = () => ({ title: '', minutes: 0, servings: 0, category: '', ingredients: [], steps: [], substitutes: [], memo: '' });

  /* ---------- 재료 한 줄 → 이름·양·단위 ---------- */
  function parseIngredient(raw) {
    let s = String(raw)
      .replace(/[½⅓⅔¼¾]/g, (c) => ' ' + FRACS[c])
      .replace(/\s+/g, ' ')
      .trim();
    if (!s) return null;
    // "2~3큰술"은 앞의 숫자만 씀
    s = s.replace(/(\d)\s*[~\-–]\s*\d+(?:[./]\d+)?/, '$1');
    // 끝의 괄호 설명은 떼되, 양이 괄호 안에만 있으면 살림: "소면 (100g)"
    const paren = s.match(/\s*\(([^)]*)\)\s*$/);
    if (paren) {
      const head = s.slice(0, paren.index).trim();
      if (head) s = /\d/.test(head) || !/\d/.test(paren[1]) ? head : head + ' ' + paren[1];
    }
    const name = (t) => t.replace(/[\s:：\-–]+$/, '').trim();
    const qty = (t) => t.replace(/\s*\/\s*/, '/').trim();

    let m = s.match(new RegExp(`^(.*?)[\\s:：\\-–]*(${NUM})\\s*(\\D*)$`));
    if (m && name(m[1])) return { name: name(m[1]), qty: qty(m[2]), unit: m[3].trim() };
    m = s.match(new RegExp(`^(${NUM})\\s*(\\S+)\\s+(.+)$`)); // "2큰술 간장"
    if (m) return { name: name(m[3]), qty: qty(m[1]), unit: m[2] };
    m = s.match(/^(.*\S)\s+반\s*(\S+)$/); // "양파 반 개"
    if (m) return { name: name(m[1]), qty: '1/2', unit: m[2] };
    m = s.match(VAGUE); // "소금 약간"
    if (m) return { name: name(m[1]), qty: '', unit: m[2] };
    return { name: name(s), qty: '', unit: '' };
  }

  /* ---------- 1) JSON 형식 ---------- */
  function fromJSON(text) {
    const a = text.indexOf('{');
    const b = text.lastIndexOf('}');
    if (a < 0 || b <= a) return null;
    let o;
    try {
      o = JSON.parse(text.slice(a, b + 1));
    } catch (e) {
      return null;
    }
    if (!o || typeof o !== 'object' || (!o.title && !Array.isArray(o.ingredients))) return null;
    const arr = (v) => (Array.isArray(v) ? v : []);
    const str = (v) => (v == null ? '' : String(v).trim());
    return {
      ...empty(),
      title: str(o.title),
      minutes: Math.max(0, Math.round(Number(o.minutes) || 0)),
      servings: Math.max(0, Math.round(Number(o.servings) || 0)),
      category: CATEGORIES.includes(str(o.category)) ? str(o.category) : '',
      ingredients: arr(o.ingredients)
        .map((i) => (i && typeof i === 'object' ? { name: str(i.name), qty: str(i.qty), unit: str(i.unit) } : parseIngredient(str(i))))
        .filter((i) => i && i.name),
      steps: arr(o.steps).map((s) => str(s).replace(STEP_NO, '')).filter(Boolean),
      substitutes: arr(o.substitutes).map(str).filter(Boolean),
      memo: str(o.memo),
    };
  }

  /* ---------- 2) 일반 글 ---------- */
  function header(re, line) {
    const m = line.match(re);
    if (!m) return null;
    const rest = (m[2] || '').trim();
    if (!rest) return { rest: '' };
    if (m[1]) return { rest }; // "재료: 소면 100g, …"
    if (/^\(?\d+\s*인분\s*(?:기준)?\)?$/.test(rest)) return { rest: '' }; // "재료 2인분"
    return null;
  }

  function fromText(text) {
    const out = empty();
    const pre = [];
    const rawSteps = [];
    const memo = [];
    let section = 'pre';
    let blank = false;
    let anyHeader = false;

    const addIngredients = (line) =>
      line
        .split(/,\s*(?![^()]*\))/)
        .map((p) => p.replace(STEP_NO, '').trim())
        .filter((p) => p && !(SENTENCE.test(p) && !/\d/.test(p)))
        .forEach((p) => {
          const ing = parseIngredient(p);
          if (ing && ing.name) out.ingredients.push(ing);
        });

    for (const rawLine of text.replace(/\r/g, '').split('\n')) {
      if (!rawLine.trim()) {
        blank = true;
        continue;
      }
      const afterBlank = blank;
      blank = false;
      let line = rawLine.replace(/\*\*|__|`/g, '').trim();
      if (/^[-=_*\s]{3,}$/.test(line)) continue; // 구분선
      const bullet = /^[-*•·▪◦‣]\s+/.test(line);
      const heading = line.startsWith('#');
      // 글머리표·이모지·# 제거 (끝의 이모지도)
      line = line.replace(/^[^\p{L}\p{N}(]+/u, '').replace(/[^\p{L}\p{N}\p{P}]+$/u, '').trim();
      if (!line) continue;

      if (section !== 'steps') {
        const sv = line.match(/(\d+)\s*인분/);
        if (sv && !out.servings) out.servings = +sv[1];
      }

      let h;
      if ((h = header(ING, line))) section = 'ing';
      else if ((h = header(STEP, line))) section = 'steps';
      else if ((h = header(TIP, line))) section = 'tips';
      if (h) {
        anyHeader = true;
        if (!h.rest) continue;
        line = h.rest;
      }

      if (section !== 'steps' && (META.test(line) || (section === 'pre' && /\d+\s*(?:분(?!량)|시간)/.test(line)))) {
        if (!out.minutes) {
          const hr = line.match(/(\d+)\s*시간/);
          const mn = line.match(/(\d+)\s*분(?!량)/);
          out.minutes = (hr ? +hr[1] * 60 : 0) + (mn ? +mn[1] : 0);
        }
        if (META.test(line)) continue;
      }

      if (section === 'pre') pre.push({ line, bullet, heading, numbered: STEP_NO.test(line) });
      else if (section === 'ing') addIngredients(line);
      else if (section === 'steps') rawSteps.push({ text: line.replace(STEP_NO, ''), numbered: STEP_NO.test(line), bullet, afterBlank });
      else {
        if (afterBlank && !bullet && !STEP_NO.test(line) && !h) continue; // 빈 줄 뒤의 맺음말
        const t = line.replace(STEP_NO, '');
        if (/대신|대체/.test(t)) out.substitutes.push(t);
        else memo.push(t);
      }
    }

    // 제목: 머리말 중 문장이 아닌 첫 줄
    const titleOk = (p) => !p.numbered && !p.bullet && p.line.length <= 40 && !SENTENCE.test(p.line);
    const titleLine = pre.find((p) => p.heading && titleOk(p)) || pre.find(titleOk);
    if (titleLine) {
      out.title = titleLine.line
        .replace(/\s*\([^)]*\)\s*$/, '')
        .replace(/[:：]$/, '')
        .replace(/\s*(?:레시피|만들기|만드는\s*법)$/, '')
        .trim();
    }

    // "재료/만드는 법" 제목이 전혀 없으면: 번호 줄은 순서, 글머리표 줄은 재료로 봄
    if (!anyHeader) {
      pre.forEach((p) => {
        if (p.numbered) rawSteps.push({ text: p.line.replace(STEP_NO, ''), numbered: true });
        else if (p.bullet) addIngredients(p.line);
      });
    }

    // 번호가 있는 글이면 번호 없는 줄은 앞 단계에 붙이고, 빈 줄 뒤의 맺음말은 버림
    const numberedMode = rawSteps.some((s) => s.numbered);
    rawSteps.forEach((s) => {
      if (!s.text) return;
      if (!numberedMode || s.numbered) out.steps.push(s.text);
      else if (out.steps.length && (s.bullet || !s.afterBlank)) out.steps[out.steps.length - 1] += ' ' + s.text;
    });

    out.memo = memo.join('\n');
    return out;
  }

  function parse(text) {
    const t = String(text || '').trim();
    if (!t) return null;
    const result = fromJSON(t) || fromJSON(t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'")) || fromText(t);
    return result.ingredients.length || result.steps.length ? result : null;
  }

  return { parse, parseIngredient, PROMPT, fridgePrompt };
})();
