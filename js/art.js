/* 직접 그린 그림: 재료, 요리, 냉장고 얼굴. 모두 SVG 글자라 따로 받는 이미지가 없다 */
const Art = (() => {
  'use strict';
  const LINE = '#2F4560';
  const wrap = (d, c = 'art', box = 48) => `<svg class="${c}" viewBox="0 0 ${box} ${box}" fill="none" stroke="${LINE}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
  const I = {
    egg: '<path d="M30 12c6 0 11 9 11 16s-5 11-11 11-11-4-11-11 5-16 11-16z" fill="#FFE3C2"/><path d="M17 17c5.5 0 10 8 10 14s-4.5 9.5-10 9.5S7 37 7 31s4.5-14 10-14z" fill="#FFF6E6"/><path d="M12 29c.4-3 1.6-5 3-6"/>',
    scallion: '<path d="M22 27 10 7c6 1 11 7 14 14 0-7 2-13 7-17 2 7 0 14-3 19 3-5 7-8 12-9-2 7-6 11-12 14z" fill="#8FCB8B"/><path d="M21 25h8l-1.5 15h-5z" fill="#F4FAE8"/><path d="M23 40v4M25 40v5M27 40v4"/>',
    tofu: '<path d="m6 20 18-8 18 8-18 9z" fill="#FFFDF4"/><path d="M6 20v12l18 9V29z" fill="#F7EDD6"/><path d="M42 20v12l-18 9V29z" fill="#FFF7E5"/><path d="M14 30.5v1M35 30.5v1"/>',
    meat: '<path d="M9 17c5-8 20-10 28-3 7 7 3 21-7 24-6 2-8-4-14-4C8 34 4 25 9 17z" fill="#FFEBD6"/><path d="M13 19c4-5 15-7 21-2 5 5 2 14-5 16-5 1-7-4-12-4-6-1-7-6-4-10z" fill="#DB6B57"/><circle cx="29" cy="22" r="3.5" fill="#FFEBD6"/><path d="M17 23c2 1 3 1 5 0"/>',
    chicken: '<path d="M29 7c9 0 14 7 12 15-2 9-11 13-18 11l-4-4c-2-8 1-22 10-22z" fill="#F3B47A"/><path d="m21 30-7 7c1 3-2 6-5 4-1 0-1-1-1-1s-1 0-1-1c-2-3 1-6 4-5l7-7z" fill="#FFF6E6"/><path d="M31 13c3 0 5 2 5 5"/>',
    onion: '<path d="M24 14c10 2 17 7 17 15s-8 12-17 12S7 37 7 29s7-13 17-15z" fill="#EBBE86"/><path d="M24 14c-7 7-8 19-4 27M24 14c7 7 8 19 4 27"/><path d="M24 14c-1-4 0-7-2-9M24 14c1-3 3-5 4-8" stroke="#6E9E62"/>',
    milk: '<path d="M13 18 18 8h14l4 10v23H13z" fill="#FFF"/><path d="M13 26h23v9H13z" fill="#9CCBEE"/><path d="M13 18h23M18 8V5h14v3"/><path d="M21 30.5h7" stroke="#FFF"/>',
    kimchi: '<path d="M10 17h28v20c0 3-2 5-5 5H15c-3 0-5-2-5-5z" fill="#FFEBD6"/><path d="M10 24c4-3 7 2 12-1s10 2 16-1v15c0 3-2 5-5 5H15c-3 0-5-2-5-5z" fill="#E5694F"/><path d="M17 31c3-3 6 1 9-1M22 37c3-2 5 0 8-2" stroke="#FFEBD6"/><rect x="8" y="10" width="32" height="7" rx="3" fill="#7DBCE4"/>',
    rice: '<path d="M10 25c0-9 6-15 14-15s14 6 14 15z" fill="#FFF"/><path d="M6 25h36c0 9-6 16-13 16H19C12 41 6 34 6 25z" fill="#A9D5E8"/><path d="M18 18h1M25 15h1M29 20h1"/>',
    bottle: '<path d="M19 6h10v8c0 3 5 5 5 10v15c0 2-1 3-3 3H17c-2 0-3-1-3-3V24c0-5 5-7 5-10z" fill="#A8695A"/><path d="M14 26h20v9H14z" fill="#FFF0DC"/><path d="M19 6h10v5H19z" fill="#EE7A67"/><path d="M20 30.5h8"/>',
    tub: '<path d="M9 16h30l-3 23c0 2-2 3-4 3H16c-2 0-4-1-4-3z" fill="#E8605A"/><rect x="7" y="9" width="34" height="8" rx="3" fill="#C94A4A"/><path d="M12 24h24l-1 9H13z" fill="#FFF0DC"/><path d="M20 28.5h8"/>',
    fish: '<path d="M6 25c6-10 20-13 28-3l8-6v18l-8-6c-8 9-22 7-28-3z" fill="#9CCBEE"/><path d="M19 17c4 5 4 11 0 16"/><path d="M13 23.5v.5" stroke-width="3"/>',
    carrot: '<path d="M13 41c-3 1-5-1-4-4 3-9 9-17 15-21 4-2 9 3 7 7-4 6-10 14-18 18z" fill="#F6A15C"/><path d="M28 17c-1-5 1-9 4-11 1 3 1 5 0 8 3-3 6-3 10-2-2 4-6 7-11 8z" fill="#8FCB8B"/><path d="m19 24 3 3M15 31l3 2"/>',
    mushroom: '<path d="M19 26h11l1 12c0 3-3 4-6 4s-7-1-7-4z" fill="#FFF3DF"/><path d="M6 26C6 15 14 8 24 8s18 7 18 18c0 2-36 2-36 0z" fill="#D9A07A"/><circle cx="18" cy="17" r="2.5" fill="#FFF3DF"/><circle cx="30" cy="19" r="3" fill="#FFF3DF"/>',
    chili: '<path d="M32 13c4 3 3 10-1 16-5 7-13 12-22 12 7-4 11-9 13-15 2-7 5-14 10-13z" fill="#7DBE74"/><path d="M27 13c3-3 8-2 9 2-2 2-7 2-9-2z" fill="#4F8F55"/><path d="M33 11c0-3 2-5 5-5"/>',
    leaf: '<path d="M24 42C12 40 6 31 8 22c1-4 4-5 6-4 0-6 5-11 10-11s10 5 10 11c2-1 5 0 6 4 2 9-4 18-16 20z" fill="#A8DA9A"/><path d="M24 42V17M24 32l-8-8M24 28l8-7" stroke="#FFF"/>',
    potato: '<path d="M9 21c3-9 15-14 24-9 8 4 9 16 3 23-6 6-17 6-23 1-5-4-6-10-4-15z" fill="#E6C08D"/><path d="M18 22h1M29 19h1M25 31h1M33 27h1" stroke-width="3"/>',
    garlic: '<path d="M24 14c9 3 16 9 15 18-1 6-8 9-15 9s-14-3-15-9c-1-9 6-15 15-18z" fill="#FFF8EE"/><path d="M24 14V6M24 14c-5 7-6 18-3 27M24 14c5 7 6 18 3 27"/>',
    noodle: '<path d="M14 6h20l-3 18 4 18H13l4-18z" fill="#FFE7B0"/><path d="M20 7l1 16-2 18M24 7v34M28 7l-1 16 2 18" stroke-width="1.5"/><path d="M15 21h18v7H15z" fill="#7DBCE4"/>',
    can: '<path d="M9 14v21c0 3 7 6 15 6s15-3 15-6V14z" fill="#BFD6E2"/><path d="M9 20v12c0 3 7 6 15 6s15-3 15-6V20z" fill="#FFD161"/><ellipse cx="24" cy="14" rx="15" ry="6" fill="#E9F2F6"/><path d="M22 14h5"/>',
    cheese: '<path d="M6 25 30 10c7 1 12 7 12 15z" fill="#FFE08A"/><path d="M6 25h36v14H6z" fill="#FFD161"/><circle cx="16" cy="32" r="3" fill="#FFE9B0"/><circle cx="32" cy="33" r="2.5" fill="#FFE9B0"/>',
    tomato: '<path d="M24 14c10-4 18 3 18 13S34 42 24 42 6 37 6 27s8-17 18-13z" fill="#F0746A"/><path d="m24 15-8-3 7-2 1-5 2 5 7 2z" fill="#7DBE74"/><path d="M12 25c0-3 2-5 4-6" stroke="#FFF"/>',
    zucchini: '<path d="M10 40c-4-4-3-9 1-13l15-15c4-4 9-4 12-1s3 8-1 12L22 38c-4 4-9 5-12 2z" fill="#9BD08E"/><path d="m36 11 5-5" stroke-width="4"/><path d="m17 30 1-1M23 24l1-1M29 18l1-1M22 32l1-1M29 25l1-1" stroke="#FFF"/>',
    fruit: '<path d="M24 15c8-5 17 0 17 11s-8 17-13 15c-3-1-5-1-8 0C15 43 7 37 7 26s9-16 17-11z" fill="#E9695A"/><path d="M24 15c0-4 1-7 4-9"/><path d="M27 10c3-4 8-4 10-3-2 4-6 6-10 3z" fill="#8FCB8B"/>',
    water: '<path d="M12 8h24l-3 31c0 2-1 3-3 3H18c-2 0-3-1-3-3z" fill="#FFF"/><path d="M13.5 20c4-3 7 2 11 0s6-2 10 0l-2 19c0 2-1 3-3 3H18c-2 0-3-1-3-3z" fill="#9CCBEE"/>',
    powder: '<path d="M14 12c-5 6-7 13-7 19 0 8 7 11 17 11s17-3 17-11c0-6-2-13-7-19z" fill="#FFF3DF"/><path d="M12 6c4 3 8 0 12 0s8 3 12 0l-2 7H14z" fill="#EBD3AE"/><path d="M16 26h16v8H16z" fill="#FFD161"/>',
    box: '<path d="M8 17h32v21c0 2-1 3-3 3H11c-2 0-3-1-3-3z" fill="#EAF5FC"/><rect x="6" y="10" width="36" height="8" rx="3" fill="#7DBCE4"/><path d="M19 27h10"/>',
  };
  // 위에서부터 먼저 맞는 것
  const RULES = [
    ['onion', /양파/], ['water', /^물$|생수|육수|찬물/], ['powder', /가루$|설탕|소금|후추|깨$|전분/], ['chili', /고추$/], ['tub', /고추장|된장|쌈장|춘장/], ['egg', /계란|달걀|메추리/], ['scallion', /파$|부추|미나리/], ['tofu', /두부|묵$/], ['kimchi', /김치|깍두기|묵은지|젓갈/],
    ['cheese', /치즈|버터/], ['milk', /우유|두유|요거트|요구르트|크림/], ['can', /참치|캔$|스팸|통조림|옥수수/], ['chicken', /닭/], ['meat', /고기|삼겹|목살|차돌|갈비|안심|등심|베이컨|햄|소시지/],
    ['noodle', /면$|국수|파스타|당면|스파게티/], ['rice', /밥$|쌀|햇반|떡/], ['fish', /고등어|연어|갈치|오징어|새우|명태|동태|조개|바지락|낙지|멸치|어묵|굴$/], ['carrot', /당근|고구마/], ['potato', /감자/], ['mushroom', /버섯/],
    ['garlic', /마늘|생강/], ['tomato', /토마토/], ['zucchini', /호박|오이|가지$/], ['leaf', /배추|상추|시금치|깻잎|나물|브로콜리|청경채|쑥갓|미역|양상추/], ['fruit', /사과|배$|딸기|귤|포도|바나나|복숭아|레몬|키위|블루베리/],
    ['bottle', /간장|식초|기름|유$|소스|액젓|케첩|마요|맛술|미림|청$/],
  ];
  const CAT = { 채소: 'leaf', 육류: 'meat', 해산물: 'fish', '유제품·달걀': 'milk', '양념·소스': 'bottle' };
  const food = (name, cat) => wrap(I[RULES.find(([, re]) => re.test(String(name).replace(/\(.*?\)|\s/g, '')))?.[0] || CAT[cat] || 'box']);

  const STEAM = '<path d="M25 12c-3-3 2-5-1-8M32 12c-3-3 2-5-1-8M39 12c-3-3 2-5-1-8" stroke="#9DB9CE"/>';
  const D = {
    pot: STEAM + '<path d="M12 27h40v17c0 6-4 10-10 10H22c-6 0-10-4-10-10z" fill="#5FA8D8"/><path d="M12 32H6v6h6M52 32h6v6h-6" /><path d="M10 27c0-6 10-9 22-9s22 3 22 9z" fill="#BFE0F4"/><rect x="28" y="13" width="8" height="5" rx="2.5" fill="#FFF0DC"/>',
    pan: STEAM + '<ellipse cx="28" cy="35" rx="24" ry="13" fill="#7C6A74"/><path d="M51 32l10-5" stroke-width="6"/><ellipse cx="28" cy="33" rx="19" ry="8.5" fill="#FFD9A0"/><circle cx="21" cy="32" r="3" fill="#E5694F"/><circle cx="33" cy="35" r="3" fill="#8FCB8B"/><circle cx="35" cy="29" r="2.5" fill="#FFF6E6"/><circle cx="26" cy="37" r="2.5" fill="#F6A15C"/>',
    noodle: '<path d="M42 24 56 6M47 25 60 10" stroke="#B9805F" stroke-width="3"/><path d="M8 29c2-8 9-11 16-9 5-5 14-4 17 1 7-1 14 3 15 8z" fill="#FFE7B0"/><path d="M16 27c1-3 4-4 7-3M29 25c2-3 6-3 8-1M41 27c2-2 5-2 7 0"/><path d="M6 29h52c0 14-9 25-19 25H25C15 54 6 43 6 29z" fill="#A9D5E8"/><path d="M12 38c8 4 32 4 40 0" stroke="#FFF"/>',
    rice: STEAM + '<path d="M13 32c0-10 9-16 19-16s19 6 19 16z" fill="#FFF"/><circle cx="32" cy="22" r="4.5" fill="#FFD161"/><path d="M22 26h1M42 27h1M26 21h1"/><path d="M7 32h50c0 12-8 22-18 22H25C15 54 7 44 7 32z" fill="#7DBCE4"/><path d="M14 41c8 3 28 3 36 0" stroke="#FFF"/>',
    plate: STEAM + '<ellipse cx="32" cy="38" rx="28" ry="14" fill="#FFF"/><ellipse cx="32" cy="37" rx="20" ry="9" fill="#DDF0E4"/><path d="M17 35c2-9 10-14 17-12 8 1 13 6 13 12 0 5-30 6-30 0z" fill="#F6A15C"/><circle cx="28" cy="29" r="2.5" fill="#8FCB8B"/><circle cx="37" cy="32" r="2.5" fill="#FFF6E6"/>',
  };
  const DISH = [['noodle', /면$|국수|라면|파스타|우동|짬뽕|냉면/], ['rice', /밥$|덮밥|비빔밥|죽$/], ['pot', /국$|탕$|찌개|찜$|전골|조림|수프|카레/], ['pan', /볶|구이|전$|프라이|제육|불고기|말이|스테이크/]];
  const dishKind = (n) => DISH.find(([, re]) => re.test(String(n).replace(/\(.*?\)|\s/g, '')))?.[0] || 'plate';
  const dish = (n) => `<span class="dish d-${dishKind(n)}">${wrap(D[dishKind(n)], 'art', 64)}</span>`;

  // 냉장고 얼굴: happy | worry | sleep
  function face(mood) {
    const eye = { happy: '<path d="M30 27v3M66 27v3" stroke-width="6"/>', worry: '<path d="M30 28v3M66 28v3" stroke-width="6"/><path d="m24 19 8-3M72 19l-8-3"/>', sleep: '<path d="M25 28c3 4 7 4 10 0M61 28c3 4 7 4 10 0"/>' }[mood];
    const mouth = { happy: '<path d="M42 32c1 7 11 7 12 0z" fill="#EE7A67"/>', worry: '<path d="M43 37c2-3 8-3 10 0"/>', sleep: '<path d="M45 34c1 2 5 2 6 0"/>' }[mood];
    return `<svg class="face" viewBox="0 0 96 48" fill="none" stroke="${LINE}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="17" cy="36" rx="7" ry="4.5" fill="#FFC58F" stroke="none"/><ellipse cx="79" cy="36" rx="7" ry="4.5" fill="#FFC58F" stroke="none"/>${eye}${mouth}</svg>`;
  }
  return { food, dish, face, dishKind };
})();
