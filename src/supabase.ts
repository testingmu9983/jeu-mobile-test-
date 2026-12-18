import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const supabase = url && key && !key.startsWith('COLLER_')
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })
  : null;

// Une session anonyme fournit un identifiant vérifiable par le serveur.
export async function ouvrirSession(): Promise<string> {
  if (!supabase) throw new Error('Configure le fichier .env.local avant de continuer.');
  const { data: session, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (session.session) return session.session.user.id;
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  if (!data.user) throw new Error('Impossible d’ouvrir une session.');
  return data.user.id;
}
