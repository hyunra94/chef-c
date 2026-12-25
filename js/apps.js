/* 폰에 깔린 AI 앱을 열고 요청 문구를 넘기기. API를 쓰지 않는다.
   - 안드로이드: intent 주소로 앱을 바로 연다. 앱이 없으면 브라우저가 플레이스토어 설치 화면으로 보낸다
   - 아이폰·PC: 일반 주소. 앱이 있으면 앱이, 없으면 웹이 열린다
   - Gemini는 문구를 주소로 넘길 수 없어서 복사만 해 둔다 */
const Apps = (() => {
  'use strict';
  const LIST = [
    { id: 'claude', name: 'Claude', url: 'https://claude.ai/new', pkg: 'com.anthropic.claude', fill: true },
    { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com/', pkg: 'com.openai.chatgpt', fill: true },
    { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com/app', pkg: 'com.google.android.apps.bard', fill: false },
  ];
  const MAX = 12000; // 주소가 이보다 길면 잘릴 수 있어 복사만 한다
  const TAIL = '\n답은 복사하기 쉽게 코드 블록 하나에 JSON만 넣어 주세요.';
  const android = () => /Android/i.test(navigator.userAgent);
  const fits = (app, prompt) => app.fill && encodeURIComponent(prompt).length <= MAX;
  function link(app, prompt, isAndroid = android()) {
    const url = app.url + (fits(app, prompt) ? '?q=' + encodeURIComponent(prompt).replace(/'/g, '%27') : '');
    return isAndroid && app.fill ? `intent://${url.slice(8)}#Intent;scheme=https;package=${app.pkg};end` : url;
  }
  const store = (app) => 'https://play.google.com/store/apps/details?id=' + app.pkg;
  // 앱이 열리기 전에 끝나야 해서 바로 끝나는 방식을 먼저 쓴다
  function copy(text, holder) {
    const t = document.createElement('textarea');
    t.value = text; t.readOnly = true; t.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    holder.append(t); t.select(); t.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* 아래에서 다시 시도 */ }
    t.remove();
    return ok ? Promise.resolve(true) : Promise.resolve(navigator.clipboard?.writeText(text)).then(() => !!navigator.clipboard, () => false);
  }
  return { LIST, TAIL, link, fits, store, copy, android };
})();
if (typeof module !== 'undefined') module.exports = Apps;
