import { createClient } from '@supabase/supabase-js';
export const sb = createClient('https://hoqbklxewyziancqpdwv.supabase.co', 'sb_publishable_Nctbwra5wJWT9J1JeSt_WA_6kEd2y6e', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'hh-auth' },
  realtime: { params: { eventsPerSecond: 20 } },
});
export async function rpc(fn, args) { const { data, error } = await sb.rpc(fn, args); if (error) throw new Error(error.message); return data; }
export const store = {
  get(k, d = null) { try { const v = localStorage.getItem('hh_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('hh_' + k, JSON.stringify(v)); } catch {} },
};
