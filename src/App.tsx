import { useCallback, useEffect, useState } from 'react';
import { ouvrirSession, supabase } from './supabase';
import type { Participant, Salle } from './types';
import { codeValide, pseudoValide, salleComplete } from './regles.js';

const consigne = 'arena-consigne';
const salleStockee = 'arena-salle';
function messageErreur(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error && 'message' in error) return String(error.message);
  return 'Une erreur est survenue. Réessaie.';
}

export function App() {
  const [accepte, setAccepte] = useState(() => localStorage.getItem(consigne) === 'oui');
  const [pseudo, setPseudo] = useState('');
  const [code, setCode] = useState('');
  const [taille, setTaille] = useState(2);
  const [id, setId] = useState<string | null>(() => localStorage.getItem(salleStockee));
  const [uid, setUid] = useState('');
  const [salle, setSalle] = useState<Salle | null>(null);
  const [membres, setMembres] = useState<Participant[]>([]);
  const [erreur, setErreur] = useState('');
  const [occupe, setOccupe] = useState(false);

  const charger = useCallback(async (room: string) => {
    if (!supabase) return;
    const [r, m] = await Promise.all([
      supabase.from('lobbies').select('*').eq('id', room).maybeSingle(),
      supabase.from('lobby_members').select('user_id,nickname,team,ready').eq('lobby_id', room).order('joined_at'),
    ]);
    if (r.error) throw r.error;
    if (m.error) throw m.error;
    if (!r.data) throw new Error('Salle inaccessible ou supprimée.');
    setSalle(r.data as Salle);
    setMembres((m.data ?? []) as Participant[]);
  }, []);

  useEffect(() => {
    if (!id || !accepte || !supabase) return;
    let actif = true;
    const actualiser = async () => {
      try {
        await charger(id);
      } catch (e) {
        if (actif) setErreur(messageErreur(e));
      }
    };
    ouvrirSession().then(u => { if (actif) { setUid(u); void actualiser(); } })
      .catch(e => { if (actif) setErreur(messageErreur(e)); });
    const canal = supabase.channel('salle-' + id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lobbies', filter: 'id=eq.' + id }, () => void actualiser())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lobby_members', filter: 'lobby_id=eq.' + id }, () => void actualiser())
      .subscribe();
    const timer = window.setInterval(() => void actualiser(), 8000);
    return () => { actif = false; clearInterval(timer); void supabase?.removeChannel(canal); };
  }, [id, accepte, charger]);

  async function executer(action: () => Promise<void>) {
    if (occupe) return;
    setOccupe(true);
    setErreur('');
    try { await action(); } catch (e) { setErreur(messageErreur(e)); }
    finally { setOccupe(false); }
  }
  async function rpc(nom: string, args: Record<string, unknown>) {
    if (!supabase) throw new Error('Configure Supabase dans .env.local.');
    const { data, error } = await supabase.rpc(nom, args);
    if (error) throw error;
    return data;
  }
  async function entrer(creer: boolean) {
    if (!pseudoValide(pseudo)) throw new Error('Choisis un pseudo de 2 à 20 caractères sans caractères de contrôle.');
    if (!creer && !codeValide(code)) throw new Error('Le code doit contenir 4 lettres.');
    const utilisateur = await ouvrirSession();
    const room = await rpc(creer ? 'create_lobby' : 'join_lobby',
      creer ? { p_nickname: pseudo.trim(), p_size: taille } : { p_code: code, p_nickname: pseudo.trim() }) as string;
    setUid(utilisateur);
    localStorage.setItem(salleStockee, room);
    setId(room);
  }
  async function modifier(nom: string, extra: Record<string, unknown> = {}) {
    await rpc(nom, { p_lobby: id, ...extra });
    if (id) await charger(id);
  }
  function oublier() {
    localStorage.removeItem(salleStockee);
    setId(null); setSalle(null); setMembres([]); setErreur('');
  }
  async function quitter() {
    if (id) await rpc('leave_lobby', { p_lobby: id });
    oublier();
  }
  const moi = membres.find(m => m.user_id === uid);
  const complet = !!salle && salleComplete(membres, salle.team_size);

  return <main className="shell">
    <header className="masthead">
      <div className="brand"><span className="mark" aria-hidden="true">A</span><div><strong>ARÈNE</strong><small>Multijoueur mobile</small></div></div>
      <span className="badge">Jalon 01</span>
    </header>
    {!accepte ? <section className="panel safety">
      <p className="eyebrow">Avant de jouer</p><h1>La sécurité d’abord</h1>
      <p>Joue uniquement dans une zone autorisée et délimitée, avec l’accord du lieu. Regarde où tu marches, évite de courir en fixant l’écran et ne traverse jamais une route en jouant. Respecte les propriétés privées.</p>
      <button onClick={() => { localStorage.setItem(consigne, 'oui'); setAccepte(true); }}>J’ai compris</button>
    </section> : <>
      {!supabase && <div className="notice">Supabase n’est pas configuré. Ajoute les variables dans <code>.env.local</code>, puis relance Vite.</div>}
      {erreur && <div className="error" role="alert">{erreur}</div>}
      {!id ? <section className="panel">
        <p className="eyebrow">Salon multijoueur</p><h1>Prépare ta salle</h1>
        <p>Crée un salon ou rejoins tes amis avec leur code.</p>
        <label htmlFor="pseudo">Ton pseudo</label>
        <input id="pseudo" value={pseudo} onChange={e => setPseudo(e.target.value)} maxLength={20} placeholder="Ex. Camille" autoComplete="nickname" />
        <div className="divider" />
        <h2>Créer une salle</h2>
        <label htmlFor="format">Format des équipes</label>
        <select id="format" value={taille} onChange={e => setTaille(Number(e.target.value))}>
          {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n} contre {n}</option>)}
        </select>
        <button disabled={occupe || !supabase} onClick={() => void executer(() => entrer(true))}>Créer la salle</button>
        <div className="divider" />
        <h2>Rejoindre une salle</h2>
        <label htmlFor="code">Code à 4 lettres</label>
        <input id="code" className="code-input" value={code} onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))} placeholder="ABCD" autoCapitalize="characters" />
        <button className="secondary" disabled={occupe || !supabase} onClick={() => void executer(() => entrer(false))}>Rejoindre</button>
      </section> : <section className="panel">
        <p className="eyebrow">Salle d’attente</p>
        <h1>{salle?.status === 'ready' ? 'Salle prête' : 'Votre salon'}</h1>
        {salle ? <>
          <div className="room-code"><span>Code à partager</span><strong>{salle.code}</strong></div>
          <p>{salle.team_size} contre {salle.team_size} · {membres.length}/{salle.team_size * 2} participants</p>
          <div className="teams">
            {(['A', 'B'] as const).map(eq => <div className="team" key={eq}>
              <h2>Équipe {eq}</h2>
              {membres.filter(m => m.team === eq).map(m => <div className="member" key={m.user_id}>
                <span>{m.nickname}{m.user_id === salle.host_id ? ' · hôte' : ''}{m.user_id === uid ? ' · toi' : ''}</span>
                <small className={m.ready ? 'ready' : ''}>{m.ready ? 'Prêt' : 'Attente'}</small>
              </div>)}
              {membres.filter(m => m.team === eq).length < salle.team_size && <p>Place disponible</p>}
            </div>)}
          </div>
          {salle.status === 'waiting' && <>
            <button disabled={occupe || !moi} onClick={() => void executer(() => modifier('set_lobby_ready', { p_ready: !moi?.ready }))}>
              {moi?.ready ? 'Annuler ma disponibilité' : 'Je suis prêt'}
            </button>
            <button className="secondary" disabled={occupe} onClick={() => void executer(() => modifier('switch_lobby_team'))}>Changer d’équipe</button>
            {uid === salle.host_id && <button disabled={occupe || !complet} onClick={() => void executer(() => modifier('lock_lobby'))}>Valider la salle</button>}
          </>}
          {salle.status === 'ready' && <p className="notice">La salle est validée. Le lancement des manches sera ajouté dans un prochain jalon.</p>}
          <button className="secondary" disabled={occupe} onClick={() => void executer(quitter)}>Quitter la salle</button>
        </> : <>
          <p>Chargement de la salle…</p>
          <button className="secondary" onClick={oublier}>Retour à l’accueil</button>
        </>}
      </section>}
    </>}
    <footer>Prototype · Salle d’attente</footer>
  </main>;
}
