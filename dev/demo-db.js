/* 미리보기·테스트용 가짜 서버. 새로고침하면 처음 상태로 돌아간다. 실제 사이트에는 들어가지 않는다 */
const DB = (() => {
  'use strict';
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); };
  let n = 0;
  const id = () => 'demo-' + ++n;
  const ing = (name, qty, category, exp, x = {}) => ({ id: id(), name, qty, category, expiry: exp == null ? null : day(exp), link: null, in_fridge: true, is_pick: false, ...x });
  const rec = (name, minutes, servings, ings, steps, x = {}) => ({ id: id(), name, minutes, servings, ingredients: Core.splitIngs(ings), steps, substitutes: [], memo: null, why: null, source: 'mine', source_url: null, favorite: false, created_at: new Date(Date.now() - n * 1e5).toISOString(), ...x });
  const T = {
    ingredients: [
      ing('두부', '1모', '가공식품', 1), ing('대파', '1단', '채소', 2), ing('계란', '8개', '유제품·달걀', 9), ing('김치', '반 포기', '가공식품', null),
      ing('돼지고기', '300g', '육류', 0), ing('양파', '3개', '채소', 12), ing('즉석밥', '4개', '가공식품', 120), ing('고추장', '1통', '양념·소스', 200),
      ing('우유', '900ml', '유제품·달걀', -1), ing('소면', '1봉', '가공식품', null, { in_fridge: false }),
    ],
    recipes: [
      rec('김치볶음밥', 15, 1, '밥 1공기, 김치 100g, 대파 1/3대, 식용유 1큰술, 간장 1/2큰술, 계란 1개', ['김치는 잘게 썰고 대파는 송송 썰어요.', '팬에 식용유를 두르고 중불에서 대파를 1분 볶아 파기름을 내요.', '김치를 넣고 3분 볶다가 밥과 간장을 넣어 고루 볶아요.', '계란 프라이를 올려 마무리해요.'], { favorite: true, substitutes: ['식용유 대신 버터를 쓰면 더 고소해요'] }),
      rec('두부조림', 20, 2, '두부 1모, 간장 2큰술, 고춧가루 1큰술, 설탕 1작은술, 대파 1/2대, 물 100ml', ['두부를 도톰하게 썰어 물기를 닦아요.', '중불에서 두부를 앞뒤로 4분씩 노릇하게 구워요.', '간장, 고춧가루, 설탕, 물을 섞어 양념장을 만들어요.', '양념장과 대파를 넣고 5분 자작하게 졸여요.']),
      rec('간장 비빔국수', 15, 1, '소면 100g, 간장 1큰술, 참기름 1작은술, 설탕 1작은술, 대파 1/3대', ['소면을 끓는 물에 3분 삶아 찬물에 헹궈요.', '간장, 참기름, 설탕을 섞어 양념을 만들어요.', '소면에 양념을 버무리고 대파를 올려요.'], { source: 'sns' }),
    ],
    shopping_items: [{ id: id(), name: '애호박', amount: '1개', from_recipe: '된장찌개', done: false }],
  };
  const canned = { recommend: [
    { name: '돼지고기 두부 김치찜', minutes: 30, servings: 2, why: '오늘까지인 돼지고기와 내일까지인 두부를 한 번에 써요.', ingredients: Core.splitIngs('돼지고기 300g, 두부 1모, 김치 200g, 대파 1/2대, 고춧가루 1큰술, 물 300ml'), steps: ['냄비에 돼지고기를 넣고 중불에서 3분 볶아요.', '김치와 고춧가루를 넣고 3분 더 볶아요.', '물을 붓고 뚜껑을 덮어 약불에서 15분 끓여요.', '두부와 대파를 올리고 5분 더 끓여 마무리해요.'], substitutes: ['돼지고기 대신 참치캔을 써도 좋아요'] },
    { name: '대파 계란국', minutes: 10, servings: 2, why: '대파가 시들기 전에 가볍게 끓이기 좋아요.', ingredients: Core.splitIngs('계란 2개, 대파 1/2대, 물 600ml, 간장 1큰술, 소금 약간'), steps: ['물을 끓이고 간장을 넣어요.', '계란을 풀어 천천히 둘러 넣고 1분 그대로 둬요.', '대파와 소금을 넣고 불을 꺼요.'], substitutes: [] },
    { name: '제육볶음', minutes: 25, servings: 2, why: '애호박만 사면 푸짐해져요.', ingredients: Core.splitIngs('돼지고기 300g, 양파 1개, 애호박 1/2개, 고추장 2큰술, 간장 1큰술, 설탕 1큰술'), steps: ['고추장, 간장, 설탕을 섞어 돼지고기를 10분 재워요.', '센 불에서 고기를 5분 볶아요.', '양파와 애호박을 넣고 3분 더 볶아요.'], substitutes: ['애호박 대신 양배추를 써도 좋아요'] }],
    import: { name: '들기름 막국수', minutes: 15, servings: 1, ingredients: Core.splitIngs('메밀면 100g, 들기름 2큰술, 간장 1큰술, 깨 1큰술, 김가루 약간'), steps: ['메밀면을 4분 삶아 찬물에 헹궈요.', '들기름과 간장에 버무려요.', '깨와 김가루를 올려요.'], substitutes: [] } };
  const wait = (ms = 60) => new Promise((r) => setTimeout(r, ms));
  let staples = null, used = 1;
  const copy = (x) => JSON.parse(JSON.stringify(x));
  return {
    available: true, demo: true, _t: T,
    onUser(cb) { this._cb = cb; setTimeout(() => cb(location.hash === '#login' ? null : { id: 'demo', email: 'demo@example.com' }), 0); },
    async signIn() { this._cb({ id: 'demo', email: 'demo@example.com' }); }, async sendLink() {}, async kakao() {}, async signOut() { this._cb(null); }, async setPassword() {},
    kakaoOn: async () => false,
    async load() { await wait(); if (this.failLoad) throw new Error('x'); return copy({ ings: T.ingredients, recipes: T.recipes, shop: T.shopping_items, staples, admin: false }); },
    picks: async () => [{ id: 'p1', name: '들기름', category: '양념·소스', link: 'https://example.com/' }],
    usedToday: async () => used,
    async insert(t, rows) { await wait(); const r = rows.map((x) => ({ in_fridge: true, done: false, favorite: false, created_at: new Date().toISOString(), ...x, id: id() })); T[t].push(...r); return copy(r); },
    async update(t, i, p) { await wait(); const r = T[t].find((x) => x.id === i); Object.assign(r, p); return copy(r); },
    async remove(t, ids) { await wait(); T[t] = T[t].filter((x) => !ids.includes(x.id)); },
    async saveStaples(_u, l) { staples = l; },
    noteData: async () => null,
    async askFree(b, signal) { await wait(700); if (signal?.aborted) throw new DOMException('', 'AbortError'); used++; return { text: JSON.stringify(canned[b.task]), used, limit: 5 }; },
  };
})();
