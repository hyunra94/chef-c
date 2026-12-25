# 냉파 레시피 (chef-c)

냉장고 재료로 레시피를 추천받고, 부족한 재료는 쿠팡 링크로 바로 주문하는 웹앱.
https://hyunra.kr/chef-c/

## 구조
- **화면**: GitHub Pages (`index.html`, `css/app.css`, `js/`, PWA). 빌드 과정 없음
  - `core.js` 재료 매칭·분량·타이머 계산, `ai.js` AI 문구와 답 읽기, `apps.js` AI 앱 열기, `art.js` 재료·요리·냉장고 그림, `db.js` 서버 통신, `importer.js` 글을 레시피로 나누기, `app.js` 화면
  - js/css를 고치면 `index.html`과 `sw.js`의 `?v=` 숫자를 함께 올릴 것
  - AI 문구는 `js/ai.js`와 `supabase/functions/recommend/index.ts`가 같아야 함
- **미리보기**: `python3 dev/build-preview.py preview.html` (서버 없이 예시 데이터로 동작)
- **DB·로그인**: Supabase 프로젝트 `chef-c` (이메일 로그인 링크)
- **AI**: Claude (냉장고 재료로 레시피 추천, SNS 본문·캡처에서 레시피 정리)
  - 기본: 요청 문구를 복사하고 폰의 AI 앱(Claude·ChatGPT·Gemini)을 연 뒤, 복사해 온 답을 카드로 바꿈 (`js/apps.js`, API 안 씀)
  - 설정에서 켜면: Edge Function `recommend`가 서버 키로 호출, 로그인 사용자당 하루 무료 횟수 제한 (AI 호출이 실패하면 횟수를 돌려줌)
  - 선택: 사용자가 설정에서 자기 Claude 키를 넣으면 브라우저에서 바로 호출(서버를 거치지 않음), 횟수 제한 없음

## 테이블 (`supabase/migrations/`)
| 테이블 | 내용 | 권한 |
|---|---|---|
| ingredients | 냉장고 재료, 쿠팡 링크, 공개 PICK 여부 | 본인만. `is_pick`은 관리자만 켤 수 있음 |
| picks (view) | 공개 PICK 재료 이름·분류·링크 | 누구나 읽기 |
| recipes | 내 레시피 (인분·즐겨찾기·대체 재료·메모·원본 링크 포함) | 본인만 |
| shopping_items | 장보기 목록 | 본인만 |
| pantry | 기본 양념 | 본인만 |
| ai_usage | 하루 무료 추천 사용량 | 본인 읽기, Edge Function만 기록 |
| admins | 관리자 목록 | 직접 접근 불가 |

## Edge Function secrets
Supabase 대시보드 > Edge Functions > Secrets
- `ANTHROPIC_API_KEY` (필수)
- `CLAUDE_MODEL` (선택, 기본 `claude-haiku-4-5-20251001`)
- `DAILY_FREE_LIMIT` (선택, 기본 5)
- `ALLOWED_ORIGINS` (선택, 기본 `https://hyunra.kr,https://hyunra94.github.io`)

## 관리자 지정
처음 로그인한 뒤 SQL Editor에서:
```sql
insert into public.admins (user_id)
select id from auth.users where email = '내 이메일';
```
