/* 화면과 상관없는 계산: 재료명 매칭, 분량 계산, 날짜, 타이머 인식 */
const Core = (() => {
  'use strict';

  /* ---------- 재료명 매칭 ---------- */
  const ALIAS = [
    ['대파', '파', '쪽파', '실파'], ['계란', '달걀'],
    ['돼지고기', '삼겹살', '목살', '앞다리살', '뒷다리살', '돼지'], ['소고기', '쇠고기', '차돌박이', '국거리'],
    ['닭고기', '닭', '닭가슴살', '닭다리살', '닭볶음탕용닭'], ['다진마늘', '마늘', '깐마늘', '통마늘'],
    ['식용유', '기름', '카놀라유', '포도씨유', '콩기름', '해바라기유'], ['밥', '쌀밥', '햇반', '공기밥', '즉석밥', '찬밥', '현미밥'],
    ['치즈', '슬라이스치즈', '모짜렐라', '모짜렐라치즈', '피자치즈', '체다치즈'], ['애호박', '호박'],
    ['김치', '배추김치', '묵은지', '신김치', '익은김치'], ['참치', '참치캔'], ['햄', '스팸', '통조림햄'],
    ['고춧가루', '고추가루'], ['깨', '통깨', '참깨', '깨소금'], ['후추', '후춧가루', '후추가루'], ['설탕', '백설탕', '황설탕'],
    ['소면', '국수'], ['케첩', '케찹', '토마토케첩'], ['라면', '라면사리'], ['어묵', '오뎅'], ['맛술', '미림', '미향'],
    ['물', '생수', '찬물', '뜨거운물', '끓는물'],
  ];
  // 이름 끝이 같아도 다른 재료 (양배추≠배추). 이 재료는 이름이 정확히 같을 때만 같은 것으로 본다
  const DISTINCT = new Set(['양배추', '적양배추', '알배추', '양상추', '단호박', '늙은호박', '순두부', '연두부', '땅콩버터', '크림치즈',
    '초고추장', '돼지감자', '콩나물', '아몬드우유', '코코넛우유', '초코우유', '딸기우유', '바나나우유', '깍두기', '총각김치', '열무김치', '물김치', '동치미',
    '방울양배추', '감자전분', '양고기', '오리고기', '칠리소스', '굴소스', '돈까스소스', '스테이크소스', '핫소스', '타르타르소스']);
  const PREFIX = /^(국내산|국산|유기농|무농약|냉동|냉장|손질|햇|다진|채썬|썬|데친|삶은|생)(?=.{2,})/;
  const SUFFIX = /(구이용|찌개용|국거리용|불고기용|부침용|노른자|흰자|흰부분|초록부분|통조림|캔|약간|조금)$/;
  const base = (s) => String(s || '').replace(/\(.*?\)/g, '').replace(/\s+/g, '').toLowerCase();
  const groupOf = (n) => ALIAS.findIndex((g) => g.includes(n));
  function norm(s) {
    let n = base(s);
    if (groupOf(n) >= 0) return n;
    const cut = n.replace(SUFFIX, '');
    if (cut) n = cut;
    if (groupOf(n) >= 0) return n;
    return n.replace(PREFIX, '');
  }
  function same(a, b) {
    a = norm(a); b = norm(b);
    if (!a || !b) return false;
    if (a === b) return true;
    const ga = groupOf(a);
    if (ga >= 0 && ga === groupOf(b)) return true;
    if (DISTINCT.has(a) || DISTINCT.has(b)) return false;
    // '찌개두부'와 '두부'처럼 뒤가 같을 때만. 앞이 같은 것(고추/고추장)은 다른 재료다
    const [s, l] = a.length <= b.length ? [a, b] : [b, a];
    return s.length >= 2 && l.endsWith(s);
  }

  /* ---------- 분량 ---------- */
  const UNI = { '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4' };
  const NUM = '\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+(?:\\.\\d+)?';
  const plain = (s) => String(s ?? '').replace(/(\d)?([½⅓⅔¼¾])/g, (_, d, c) => (d ? d + ' ' : '') + UNI[c]).trim();
  function toNumber(t) {
    return t.trim().split(/\s+/).reduce((sum, p) => {
      const [n, d] = p.split('/');
      return sum + (d ? n / d : Number(n));
    }, 0);
  }
  const FR = [[0, ''], [1 / 4, '1/4'], [1 / 3, '1/3'], [1 / 2, '1/2'], [2 / 3, '2/3'], [3 / 4, '3/4'], [1, '']];
  function show(n, metric) {
    if (metric) return String(n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);
    const w = Math.floor(n + 1e-9), rest = n - w;
    const near = FR.reduce((a, b) => (Math.abs(b[0] - rest) < Math.abs(a[0] - rest) ? b : a));
    if (n < 10 && Math.abs(near[0] - rest) < 0.045 && (w || near[0])) {
      const whole = near[0] === 1 ? w + 1 : w;
      return [whole || '', near[1]].filter(Boolean).join(' ') || '0';
    }
    return String(Math.round(n * 10) / 10);
  }
  // "2개(100g)" × 2 → "4개(200g)". 숫자가 없으면 그대로
  function scale(amount, f) {
    const s = plain(amount);
    if (!s || f === 1 || !(f > 0)) return s;
    return s.replace(/^반(?=\s*\S)/, '1/2')
      .replace(new RegExp(`(${NUM})(\\s*)(kg|g|ml|cc|l|%)?`, 'gi'), (m, n, sp, u) => {
        const v = toNumber(n);
        if (u === '%' || !Number.isFinite(v)) return m;
        return show(v * f, !!u) + sp + (u || '');
      });
  }
  const VAGUE = '약간|조금|적당량|적당히|소량|취향껏|넉넉히|톡톡|한\\s?줌|한\\s?꼬집|반\\s?\\S+';
  // "대파 1/2대" → {name, amount}
  function splitIng(line) {
    const s = plain(String(line).replace(/^[\s\-•·*]+/, '')).replace(/\s+/g, ' ');
    if (!s) return null;
    const c = s.match(/^([^:：]+)[:：]\s*(.*)$/);
    if (c) return { name: c[1].trim(), amount: c[2].trim() };
    const m = s.match(new RegExp(`^(.+?)\\s+((?:약\\s*)?(?:${NUM}).*|${VAGUE})$`)) || s.match(/^([^\d(]+)(\d.*)$/);
    return m ? { name: m[1].trim(), amount: m[2].trim() } : { name: s, amount: '' };
  }
  const splitIngs = (text) => String(text || '').split(/\n|[,，](?![^(]*\))/).map(splitIng).filter((x) => x && x.name);
  function joinIng({ name, amount }) {
    if (!amount) { const t = splitIng(name); return t && t.name === name ? name : `${name}:`; }
    const t = splitIng(`${name} ${amount}`);
    return t && t.name === name && t.amount === amount ? `${name} ${amount}` : `${name}: ${amount}`;
  }

  /* ---------- 날짜 ---------- */
  function dday(exp, now = new Date()) {
    if (!exp) return null;
    const t = new Date(now); t.setHours(0, 0, 0, 0);
    return Math.round((new Date(exp + 'T00:00:00') - t) / 86400000);
  }

  /* ---------- 단계 속 시간 → 초 ---------- */
  function seconds(step) {
    const m = String(step).match(/(\d+)\s*(?:[~\-–]\s*(\d+)\s*)?(시간|분|초)(?!량|의|말)/);
    if (!m) return 0;
    const extra = m[3] === '시간' ? String(step).slice(m.index + m[0].length).match(/^\s*(\d+)\s*분/) : null;
    return Number(m[2] || m[1]) * { 시간: 3600, 분: 60, 초: 1 }[m[3]] + (extra ? extra[1] * 60 : 0);
  }

  return { same, norm, scale, splitIng, splitIngs, joinIng, dday, seconds, show };
})();
if (typeof module !== 'undefined') module.exports = Core;
