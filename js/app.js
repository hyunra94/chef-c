/* 화면과 동작. 계산은 core.js, AI 문구는 ai.js, 서버는 db.js */
(() => {
  'use strict';
  const { same, scale, splitIngs, joinIng, dday, seconds } = Core;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ls = {
    get(k) { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* 저장 공간 없음 */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* 무시 */ } },
  };
  const json = (t, d) => { try { return JSON.parse(t) ?? d; } catch { return d; } };
  const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const HEART = svg('<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>');
  const TABS = [
    ['today', '오늘', '<path d="M5 11h14a7 7 0 0 1-5 6.700V20h-4v-2.300A7 7 0 0 1 5 11z"/><path d="M9 7.500c0-1.500 1-1.500 1-3M14 7.500c0-1.500 1-1.500 1-3"/>'],
    ['fridge', '냉장고', '<rect x="5" y="2.500" width="14" height="19" rx="3"/><path d="M5 10h14M9 6v1.500M9 13v3"/>'],
    ['recipes', '레시피', '<path d="M5 4.500A1.500 1.500 0 0 1 6.500 3H19v18H6.500A1.500 1.500 0 0 1 5 19.500zM9 8h6M9 12h6"/>'],
    ['shop', '장보기', '<path d="M3 4h2.500l2.200 11h10.600l2-8H7"/><circle cx="9.500" cy="19" r="1.400"/><circle cx="17" cy="19" r="1.400"/>'],
  ];
  const CATS = ['채소', '육류', '해산물', '유제품·달걀', '가공식품', '양념·소스', '기타'];
  const STAPLES = ['소금', '설탕', '후추', '간장', '식용유', '참기름', '다진마늘', '고춧가루', '물'];
  const KEY_STORE = 'fridge_api_key', MODEL_STORE = 'fridge_claude_model', API_STORE = 'chefc_api', APP_STORE = 'chefc_app'; // 예전 앱과 같은 이름
  const WISHES = ['15분 안에', '매콤하게', '국물 있게', '아이도 먹게'];

  const S = {
    user: null, ready: false, loadError: false, tab: 'today', admin: false, ings: [], recipes: [], shop: [], staples: STAPLES.slice(), picks: [],
    mode: 'fridge', servings: 2, wish: '', ai: { fridge: [], order: [] }, aiErr: '', aiBusy: null, used: null, kakao: false,
    fFilter: 'in', rFilter: 'all', q: '', msg: '', loadedAt: 0,
  };

  /* ===== 공통 ===== */
  let toastT;
  function toast(m) {
    const t = $('#toast');
    ($$('dialog[open]').pop() || document.body).append(t); // 열린 창 위에도 보이게
    t.textContent = m; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600);
  }
  const live = () => S.ings.filter((i) => i.in_fridge);
  const itemFor = (n) => live().filter((i) => same(i.name, n)).sort((a, b) => (dday(a.expiry) ?? 9999) - (dday(b.expiry) ?? 9999))[0];
  const isStaple = (n) => S.staples.some((s) => same(s, n));
  const has = (n) => isStaple(n) || !!itemFor(n);
  const ingsOf = (r) => (r.ingredients || []).map((x) => (typeof x === 'string' ? { name: x, amount: '' } : x)).filter((x) => x && x.name);
  function score(r) {
    const all = ingsOf(r), miss = all.filter((x) => !has(x.name));
    const soon = all.filter((x) => { const d = dday(itemFor(x.name)?.expiry); return d !== null && d >= 0 && d <= 3; }).length;
    return { all, miss, soon };
  }
  const byDate = (l) => l.slice().sort((a, b) => (dday(a.expiry) ?? 9999) - (dday(b.expiry) ?? 9999) || a.name.localeCompare(b.name, 'ko'));
  const soonItems = () => live().filter((i) => { const d = dday(i.expiry); return d !== null && d <= 3; }).sort((a, b) => dday(a.expiry) - dday(b.expiry));
  // 저장 실패를 한곳에서 처리. 실패하면 화면 상태를 바꾸지 않는다
  async function run(fn, done) {
    try { const v = await fn(); if (done) toast(done); return v === undefined ? true : v; }
    catch (e) { console.error(e); toast(navigator.onLine === false ? '인터넷 연결을 확인해 주세요' : '저장하지 못했어요. 잠시 후 다시 시도해 주세요'); return null; }
  }
  const swap = (list, row) => { const i = list.findIndex((x) => x.id === row.id); if (i >= 0) list[i] = row; else list.unshift(row); };

  /* ===== 화면 ===== */
  function render() {
    const on = S.user && S.ready && !S.loadError;
    $('#nav').hidden = !on; $('#setBtn').hidden = !on;
    const left = S.shop.filter((s) => !s.done).length;
    $('#nav div').innerHTML = TABS.map(([k, l, d]) => `<button type="button" data-a="tab" data-v="${k}" ${S.tab === k ? 'aria-current="page"' : ''}>${svg(d)}${l}${k === 'shop' && left ? `<i aria-label="${left}개 남음">${left}</i>` : ''}</button>`).join('');
    const v = $('#view');
    if (!DB.available) v.innerHTML = '<div class="empty">필요한 파일을 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.</div>';
    else if (S.loadError) v.innerHTML = '<div class="empty">내 냉장고를 불러오지 못했어요.<button type="button" class="pri" data-a="reload">다시 불러오기</button></div>';
    else if (!S.ready) v.innerHTML = '<p class="loading">불러오는 중이에요</p>';
    else v.innerHTML = S.user ? VIEWS[S.tab]() : loginView();
  }
  const seg = (a, cur, opts, label) => `<div class="seg" role="group" aria-label="${label}">${opts.map(([v, l]) => `<button type="button" data-a="${a}" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;
  const stepper = (a, n) => `<div class="stepper"><button type="button" data-a="${a}" data-v="-1" aria-label="인분 줄이기" ${n <= 1 ? 'disabled' : ''}>−</button><span>${n}인분</span><button type="button" data-a="${a}" data-v="1" aria-label="인분 늘리기" ${n >= 8 ? 'disabled' : ''}>+</button></div>`;

  // 냉장고 그림. 문에는 얼굴과 한마디, 안에는 재료가 칸칸이 들어간다
  function fridgeArt(items, more = '') {
    const first = soonItems().find((i) => dday(i.expiry) >= 0), old = soonItems().find((i) => dday(i.expiry) < 0), n = live().length;
    const say_ = !n ? '배고파요. 재료를 넣어 주세요' : first ? `${first.name}, ${dday(first.expiry) === 0 ? '오늘까지' : dday(first.expiry) + '일 안에'} 써 주세요!` : old ? `${old.name}, 기한이 지났어요` : '재료가 다 싱싱해요!';
    const rows = []; for (let i = 0; i < items.length; i += 4) rows.push(items.slice(i, i + 4));
    return `<div class="fridge"><div class="door">${Art.face(!n ? 'sleep' : first || old ? 'worry' : 'happy')}<p class="bubble">${esc(say_)}</p></div>
      <div class="inside">${rows.map((l) => `<ul class="shelf">${l.map((i) => { const d = dday(i.expiry); return `<li><button type="button" data-a="ing" data-id="${i.id}">${Art.food(i.name, i.category)}<b>${esc(i.name)}</b>${d === null ? `<small>${esc(i.qty) || '&nbsp;'}</small>` : `<small class="${d < 0 ? 'old' : d <= 3 ? 'soon' : ''}">${d < 0 ? -d + '일 지남' : d === 0 ? '오늘까지' : 'D-' + d}</small>`}</button></li>`; }).join('')}</ul>`).join('') || '<p class="bare">텅 비었어요</p>'}${more}</div></div>`;
  }
  function card(r, ref) {
    const s = score(r);
    return `<button type="button" class="recipe" data-a="open" data-ref="${ref}">${Art.dish(r.name)}<span class="rtext"><h3>${esc(r.name)}</h3>
      <span class="chips">${s.miss.length ? `<span class="chip miss">${s.miss.length}개 부족</span>` : '<span class="chip ok">바로 가능</span>'}
      ${s.soon ? `<span class="chip warn">임박 재료 ${s.soon}개 사용</span>` : ''}${r.minutes ? `<span class="chip">${r.minutes}분</span>` : ''}</span>
      ${r.why ? `<span class="hint">${esc(r.why)}</span>` : ''}
      ${s.miss.length ? `<span class="hint">살 것: ${esc(s.miss.map((x) => x.name).join(', '))}</span>` : ''}</span></button>`;
  }
  const picksView = () => (S.picks.length ? `<section><h2>라양이 산 재료</h2><ul class="list">${S.picks.map((p) => `<li><span class="grow"><b>${esc(p.name)}</b><small>${esc(p.category || '')}</small></span><a class="btn" href="${esc(p.link)}" target="_blank" rel="noopener sponsored">쿠팡에서 보기</a></li>`).join('')}</ul>${DISCLOSE}</section>` : '');
  const DISCLOSE = '<p class="hint">이 사이트의 쿠팡 링크는 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.</p>';

  const loginView = () => `<section><div class="fridge"><div class="door">${Art.face('happy')}<p class="bubble">안녕하세요!</p></div><div class="inside"><ul class="shelf">${['계란', '대파', '두부', '우유'].map((x) => `<li><span>${Art.food(x)}</span></li>`).join('')}</ul></div></div><h2>냉장고에 있는 걸로<br>오늘 뭐 해먹을지 정해요</h2><p class="hint">재료를 넣어 두면 바로 만들 수 있는 요리를 찾고, 모자란 재료는 장보기에 담아 줘요.</p></section>
    <section class="card"><h3>로그인</h3>
    ${S.kakao ? '<button type="button" data-a="kakao" style="background:#FEE500;color:#191600;border-color:#FEE500">카카오로 시작하기</button>' : ''}
    <form data-f="login"><label class="f">이메일<input name="email" type="email" required autocomplete="email"></label>
    <label class="f">비밀번호<input name="pw" type="password" autocomplete="current-password"></label>
    <button class="pri">로그인</button><button type="button" class="text" data-a="link">비밀번호 없이 메일로 로그인 링크 받기</button></form>
    <p class="hint" id="loginMsg" role="status">${esc(S.msg)}</p></section>${picksView()}`;

  const apiOn = () => ls.get(API_STORE) === '1'; // 앱 안에서 바로 추천(API 사용). 기본은 꺼짐
  const quotaText = () => (ls.get(KEY_STORE) ? '내 Claude 키로 추천해요' : S.admin ? '무료 횟수 제한 없음' : S.used === null ? '' : `오늘 무료 AI ${Math.max(0, 5 - S.used)}회 남음`);
  const VIEWS = {
    today() {
      const n = live().length;
      const mine = S.recipes.map((r) => ({ r, s: score(r) })).filter((x) => x.s.all.length && (S.mode === 'fridge' ? !x.s.miss.length : x.s.miss.length > 0 && x.s.miss.length <= 4))
        .sort((a, b) => b.s.soon - a.s.soon || a.s.miss.length - b.s.miss.length);
      const ai = S.ai[S.mode].map((r, i) => ({ r, i })).filter((x) => S.mode === 'order' || !score(x.r).miss.length);
      const cut = S.ai[S.mode].length - ai.length;
      if (!n) return `<section><h2>오늘 뭐 해먹지?</h2>${fridgeArt([])}<p class="hint">재료를 넣으면 만들 수 있는 요리를 찾아 드려요.</p><button type="button" class="pri" data-a="tab" data-v="fridge">재료 넣으러 가기</button></section>${picksView()}`;
      return `<section><h2>오늘 뭐 해먹지?</h2>
        ${fridgeArt(byDate(live()).slice(0, 4), n > 4 ? `<button type="button" class="text more" data-a="tab" data-v="fridge">재료 ${n}개 모두 보기</button>` : '')}
        ${seg('mode', S.mode, [['fridge', '있는 재료로만'], ['order', '조금 사서']], '추천 방식')}
        <div class="card"><div class="row between"><h3>AI 추천</h3>${stepper('aiServ', S.servings)}</div>
          <label class="f">원하는 스타일 (선택)<input id="wish" maxlength="100" value="${esc(S.wish)}" placeholder="예: 담백하게, 에어프라이어로"></label>
          <div class="chips">${WISHES.map((w) => `<button type="button" class="chip" style="min-height:36px" data-a="wish" data-v="${w}">${w}</button>`).join('')}</div>
          ${S.aiBusy ? '<p class="loading" role="status">레시피를 고르는 중이에요. 10~30초쯤 걸려요</p><button type="button" data-a="aiStop">그만두기</button>'
            : `<button type="button" class="pri" data-a="askApp">AI 앱에 물어보기</button><button type="button" data-a="pasteBack">받은 답 붙여넣기</button>
              ${apiOn() ? `<button type="button" class="text" data-a="ai">앱을 열지 않고 바로 추천받기</button><p class="hint" id="quota">${quotaText()}</p>` : ''}`}${S.aiErr ? `<p class="err" role="alert">${esc(S.aiErr)}</p>` : ''}</div>
        ${ai.map((x) => card(x.r, 'ai:' + x.i)).join('')}
        ${cut ? `<p class="hint">냉장고에 없는 재료가 들어간 추천 ${cut}개는 뺐어요.</p>` : ''}</section>
        <section><h2>내 레시피 중에서</h2>${mine.map((x) => card(x.r, 'my:' + x.r.id)).join('') || `<div class="empty">${S.mode === 'fridge' ? '지금 재료로 바로 되는 레시피가 없어요.' : '1~4개만 사면 되는 레시피가 없어요.'}</div>`}</section>`;
    },
    fridge() {
      const list = byDate(S.ings.filter((i) => (S.fFilter === 'in' ? i.in_fridge : !i.in_fridge)));
      return `<section><h2>내 냉장고</h2>
        <form data-f="quick"><label class="f" for="quick">재료 넣기</label><div class="row"><input class="grow" id="quick" name="t" required maxlength="500" placeholder="대파 1단, 계란 10개, 두부" autocomplete="off" enterkeyhint="done"><button class="pri">넣기</button></div><p class="hint">쉼표로 나누면 한 번에 여러 개를 넣어요. 유통기한은 재료를 눌러 적어요.</p></form>
        ${seg('fFilter', S.fFilter, [['in', `있는 재료 ${live().length}`], ['out', `다 먹은 재료 ${S.ings.length - live().length}`]], '재료 보기')}
        ${S.fFilter === 'in' ? fridgeArt(list) : list.length ? `<ul class="list">${list.map((i) => `<li>${Art.food(i.name, i.category)}<button type="button" class="main" data-a="ing" data-id="${i.id}"><b>${esc(i.name)}</b><small>${esc([i.qty, i.category].filter(Boolean).join(' · '))}</small></button><button type="button" data-a="eat" data-id="${i.id}">다시 넣기</button></li>`).join('')}</ul>`
          : `<div class="empty">다 먹은 재료가 없어요.</div>`}</section>
        <section class="card"><h3>항상 있는 재료</h3><p class="hint">집에 늘 있어서 부족한 재료로 치지 않아요.</p>
        <div class="chips">${S.staples.map((s) => `<span class="chip ok">${esc(s)}<button type="button" data-a="stDel" data-v="${esc(s)}" aria-label="${esc(s)} 빼기">×</button></span>`).join('')}</div>
        <form data-f="staple"><div class="row"><input class="grow" name="t" required maxlength="20" placeholder="예: 맛술" aria-label="항상 있는 재료 추가"><button>추가</button></div></form></section>${picksView()}`;
    },
    recipes() {
      return `<section><div class="row between"><h2>내 레시피</h2><button type="button" class="pri" data-a="newRecipe">레시피 추가</button></div>
        <input type="search" id="q" value="${esc(S.q)}" placeholder="요리나 재료 이름으로 찾기" aria-label="레시피 찾기">
        ${seg('rFilter', S.rFilter, [['all', '전체'], ['fav', '즐겨찾기'], ['now', '바로 가능']], '레시피 보기')}<div id="rlist" style="display:grid;gap:12px">${recipeRows()}</div></section>`;
    },
    shop() {
      const todo = S.shop.filter((s) => !s.done), done = S.shop.filter((s) => s.done);
      const row = (s) => `<li class="${s.done ? 'done' : ''}"><input type="checkbox" data-a="check" data-id="${s.id}" ${s.done ? 'checked' : ''} aria-label="${esc(s.name)} 샀어요">${Art.food(s.name)}<span class="grow"><b>${esc(s.name)}</b><small>${esc([s.amount, s.from_recipe].filter(Boolean).join(' · '))}</small></span>${s.done ? '' : buyLink(s.name)}<button type="button" class="ico" data-a="shopDel" data-id="${s.id}" aria-label="${esc(s.name)} 지우기">×</button></li>`;
      return `<section><h2>장보기</h2><form data-f="shop"><div class="row"><input class="grow" name="t" required maxlength="500" placeholder="애호박 1개, 두부" aria-label="살 것 추가" autocomplete="off" enterkeyhint="done"><button class="pri">추가</button></div></form>
        ${todo.length ? `<ul class="list memo">${todo.map(row).join('')}</ul>${S.shop.some((s) => !s.done && linkFor(s.name)) ? DISCLOSE : ''}` : `<div class="empty">${done.length ? '다 샀어요!' : '살 것이 없어요. 레시피에서 부족한 재료를 담을 수 있어요.'}</div>`}</section>
        ${done.length ? `<section><h3>산 것 ${done.length}개</h3><ul class="list">${done.map(row).join('')}</ul><button type="button" class="pri" data-a="stock">산 것을 냉장고에 넣기</button><button type="button" class="text" data-a="clearDone">넣지 않고 지우기</button></section>` : ''}`;
    },
  };
  function recipeRows() {
    const q = S.q.trim().toLowerCase();
    const list = S.recipes.filter((r) => (S.rFilter === 'fav' ? r.favorite : S.rFilter === 'now' ? !score(r).miss.length : true))
      .filter((r) => !q || r.name.toLowerCase().includes(q) || ingsOf(r).some((x) => x.name.toLowerCase().includes(q)));
    if (!list.length) return `<div class="empty">${S.recipes.length ? '찾는 레시피가 없어요.' : '저장한 레시피가 없어요. SNS에서 본 레시피를 붙여넣어 보세요.'}</div>`;
    return `<ul class="list">${list.map((r) => { const s = score(r); return `<li>${Art.dish(r.name)}<button type="button" class="main" data-a="open" data-ref="my:${r.id}"><b>${esc(r.name)}</b><small>${[r.minutes && r.minutes + '분', s.miss.length ? `${s.miss.length}개 부족` : '바로 가능'].filter(Boolean).join(' · ')}</small></button><button type="button" class="ico fav" data-a="fav" data-id="${r.id}" aria-pressed="${!!r.favorite}" aria-label="${esc(r.name)} 즐겨찾기">${HEART}</button></li>`; }).join('')}</ul>`;
  }
  const linkFor = (n) => S.ings.find((i) => i.link && same(i.name, n)) || S.picks.find((p) => same(p.name, n));
  function buyLink(n) {
    const l = linkFor(n);
    return l ? `<a class="btn" href="${esc(l.link)}" target="_blank" rel="noopener sponsored" aria-label="${esc(n)} 구매 링크">구매 링크</a>`
      : `<a class="btn" href="https://www.coupang.com/np/search?q=${encodeURIComponent(n)}" target="_blank" rel="noopener" aria-label="쿠팡에서 ${esc(n)} 검색">검색</a>`;
  }

  /* ===== 창 ===== */
  function sheet(title, html, cls = '') {
    const d = document.createElement('dialog');
    d.className = cls; d.setAttribute('aria-label', title);
    d.innerHTML = cls ? html : `<div class="sheet"><header><h2>${esc(title)}</h2><button type="button" class="ico" data-a="close" aria-label="닫기">×</button></header>${html}</div>`;
    d.addEventListener('close', () => { if (d.contains($('#toast'))) document.body.append($('#toast')); d.remove(); });
    d.addEventListener('click', (e) => { if (e.target === d && !cls && !$('form', d)) d.close(); }); // 적던 내용이 날아가지 않게 입력 창은 바깥을 눌러도 닫지 않음
    document.body.append(d); d.showModal();
    return d;
  }
  const closeAll = () => $$('dialog[open]').reverse().forEach((d) => d.close());

  const refRecipe = (ref) => { const [k, id] = [ref.slice(0, 2), ref.slice(3)]; return k === 'ai' ? S.ai[S.mode][id] : S.recipes.find((r) => r.id === id); };
  let cur = null; // 열어 둔 레시피: {ref, r, serv, el}
  function openRecipe(ref) {
    const r = refRecipe(ref); if (!r) return;
    cur = { ref, r, serv: r.servings || 2 };
    cur.el = sheet(r.name, '<div id="detail" style="display:grid;gap:16px"></div>');
    detail();
  }
  function detail() {
    const { r, serv, ref } = cur, f = serv / (r.servings || 2), s = score(r), ai = ref.startsWith('ai');
    $('#detail', cur.el).innerHTML = `<div class="hero">${Art.dish(r.name)}</div>${r.why ? `<p class="hint">${esc(r.why)}</p>` : ''}
      <div class="row between"><h3>재료</h3>${stepper('serv', serv)}</div>
      <ul class="ings">${s.all.map((x) => { const it = itemFor(x.name), old = it && !isStaple(x.name) && dday(it.expiry) < 0 && it.expiry; return `<li><span class="n">${Art.food(x.name)}${esc(x.name)}${has(x.name) ? (old ? '<span class="chip warn">기한 지남</span>' : '<span class="chip ok">있음</span>') : '<span class="chip miss">없음</span>'}</span><span class="a">${esc(scale(x.amount, f))}</span></li>`; }).join('')}</ul>
      ${s.miss.length ? `<button type="button" data-a="toShop">없는 재료 ${s.miss.length}개 장보기에 담기</button>` : ''}
      ${r.steps?.length ? `<h3>만드는 법${r.minutes ? ` <span class="hint">${r.minutes}분</span>` : ''}</h3><ol class="steps">${r.steps.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>` : ''}
      ${f !== 1 && r.steps?.length ? '<p class="hint">만드는 법에 적힌 분량과 시간은 원래 인분 기준이에요.</p>' : ''}
      ${r.substitutes?.length ? `<div class="box"><h3>바꿔도 좋아요</h3>${r.substitutes.map((t) => `<p>${esc(t)}</p>`).join('')}</div>` : ''}
      ${r.memo ? `<div class="box"><h3>메모</h3><p style="white-space:pre-line">${esc(r.memo)}</p></div>` : ''}
      ${r.source_url ? `<a class="btn text" href="${esc(r.source_url)}" target="_blank" rel="noopener">원본 보기</a>` : ''}
      ${r.steps?.length ? '<button type="button" class="pri" data-a="cook">요리 시작</button>' : ''}
      ${ai ? `<button type="button" data-a="saveAi" ${r.savedId ? 'disabled' : ''}>${r.savedId ? '내 레시피에 저장됨' : '내 레시피에 저장'}</button>`
        : '<div class="two"><button type="button" data-a="editRecipe">수정</button><button type="button" class="danger" data-a="delRecipe">삭제</button></div>'}`;
  }

  function ingForm(i) {
    sheet(i.name, `<div class="hero">${Art.food(i.name, i.category)}<button type="button" data-a="eat" data-id="${i.id}">${i.in_fridge ? '다 먹었어요' : '다시 넣기'}</button></div><form data-f="ing" data-id="${i.id}"><label class="f">재료 이름<input name="name" required maxlength="60" value="${esc(i.name)}"></label>
      <div class="two"><label class="f">수량<input name="qty" maxlength="40" value="${esc(i.qty)}" placeholder="1단, 300g"></label><label class="f">분류<select name="category">${CATS.map((c) => `<option ${c === (i.category || '기타') ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>
      <label class="f">유통기한<input name="expiry" type="date" value="${esc(i.expiry)}"></label>
      <div class="chips">${[[3, '3일 뒤'], [7, '일주일 뒤'], [14, '2주 뒤'], [30, '한 달 뒤']].map(([d, l]) => `<button type="button" class="chip" style="min-height:36px" data-a="exp" data-v="${d}">${l}</button>`).join('')}</div>
      <label class="f">구매 링크 (선택)<input name="link" type="url" value="${esc(i.link)}" placeholder="https://link.coupang.com/a/..."></label>
      ${S.admin ? `<label class="row"><input type="checkbox" name="is_pick" ${i.is_pick ? 'checked' : ''}> 모든 방문자에게 공개 PICK으로 보여주기</label>` : ''}
      <button class="pri">저장</button><button type="button" class="danger" data-a="ingDel" data-id="${i.id}">삭제</button></form>`);
  }

  let images = [];
  function recipeForm(r) {
    images = [];
    const id = r?.id || '';
    const d = sheet(id ? '레시피 수정' : '레시피 추가', `${id ? '' : `<form data-f="import" class="box"><h3>본 레시피 가져오기</h3><label class="f">인스타·유튜브·블로그 본문<textarea name="text" maxlength="6000" placeholder="본문을 복사해서 붙여넣으세요"></textarea></label>
      <button type="button" class="pri" data-a="importApp">AI 앱으로 정리하기</button><button type="button" data-a="plain">AI 없이 글만 나누기</button><p class="hint">캡처만 있으면 비워 두고 AI 앱에서 사진을 첨부하세요.</p>
      ${apiOn() ? `<label class="f">앱 안에서 정리할 캡처 (최대 3장)<input type="file" name="img" accept="image/jpeg,image/png,image/webp" multiple></label><div class="thumbs"></div><button>앱을 열지 않고 바로 정리하기</button>` : ''}<p class="hint" role="status" id="imSt"></p></form>`}
      <form data-f="recipe" data-id="${id}"><label class="f">요리 이름<input name="name" required maxlength="80"></label>
      <div class="two"><label class="f">인분<input name="servings" type="number" min="1" max="20" required inputmode="numeric"></label><label class="f">시간(분)<input name="minutes" type="number" min="1" max="600" inputmode="numeric"></label></div>
      <label class="f">재료 (한 줄에 하나)<textarea name="ings" required placeholder="대파 1/2대&#10;계란 2개"></textarea></label>
      <label class="f">만드는 법 (한 줄에 한 단계)<textarea name="steps" style="min-height:150px"></textarea></label>
      <label class="f">바꿔도 되는 재료 (선택)<textarea name="subs" style="min-height:60px" placeholder="대파 대신 양파를 써도 좋아요"></textarea></label>
      <label class="f">메모 (선택)<textarea name="memo" maxlength="1000" style="min-height:60px"></textarea></label>
      <label class="f">원본 링크 (선택)<input name="url" type="url" maxlength="500" placeholder="https://..."></label><button class="pri">저장</button></form>`);
    fill($('[data-f=recipe]', d), r || { servings: 2 });
  }
  function fill(f, r) {
    const e = f.elements;
    e.name.value = r.name || ''; e.servings.value = r.servings || 2; e.minutes.value = r.minutes || '';
    e.ings.value = ingsOf(r).map(joinIng).join('\n'); e.steps.value = (r.steps || []).join('\n'); e.subs.value = (r.substitutes || []).join('\n');
    e.memo.value = r.memo || ''; if (r.source_url) e.url.value = r.source_url;
    if (r.source) f.dataset.source = r.source;
  }

  function settings() {
    const key = ls.get(KEY_STORE), model = ls.get(MODEL_STORE);
    sheet('설정', `<p class="hint">${esc(S.user.email || S.user.user_metadata?.name || '카카오 사용자')}로 로그인했어요.</p>
      <div class="box" id="noteBox"><h3>레시피 노트에서 가져오기</h3><p class="hint">hyunra.kr/recipe-note 에 적어 둔 레시피를 옮겨 와요. 이미 있는 이름은 건너뛰고, 원래 내용은 그대로 남아요.</p><button type="button" data-a="note">가져오기</button></div>
      ${oldData().length ? `<div class="box"><h3>예전 앱 재료 ${oldData().length}개</h3><button type="button" data-a="old">내 냉장고로 가져오기</button></div>` : ''}
      <label class="box row"><input type="checkbox" data-a="apiToggle" ${apiOn() ? 'checked' : ''}><span class="grow"><b>앱을 열지 않고 바로 추천받기</b><small class="meta">API를 써요. 끄면 AI 앱으로만 물어봐요.</small></span></label>
      ${DB.demo ? '<p class="hint">실제 앱에는 여기에 Claude 키와 비밀번호 설정이 있어요.</p>' : `${apiOn() ? `<form data-f="key" class="box"><h3>내 Claude API 키 (선택)</h3><p class="hint">키를 넣으면 무료 횟수 제한 없이 써요. 요금은 내 키로 나가요. 키는 이 기기에만 저장되고 Anthropic으로 바로 보내져요.</p>
      <input name="key" type="password" autocomplete="off" aria-label="API 키" placeholder="${key ? '저장됨 …' + esc(key.slice(-4)) : 'sk-ant-...'}"><select name="model" aria-label="모델">${AI.MODELS.map(([v, l]) => `<option value="${v}" ${v === model ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <div class="two"><button class="pri">저장</button><button type="button" data-a="keyDel" ${key ? '' : 'disabled'}>키 지우기</button></div></form>` : ''}
      <form data-f="pw" class="box"><h3>비밀번호 정하기·바꾸기</h3><input name="a" type="password" minlength="8" required autocomplete="new-password" placeholder="새 비밀번호 (8자 이상)" aria-label="새 비밀번호"><input name="b" type="password" minlength="8" required autocomplete="new-password" placeholder="한 번 더" aria-label="새 비밀번호 확인"><button>비밀번호 저장</button></form>`}
      <button type="button" data-a="logout">로그아웃</button>`);
  }

  /* ===== 요리 모드 ===== */
  let cook = null, lock = null;
  async function keepAwake(on) {
    try { if (on) lock = await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch { /* 지원 안 함 */ }
  }
  function startCook() {
    cook = { r: cur.r, serv: cur.serv, i: 0, timers: {} };
    cook.el = sheet(cook.r.name, '<div class="cookin"></div>', 'cook');
    cook.tick = setInterval(tick, 250);
    cook.el.addEventListener('close', () => { clearInterval(cook.tick); cook.audio?.close?.(); cook = null; keepAwake(false); });
    keepAwake(true); cookView();
  }
  function cookView() {
    const { r, i, el } = cook, n = r.steps.length, last = i === n - 1, sec = seconds(r.steps[i]);
    $('.cookin', el).innerHTML = `<div><div class="row between"><b>${esc(r.name)}</b><button type="button" class="text" data-a="close">나가기</button></div><div class="bar" style="margin-top:8px"><i style="width:${((i + 1) / n) * 100}%"></i></div></div>
      <div class="body">${Art.dish(r.name)}<p class="hint">${i + 1} / ${n}</p><p class="say" tabindex="-1">${esc(r.steps[i])}</p>${sec ? `<button type="button" class="timer" data-a="timer" data-i="${i}" data-sec="${sec}"></button>` : ''}<div class="row" id="others"></div></div>
      <div class="nav"><button type="button" data-a="step" data-v="-1" ${i ? '' : 'disabled'}>이전</button><button type="button" class="pri" data-a="${last ? 'cookDone' : 'step'}" data-v="1">${last ? '완성!' : '다음'}</button></div>`;
    tick(); $('.say', el).focus();
  }
  const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  function tick() {
    if (!cook) return;
    const label = (t) => { const left = Math.max(0, Math.ceil((t.end - Date.now()) / 1000)); return left ? clock(left) : '시간 다 됐어요'; };
    for (const t of Object.values(cook.timers)) if (!t.rang && Date.now() >= t.end) { t.rang = true; ring(); }
    const b = $('.timer', cook.el);
    if (b) { const t = cook.timers[b.dataset.i]; const s = t ? label(t) : `타이머 ${clock(+b.dataset.sec)} 시작`; if (b.textContent !== s) b.textContent = s; b.classList.toggle('end', !!t?.rang); }
    const o = Object.entries(cook.timers).filter(([k]) => +k !== cook.i).map(([k, t]) => `<span class="chip ${t.rang ? 'warn' : 'info'}">${+k + 1}단계 ${label(t)}</span>`).join('');
    const box = $('#others', cook.el); if (box && box.innerHTML !== o) box.innerHTML = o;
  }
  function ring() {
    navigator.vibrate?.([300, 150, 300, 150, 300]);
    const a = cook.audio; if (!a) return;
    [0, 0.4, 0.8].forEach((t) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.value = 0.25; o.connect(g).connect(a.destination); o.start(a.currentTime + t); o.stop(a.currentTime + t + 0.2); });
  }
  function cookDone() {
    const r = cook.r; cook.el.close();
    const used = [...new Map(ingsOf(r).filter((x) => !isStaple(x.name)).map((x) => itemFor(x.name)).filter(Boolean).map((i) => [i.id, i])).values()];
    if (!used.length) { closeAll(); toast('맛있게 드세요!'); return; }
    sheet('맛있게 드세요!', `<form data-f="used"><p>다 쓴 재료가 있으면 골라 주세요. 냉장고에서 빼 둘게요.</p><ul class="list">${used.map((i) => `<li><label class="row grow"><input type="checkbox" name="id" value="${i.id}">${Art.food(i.name, i.category)}<span><b>${esc(i.name)}</b><small>${esc(i.qty)}</small></span></label></li>`).join('')}</ul><button class="pri">정리하기</button></form>`);
  }

  /* ===== 데이터 ===== */
  const aiKey = () => 'chefc_ai_' + S.user.id;
  async function loadAll() {
    const uid = S.user.id;
    try {
      const d = await DB.load(uid);
      if (S.user?.id !== uid) return;
      Object.assign(S, d, { staples: d.staples || STAPLES.slice(), loadError: false, ready: true, loadedAt: Date.now() });
      const saved = json(ls.get(aiKey()), {}); // 새로고침해도 받은 추천이 남게
      for (const m of ['fridge', 'order']) if (!S.ai[m].length && Array.isArray(saved[m])) S.ai[m] = saved[m].filter((r) => r?.name).map(AI.clean);
    } catch (e) { console.error(e); if (!S.loadedAt) { S.loadError = true; S.ready = true; } else toast('새 내용을 불러오지 못했어요'); }
    render();
    if (!S.loadError) DB.usedToday(uid).then((n) => { S.used = n; const q = $('#quota'); if (q) q.textContent = quotaText(); }).catch(() => {});
  }
  function guessCat(n) {
    const G = [['유제품·달걀', /우유|계란|달걀|치즈|버터|요거트|크림/], ['양념·소스', /장$|소스|식초|기름|유$|설탕|소금|가루|액젓|케첩|마요/], ['해산물', /새우|오징어|고등어|연어|조개|바지락|굴$|명태|낙지|미역|멸치|갈치|게$/], ['가공식품', /두부|라면|햄|스팸|캔|어묵|만두|김치|소시지|베이컨|면$|밥$|떡|빵/], ['육류', /고기|삼겹|목살|닭|차돌|갈비|안심|등심/], ['채소', /파$|양파|마늘|배추|상추|무$|당근|감자|고구마|버섯|호박|오이|고추|시금치|나물|깻잎|브로콜리|토마토|생강|부추|파프리카/]];
    return G.find(([, re]) => re.test(n))?.[0] || '기타';
  }
  const ingRow = ({ name, amount }) => { const old = S.ings.find((i) => Core.norm(i.name) === Core.norm(name)); return { name: name.slice(0, 60), qty: (amount || '').slice(0, 40) || null, category: old?.category || guessCat(name), link: old?.link || null }; };
  async function addIngs(items) {
    // 다 먹은 재료에 같은 이름이 있으면 새로 만들지 않고 되살린다 (링크가 이어지게)
    for (const x of items) {
      const old = S.ings.find((i) => !i.in_fridge && i.name === x.name);
      const row = ingRow(x);
      if (old) swap(S.ings, await DB.update('ingredients', old.id, { in_fridge: true, qty: row.qty, expiry: null }));
      else S.ings.unshift(...await DB.insert('ingredients', [row]));
    }
  }
  async function addShop(items, from) {
    let n = 0;
    for (const x of items) {
      if (S.shop.some((s) => !s.done && Core.norm(s.name) === Core.norm(x.name) && (from || null) === (s.from_recipe || null))) continue;
      S.shop.push(...await DB.insert('shopping_items', [{ name: x.name.slice(0, 60), amount: (x.amount || '').slice(0, 60) || null, from_recipe: from ? from.slice(0, 80) : null }]));
      n++;
    }
    return n;
  }

  /* ===== AI ===== */
  async function ask(body, content, signal) {
    const key = DB.demo ? '' : ls.get(KEY_STORE).trim();
    if (key) return AI.direct({ key, content, signal, model: AI.MODELS.some(([v]) => v === ls.get(MODEL_STORE)) ? ls.get(MODEL_STORE) : AI.MODELS[0][0] });
    const out = await DB.askFree(body, signal);
    if (typeof out.used === 'number') S.used = out.used;
    return out.text;
  }
  const aiError = (e) => ({ quota: `${e?.message} 내일 다시 쓰거나 설정에서 내 Claude 키를 넣을 수 있어요.`, badkey: 'Claude 키가 맞지 않아요. 설정에서 확인해 주세요.', unauthorized: '로그인이 만료됐어요. 다시 로그인해 주세요.', parse: '답을 읽지 못했어요. 한 번 더 눌러 주세요.' }[e?.code] || (e?.code && e.message) || '연결하지 못했어요. 잠시 후 다시 눌러 주세요.');
  const NO_ITEMS = '쓸 수 있는 재료가 없어요. 유통기한이 지난 재료는 추천에 쓰지 않아요.';
  const usable = () => live().map((i) => ({ name: i.name, qty: i.qty || '', dday: dday(i.expiry) })).filter((i) => i.dday === null || i.dday >= 0);
  const keepAi = () => { if (S.user) ls.set(aiKey(), JSON.stringify(S.ai)); };

  /* AI 앱으로 물어보기: 문구를 복사하고 앱을 연 뒤, 복사해 온 답을 카드로 바꾼다 */
  let asking = null; // {prompt, done(text)}
  function appSheet(prompt, done, backOnly) {
    asking = { prompt: prompt && prompt + Apps.TAIL, done };
    const last = ls.get(APP_STORE), list = Apps.LIST.slice().sort((a, b) => (b.id === last) - (a.id === last));
    sheet(backOnly ? '받은 답 붙여넣기' : '어떤 앱에 물어볼까요?', `${backOnly ? '' : `<ul class="apps">${list.map((a) => `<li><a class="btn go" data-app="${a.id}" href="${esc(DB.demo ? a.url : Apps.link(a, asking.prompt))}" ${Apps.android() && a.fill && !DB.demo ? '' : 'target="_blank" rel="noopener"'}>${a.name}<i>${Apps.fits(a, asking.prompt) ? '문구가 채워져요' : '열고 붙여넣기'}</i></a>${Apps.android() ? `<a class="btn get" href="${Apps.store(a)}" target="_blank" rel="noopener" aria-label="${a.name} 설치">설치</a>` : ''}</li>`).join('')}</ul>
      <ol class="how"><li>누르면 요청 문구가 복사되고 앱이 열려요. 칸이 비어 있으면 붙여넣어 보내세요.</li><li>AI가 준 답을 복사해요.</li><li>여기로 돌아와 아래 버튼을 눌러요.</li></ol>
      <button type="button" class="text" data-a="copyAsk">문구만 복사하기</button>`}
      <form data-f="back" class="box"><button type="button" class="pri" data-a="clip">복사한 답 가져오기</button><label class="f">또는 직접 붙여넣기<textarea name="t" style="min-height:80px" placeholder="AI가 준 답을 길게 눌러 붙여넣으세요"></textarea></label><button>레시피로 바꾸기</button><p class="err" id="backErr" role="alert"></p></form>`);
  }
  function readAnswer(text) {
    try { const l = AI.parse(text); if (l.length) return l; } catch (e) { if (e.code === 'none') throw e; }
    const r = RecipeImporter.parse(text); // JSON이 아니면 글에서 찾아본다
    if (!r || !r.ingredients.length) throw { code: 'parse' };
    return [AI.clean({ ...r, name: r.title || '이름 없는 요리', ingredients: r.ingredients.map((x) => ({ name: x.name, amount: noteAmount(x) })) })];
  }
  function takeAnswer(text) {
    const err = $('#backErr');
    if (!text.trim()) return void (err.textContent = 'AI가 준 답을 먼저 복사해 주세요.');
    if (asking.prompt && text.trim() === asking.prompt.trim()) return void (err.textContent = '아직 요청 문구가 복사돼 있어요. AI가 준 답을 복사한 뒤 다시 눌러 주세요.');
    try { asking.done(readAnswer(text)); } catch (e) { err.textContent = e?.code === 'none' ? e.message : '답에서 레시피를 찾지 못했어요. 답 전체를 복사했는지 확인해 주세요.'; }
  }
  const gotRecommend = (mode) => (l) => { S.mode = mode; S.ai[mode] = l; S.aiErr = ''; keepAi(); closeAll(); render(); toast(`레시피 ${l.length}개를 가져왔어요`); $('[data-ref^="ai:"]')?.scrollIntoView({ block: 'center' }); };

  async function recommend() {
    const mode = S.mode; // 기다리는 동안 방식을 바꿔도 결과가 섞이지 않게
    const items = usable();
    if (!items.length) { S.aiErr = NO_ITEMS; return render(); }
    const ctl = S.aiBusy = new AbortController(); S.aiErr = ''; render();
    try {
      const list = AI.parse(await ask({ task: 'recommend', items, staples: S.staples, mode, wish: S.wish, servings: S.servings }, AI.buildPrompt(items, S.staples, mode, S.wish, S.servings), ctl.signal));
      if (!list.length) throw { code: 'parse' };
      S.ai[mode] = list; keepAi();
    } catch (e) { if (e?.name !== 'AbortError') { console.error(e); S.aiErr = aiError(e); } }
    if (S.aiBusy === ctl) S.aiBusy = null;
    if (S.tab === 'today') render();
  }
  async function shrink(file) { // 긴 변 1280px JPEG로 줄여 보낸다
    const b = await createImageBitmap(file), k = Math.min(1, 1280 / Math.max(b.width, b.height)), c = document.createElement('canvas');
    c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', 0.85);
    return { media_type: 'image/jpeg', data: url.split(',')[1], url };
  }

  /* ===== 다른 앱에서 가져오기 ===== */
  const oldData = () => (ls.get('chefc_imported') === '1' ? [] : [].concat(json(ls.get('fridge_v2_ingredients'), [])).filter((i) => i && i.name));
  const noteAmount = (x) => (typeof x.qty === 'number' && x.qty ? Core.show(x.qty, /^(g|kg|ml|l)$/i.test(x.unit || '')) : x.qty || '') + (x.unit || '');
  async function importNote() {
    // 서버에 저장된 것과 이 기기에 있는 것을 모두 본다. 고친 적 없는 예시(updatedAt 0)는 빼고
    const src = [await DB.noteData(S.user.id), json(ls.get('recipe-note-v1'), null)].filter((d) => d && d.updatedAt && Array.isArray(d.recipes));
    const names = new Set(S.recipes.map((r) => r.name)), rows = [];
    for (const r of src.flatMap((d) => d.recipes)) {
      const name = String(r?.title || '').slice(0, 80);
      if (!name || names.has(name)) continue;
      names.add(name);
      const c = AI.clean({ ...r, name, ingredients: (r.ingredients || []).map((x) => ({ name: x.name, amount: noteAmount(x) })) });
      delete c.why;
      rows.push({ ...c, favorite: !!r.favorite, memo: r.memo ? String(r.memo).slice(0, 1000) : null, source: 'mine' });
    }
    if (!rows.length) return toast(src.length ? '새로 가져올 레시피가 없어요' : '이 기기와 서버에 적어 둔 레시피가 없어요');
    if (await run(async () => { S.recipes.unshift(...await DB.insert('recipes', rows)); }, `레시피 ${rows.length}개를 가져왔어요`)) render();
  }

  /* ===== 누르기 ===== */
  const byId = (l, id) => l.find((x) => x.id === id);
  function sure(b, label = '정말 삭제') { // 두 번 눌러야 지워짐
    if (b.dataset.ok) return true;
    const t = b.textContent; b.dataset.ok = 1; b.textContent = label;
    setTimeout(() => { delete b.dataset.ok; b.textContent = t; }, 3000);
    return false;
  }
  const A = {
    tab(b) { S.tab = b.dataset.v; render(); scrollTo(0, 0); },
    mode(b) { S.mode = b.dataset.v; S.aiErr = ''; render(); }, fFilter(b) { S.fFilter = b.dataset.v; render(); }, rFilter(b) { S.rFilter = b.dataset.v; render(); },
    aiServ(b) { S.servings = Math.max(1, Math.min(8, S.servings + +b.dataset.v)); render(); },
    wish(b) { const v = b.dataset.v; if (!S.wish.includes(v)) S.wish = [S.wish, v].filter(Boolean).join(', ').slice(0, 100); $('#wish').value = S.wish; },
    askApp() {
      const items = usable();
      if (!items.length) { S.aiErr = NO_ITEMS; return render(); }
      appSheet(AI.buildPrompt(items, S.staples, S.mode, S.wish, S.servings), gotRecommend(S.mode));
    },
    pasteBack() { appSheet('', gotRecommend(S.mode), true); },
    async copyAsk(b) { toast(await Apps.copy(asking.prompt, b.closest('dialog')) ? '복사했어요. AI 앱에 붙여넣어 주세요' : '복사하지 못했어요'); },
    async clip() {
      let t; try { t = await navigator.clipboard.readText(); } catch { $('#backErr').textContent = '복사한 내용을 바로 읽을 수 없어요. 아래 칸에 붙여넣어 주세요.'; return $('[data-f=back] textarea').focus(); }
      takeAnswer(t);
    },
    importApp(b) {
      const f = b.closest('form'), text = f.elements.text.value.trim();
      appSheet(AI.IMPORT_PROMPT + (text ? '\n\n[본문]\n' + text : '\n\n캡처 이미지는 이 대화에 첨부할게요.'), (l) => { $$('dialog[open]').pop().close(); useImport(f, l[0]); });
    },
    apiToggle(b) { ls.set(API_STORE, b.checked ? '1' : '0'); closeAll(); render(); settings(); },
    ai: recommend, aiStop() { S.aiBusy?.abort(); S.aiBusy = null; render(); },
    reload() { S.ready = false; render(); return loadAll(); },
    settings, close(b) { b.closest('dialog').close(); }, open(b) { openRecipe(b.dataset.ref); },
    serv(b) { cur.serv = Math.max(1, Math.min(8, cur.serv + +b.dataset.v)); detail(); },
    ing(b) { ingForm(byId(S.ings, b.dataset.id)); },
    exp(b) { const d = new Date(); d.setDate(d.getDate() + +b.dataset.v); b.closest('form').elements.expiry.value = d.toLocaleDateString('sv-SE'); },
    async eat(b) {
      const i = byId(S.ings, b.dataset.id);
      if (await run(async () => swap(S.ings, await DB.update('ingredients', i.id, i.in_fridge ? { in_fridge: false } : { in_fridge: true, expiry: null })), i.in_fridge ? `${i.name} 다 먹었어요` : `${i.name} 다시 넣었어요`)) { closeAll(); render(); }
    },
    async ingDel(b) { if (!sure(b)) return; const id = b.dataset.id; if (await run(() => DB.remove('ingredients', [id]), '삭제했어요')) { S.ings = S.ings.filter((i) => i.id !== id); closeAll(); render(); } },
    async stDel(b) { const l = S.staples.filter((s) => s !== b.dataset.v); if (await run(() => DB.saveStaples(S.user.id, l), `${b.dataset.v} 뺐어요`)) { S.staples = l; render(); } },
    async fav(b) { const r = byId(S.recipes, b.dataset.id); if (await run(async () => swap(S.recipes, await DB.update('recipes', r.id, { favorite: !r.favorite })))) render(); },
    newRecipe() { recipeForm(); }, editRecipe() { const r = cur.r; cur.el.close(); recipeForm(r); },
    async delRecipe(b) { if (!sure(b)) return; const id = cur.r.id; if (await run(() => DB.remove('recipes', [id]), '삭제했어요')) { S.recipes = S.recipes.filter((r) => r.id !== id); closeAll(); render(); } },
    async saveAi() {
      const r = cur.r;
      const { name, minutes, servings, why, ingredients, steps, substitutes } = r;
      if (await run(async () => { const [x] = await DB.insert('recipes', [{ name, minutes, servings, why, ingredients, steps, substitutes, source: 'ai' }]); S.recipes.unshift(x); r.savedId = x.id; }, '내 레시피에 저장했어요')) { detail(); render(); }
    },
    async toShop() {
      const { r, serv } = cur, f = serv / (r.servings || 2);
      const n = await run(() => addShop(score(r).miss.map((x) => ({ name: x.name, amount: scale(x.amount, f) })), r.name));
      if (n === null) return;
      toast(n ? `장보기에 ${n}개 담았어요` : '이미 장보기에 있어요'); render();
    },
    cook: startCook, cookDone, step(b) { cook.i += +b.dataset.v; cookView(); },
    timer(b) {
      const i = b.dataset.i, t = cook.timers[i];
      if (t) { if (t.rang || sure(b, '한 번 더 누르면 멈춰요')) delete cook.timers[i]; }
      else { try { cook.audio ||= new AudioContext(); cook.audio.resume(); } catch { /* 소리 없음 */ } cook.timers[i] = { end: Date.now() + b.dataset.sec * 1000 }; }
      delete b.dataset.ok; tick();
    },
    async check(b) { const s = byId(S.shop, b.dataset.id); if (await run(async () => { const x = await DB.update('shopping_items', s.id, { done: !s.done }); S.shop = S.shop.map((y) => (y.id === x.id ? x : y)); })) render(); else b.checked = s.done; },
    async shopDel(b) { const id = b.dataset.id; if (await run(() => DB.remove('shopping_items', [id]))) { S.shop = S.shop.filter((s) => s.id !== id); render(); } },
    async stock() {
      const d = S.shop.filter((s) => s.done), names = [...new Map(d.map((s) => [s.name, { name: s.name, amount: '' }])).values()];
      if (await run(async () => { await addIngs(names); await DB.remove('shopping_items', d.map((s) => s.id)); S.shop = S.shop.filter((s) => !s.done); }, `${names.length}개를 냉장고에 넣었어요`)) { S.tab = 'fridge'; S.fFilter = 'in'; }
      render();
    },
    async clearDone() { const ids = S.shop.filter((s) => s.done).map((s) => s.id); if (await run(() => DB.remove('shopping_items', ids), '지웠어요')) { S.shop = S.shop.filter((s) => !s.done); render(); } },
    plain(b) {
      const f = b.closest('form'), r = RecipeImporter.parse(f.elements.text.value);
      if (!r) return void ($('#imSt').textContent = '글에서 재료나 만드는 법을 찾지 못했어요. 아래에 직접 적거나 AI로 정리해 보세요.');
      useImport(f, { name: r.title, minutes: r.minutes, servings: r.servings || 2, ingredients: r.ingredients.map((x) => ({ name: x.name, amount: noteAmount(x) })), steps: r.steps, substitutes: r.substitutes, memo: r.memo });
    },
    note: importNote,
    async old(b) {
      const rows = oldData().slice(0, 200).map((i) => ({ name: String(i.name).slice(0, 60), qty: i.unit ? String(i.unit).slice(0, 40) : null, expiry: /^\d{4}-\d{2}-\d{2}$/.test(i.expiry || '') ? i.expiry : null, category: guessCat(String(i.name)), in_fridge: !i.consumed }));
      if (await run(async () => { S.ings.unshift(...await DB.insert('ingredients', rows)); }, `재료 ${rows.length}개를 가져왔어요`)) { ls.set('chefc_imported', '1'); b.closest('.box').remove(); render(); }
    },
    keyDel() { ls.del(KEY_STORE); closeAll(); render(); toast('키를 지웠어요'); },
    async logout() { closeAll(); await DB.signOut(); },
    async kakao() { try { await DB.kakao(); } catch { say('카카오 로그인을 시작하지 못했어요. 이메일로 로그인해 주세요.'); } },
    async link(b) {
      const e = b.closest('form').elements.email; if (!e.reportValidity()) return;
      try { await DB.sendLink(e.value.trim()); say(`${e.value.trim()}로 로그인 링크를 보냈어요. 스팸함도 확인해 주세요.`); }
      catch (x) { say(x?.status === 429 ? '메일 요청이 많아서 지금은 보낼 수 없어요. 1시간쯤 뒤에 다시 시도해 주세요.' : '메일을 보내지 못했어요. 주소를 확인하고 다시 시도해 주세요.'); }
    },
  };
  const say = (m) => { S.msg = m; const el = $('#loginMsg'); if (el) el.textContent = m; };
  function useImport(f, r) {
    const t = $('[data-f=recipe]', f.closest('dialog'));
    fill(t, { ...r, source: 'sns' }); $('#imSt').textContent = '정리했어요. 아래 내용을 확인하고 저장해 주세요.'; t.scrollIntoView({ block: 'start' });
  }

  /* ===== 입력 ===== */
  const F = {
    async login(f) {
      const { email, pw } = f.elements;
      if (!pw.value) return say('비밀번호를 적거나, 아래에서 로그인 링크를 받아 주세요.');
      try { await DB.signIn(email.value.trim(), pw.value); S.msg = ''; } catch (e) { say(/invalid/i.test(e?.message) ? '이메일이나 비밀번호가 맞지 않아요.' : '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.'); }
    },
    async quick(f) { const l = splitIngs(f.elements.t.value); if (!l.length) return; if (await run(() => addIngs(l), l.length > 1 ? `${l.length}개 넣었어요` : `${l[0].name} 넣었어요`)) { S.fFilter = 'in'; render(); $('#quick').focus(); } else render(); },
    async staple(f) { const v = f.elements.t.value.trim(); if (!v) return; if (S.staples.some((s) => Core.norm(s) === Core.norm(v))) return toast('이미 있어요'); const l = [...S.staples, v]; if (await run(() => DB.saveStaples(S.user.id, l), `${v} 추가했어요`)) { S.staples = l; render(); } },
    async shop(f) { const n = await run(() => addShop(splitIngs(f.elements.t.value))); if (n === null) return render(); if (!n) toast('이미 목록에 있어요'); render(); $('[data-f=shop] input').focus(); },
    async ing(f) {
      const e = f.elements, link = e.link.value.trim();
      if (link && !/^https:\/\//.test(link)) return toast('링크는 https:// 로 시작해야 해요');
      const row = { name: e.name.value.trim(), qty: e.qty.value.trim() || null, category: e.category.value, expiry: e.expiry.value || null, link: link || null };
      if (!row.name) return;
      if (S.admin) row.is_pick = e.is_pick.checked && !!link;
      if (await run(async () => swap(S.ings, await DB.update('ingredients', f.dataset.id, row)), '저장했어요')) { closeAll(); render(); if (S.admin) loadPicks(); }
    },
    async recipe(f) {
      const e = f.elements, id = f.dataset.id, lines = (t) => t.split('\n').map((s) => s.trim()).filter(Boolean), url = e.url.value.trim();
      if (url && !/^https?:\/\//.test(url)) return toast('링크는 https:// 로 시작해야 해요');
      const row = { name: e.name.value.trim(), servings: +e.servings.value || 2, minutes: +e.minutes.value || null, ingredients: splitIngs(e.ings.value), steps: lines(e.steps.value), substitutes: lines(e.subs.value), memo: e.memo.value.trim() || null, source_url: url || null };
      if (!row.name || !row.ingredients.length) return toast('요리 이름과 재료를 적어 주세요');
      if (!id) row.source = f.dataset.source || 'mine';
      if (await run(async () => { if (id) swap(S.recipes, await DB.update('recipes', id, row)); else S.recipes.unshift(...await DB.insert('recipes', [row])); }, '레시피를 저장했어요')) { closeAll(); render(); }
    },
    back(f) { takeAnswer(f.elements.t.value); },
    async import(f) {
      if (!apiOn()) return;
      const text = f.elements.text.value.trim(), st = $('#imSt');
      if (!text && !images.length) return void (st.textContent = '본문을 붙여넣거나 캡처를 올려 주세요.');
      st.className = 'loading'; st.textContent = '정리하는 중이에요. 10~30초쯤 걸려요';
      const ims = images.map(({ media_type, data }) => ({ media_type, data }));
      try {
        const [r] = AI.parse(await ask({ task: 'import', text, images: ims }, [...ims.map((im) => ({ type: 'image', source: { type: 'base64', ...im } })), { type: 'text', text: AI.IMPORT_PROMPT + (text ? '\n\n[본문]\n' + text : '') }]));
        if (!r) throw { code: 'parse' };
        if (f.isConnected) useImport(f, r);
      } catch (e) { console.error(e); st.textContent = aiError(e); }
      st.className = 'hint';
    },
    key(f) { const k = f.elements.key.value.trim(); if (k && !/^sk-ant-/.test(k)) return toast('Claude 키는 sk-ant- 로 시작해요'); if (k) ls.set(KEY_STORE, k); ls.set(MODEL_STORE, f.elements.model.value); closeAll(); render(); toast('저장했어요'); },
    async pw(f) {
      if (f.elements.a.value !== f.elements.b.value) return toast('두 비밀번호가 달라요');
      try { await DB.setPassword(f.elements.a.value); f.reset(); toast('비밀번호를 저장했어요'); } catch (e) { toast(/different|same/i.test(e?.message) ? '지금 비밀번호와 같아요' : '바꾸지 못했어요. 다시 로그인한 뒤 시도해 주세요'); }
    },
    async used(f) {
      const ids = $$('input:checked', f).map((x) => x.value);
      if (await run(async () => { for (const id of ids) swap(S.ings, await DB.update('ingredients', id, { in_fridge: false })); }, ids.length ? `재료 ${ids.length}개를 정리했어요` : '')) closeAll();
      render();
    },
  };

  // 저장 중 두 번 눌러도 한 번만 실행
  async function once(el, fn) { if (el.dataset.busy) return; el.dataset.busy = 1; try { await fn(); } finally { delete el.dataset.busy; } }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && !b.disabled && A[b.dataset.a]) once(b, () => A[b.dataset.a](b)); });
  document.addEventListener('click', (e) => { // 앱 열기: 복사만 하고 이동은 링크가 하게 둔다
    const a = e.target.closest('[data-app]'); if (!a) return;
    ls.set(APP_STORE, a.dataset.app);
    Apps.copy(asking.prompt, a.closest('dialog')).then((ok) => toast(ok ? '요청 문구를 복사했어요' : '복사하지 못했어요. 문구만 복사하기를 눌러 주세요'));
  });
  document.addEventListener('submit', (e) => { const f = e.target.closest('[data-f]'); if (!f) return; e.preventDefault(); const b = $('button:not([type=button])', f); once(f, async () => { if (b) b.disabled = true; try { await F[f.dataset.f](f); } finally { if (b) b.disabled = false; } }); });
  document.addEventListener('input', (e) => { if (e.target.id === 'q') { S.q = e.target.value; $('#rlist').innerHTML = recipeRows(); } if (e.target.id === 'wish') S.wish = e.target.value; });
  document.addEventListener('change', async (e) => {
    if (e.target.name !== 'img') return;
    if (e.target.files.length > 3) toast('이미지는 3장까지만 써요');
    try { images = await Promise.all([...e.target.files].slice(0, 3).map(shrink)); } catch { images = []; toast('이미지를 읽지 못했어요. JPG나 PNG로 올려 주세요'); }
    $('.thumbs', e.target.form).innerHTML = images.map((i, n) => `<img src="${i.url}" alt="캡처 ${n + 1}">`).join('');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (cook) keepAwake(true);
    // 다른 기기에서 바꾼 내용 받아오기. 뭔가 적거나 열어 둔 중에는 건드리지 않는다
    const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName);
    if (S.user && S.loadedAt && !S.aiBusy && !typing && !$('dialog[open]') && Date.now() - S.loadedAt > 60000) loadAll();
  });

  const loadPicks = () => DB.picks().then((p) => { S.picks = p; if (!/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) render(); }).catch(() => {});
  function setUser(u) {
    if (S.ready && (u?.id || null) === (S.user?.id || null)) { S.user = u; return; }
    if (S.user && S.user.id === u?.id) return;
    S.aiBusy?.abort(); closeAll();
    Object.assign(S, { user: u, ready: !u, loadError: false, loadedAt: 0, tab: 'today', admin: false, ings: [], recipes: [], shop: [], staples: STAPLES.slice(), ai: { fridge: [], order: [] }, aiErr: '', aiBusy: null, used: null, q: '', wish: '' });
    render();
    if (u) loadAll(); else DB.kakaoOn().then((k) => { S.kakao = k; if (k && !S.user && !/INPUT/.test(document.activeElement?.tagName)) render(); });
  }
  const q = new URLSearchParams(location.search + '&' + location.hash.slice(1)); // 로그인 실패·취소 후 돌아온 경우
  if (q.get('error')) { S.msg = /denied|cancel/i.test(q.get('error')) && !/expired|otp/i.test(q.toString()) ? '로그인을 취소했어요.' : '로그인 링크가 만료됐거나 이미 쓴 링크예요. 다시 받아 주세요.'; history.replaceState(null, '', location.pathname); }
  if (DB.demo) document.body.insertAdjacentHTML('afterbegin', '<p class="demo">미리보기예요. 예시 데이터이고, 새로고침하면 처음으로 돌아가요.</p>');
  if (DB.available) { DB.onUser(setUser); loadPicks(); } else render();
  if (!DB.demo && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
