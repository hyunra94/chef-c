/* 서버(Supabase)와 주고받는 곳. 화면 코드는 여기 함수만 쓴다 (dev/demo-db.js로 바꿔 끼울 수 있음) */
const DB = (() => {
  'use strict';
  const URL_ = 'https://ulrfeuafmbbobxnklnuy.supabase.co';
  const KEY = 'sb_publishable_cSB0pp5RkvngY4VUD8as3Q_P_0X7QWn'; // 공개용 키 (RLS로 보호)
  const sb = window.supabase ? window.supabase.createClient(URL_, KEY) : null;
  const here = () => location.origin + location.pathname;
  const ok = ({ data, error }) => { if (error) throw error; return data; };

  return {
    available: !!sb,
    onUser(cb) { sb.auth.onAuthStateChange((_e, s) => setTimeout(() => cb(s?.user || null), 0)); },
    signIn: async (email, password) => ok(await sb.auth.signInWithPassword({ email, password })),
    sendLink: async (email) => ok(await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: here() } })),
    kakao: async () => ok(await sb.auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo: here() } })),
    signOut: () => sb.auth.signOut(),
    setPassword: async (password) => ok(await sb.auth.updateUser({ password })),
    // 카카오 로그인이 실제로 켜져 있을 때만 버튼을 보여주기 위한 확인
    async kakaoOn() {
      try {
        const r = await fetch(`${URL_}/auth/v1/settings`, { headers: { apikey: KEY } });
        return (await r.json()).external?.kakao === true;
      } catch { return false; }
    },

    async load(uid) {
      const [ings, recipes, shop, pan, admin] = (await Promise.all([
        sb.from('ingredients').select('*').eq('user_id', uid),
        sb.from('recipes').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
        sb.from('shopping_items').select('*').eq('user_id', uid).order('created_at'),
        sb.from('pantry').select('staples').eq('user_id', uid).maybeSingle(),
        sb.rpc('is_admin'),
      ])).map(ok);
      return { ings, recipes, shop, staples: pan ? pan.staples : null, admin: admin === true };
    },
    picks: async () => ok(await sb.from('picks').select('*').order('name')) || [],
    async usedToday(uid) {
      const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
      return ok(await sb.from('ai_usage').select('count').eq('user_id', uid).eq('day', day).maybeSingle())?.count || 0;
    },
    insert: async (table, rows) => ok(await sb.from(table).insert(rows).select()),
    update: async (table, id, patch) => ok(await sb.from(table).update(patch).eq('id', id).select().single()),
    remove: async (table, ids) => ok(await sb.from(table).delete().in('id', ids)),
    saveStaples: async (uid, staples) => ok(await sb.from('pantry').upsert({ user_id: uid, staples })),
    // 레시피 노트 앱이 서버에 저장해 둔 내용
    noteData: async (uid) => ok(await sb.from('recipenote_data').select('data').eq('user_id', uid).maybeSingle())?.data || null,

    async askFree(body, signal) {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) throw { code: 'unauthorized' };
      const res = await fetch(`${URL_}/functions/v1/recommend`, {
        method: 'POST', signal,
        headers: { Authorization: `Bearer ${session.access_token}`, apikey: KEY, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw { code: out.code || 'api', message: out.error };
      return out;
    },
  };
})();
