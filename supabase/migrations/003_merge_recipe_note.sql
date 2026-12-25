-- 레시피 노트 기능 합치기: 인분·즐겨찾기·대체 재료·메모, 장보기 목록
-- 기존 화면(v1)이 떠 있는 동안 먼저 적용해도 문제없도록 추가 위주로만 바꾼다.

-- ── 레시피 칸 추가 ───────────────────────────────────
alter table public.recipes
  add column servings int not null default 2 check (servings between 1 and 20),
  add column favorite boolean not null default false,
  add column substitutes jsonb not null default '[]'::jsonb check (jsonb_typeof(substitutes) = 'array'),
  add column memo text check (char_length(memo) <= 1000),
  add column updated_at timestamptz not null default now();
create trigger recipes_touch before update on public.recipes
  for each row execute function public.touch_updated_at();

-- ── 장보기 ───────────────────────────────────────────
create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  amount text check (char_length(amount) <= 60),
  from_recipe text check (char_length(from_recipe) <= 80),
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index shopping_items_user_idx on public.shopping_items(user_id);
alter table public.shopping_items enable row level security;
create policy "own shopping" on public.shopping_items
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
revoke all on public.shopping_items from anon;
grant select, insert, update, delete on public.shopping_items to authenticated;

-- ── 공개 PICK: 이름·분류·링크만 보이게 ──────────────
-- 전에는 ingredients 표를 직접 조회하면 PICK 재료의 user_id·수량·유통기한까지 보였다.
-- API로 노출되지 않는 스키마의 함수를 거치게 하고, 표를 직접 읽는 공개 정책은 없앤다.
create schema if not exists chefc_private;
grant usage on schema chefc_private to anon, authenticated;
create function chefc_private.list_picks()
returns table (id uuid, name text, category text, link text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, i.name, i.category, i.link, i.updated_at
  from public.ingredients i
  where i.is_pick and coalesce(i.link, '') <> '';
$$;
revoke all on function chefc_private.list_picks() from public;
grant execute on function chefc_private.list_picks() to anon, authenticated;
create or replace view public.picks with (security_invoker = true) as
  select id, name, category, link, updated_at from chefc_private.list_picks();
drop policy "public picks readable" on public.ingredients;

-- ── AI 호출이 실패하면 무료 횟수 돌려주기 ────────────
create function public.refund_ai_quota(p_user uuid)
returns void language sql security definer set search_path = '' as $$
  update public.ai_usage set count = greatest(count - 1, 0)
  where user_id = p_user and day = (now() at time zone 'Asia/Seoul')::date;
$$;
revoke all on function public.refund_ai_quota(uuid) from public, anon, authenticated;
grant execute on function public.refund_ai_quota(uuid) to service_role;
