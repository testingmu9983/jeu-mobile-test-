// Crée un salon temporaire sur le projet configuré, puis le ferme à la demande.
import { createClient } from '@supabase/supabase-js';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;
if (!url || !key || key.startsWith('COLLER_')) throw new Error('Configure .env.local.');
const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
function verifier(result) {
  if (result.error) throw result.error;
  return result.data;
}
verifier(await client.auth.signInAnonymously());
const id = verifier(await client.rpc('create_lobby', { p_nickname: 'Hôte test', p_size: 1 }));
try {
  const salle = verifier(await client.from('lobbies').select('code').eq('id', id).single());
  console.log('Code du salon de test :', salle.code);
  const terminal = createInterface({ input: stdin, output: stdout });
  try { await terminal.question('Appuie sur Entrée pour fermer le salon de test. '); }
  finally { terminal.close(); }
} finally {
  verifier(await client.rpc('leave_lobby', { p_lobby: id }));
  await client.auth.signOut();
}
