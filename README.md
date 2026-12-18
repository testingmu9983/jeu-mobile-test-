# Arène · Jalon 1

Prototype de salle d’attente multijoueur mobile. Créer ou rejoindre une salle par code, choisir le format, changer d’équipe, indiquer sa disponibilité et valider une salle complète.

## Ce qui fonctionne

- React, TypeScript, Vite et Tailwind, interface française adaptée au téléphone.
- Authentification anonyme Supabase, sans adresse e-mail ni mot de passe.
- Fonctions SQL atomiques, contrôle de l’hôte, capacité des équipes et règles RLS.
- Notifications Realtime et actualisation de secours toutes les 8 secondes.
- Manifeste PWA, icônes et cache du squelette public. Les salles nécessitent Internet.
- Écran initial de consignes de sécurité.

## Hypothèses et limites

Un salon accepte 2 à 10 participants. Les équipes sont équilibrées automatiquement à l’arrivée. Toute modification de composition annule les disponibilités. L’hôte valide quand les deux équipes sont complètes et prêtes. Si l’hôte quitte, le rôle passe au membre le plus ancien.

Le code à quatre lettres sert à rejoindre une salle et ne constitue pas un secret fort. Avant une ouverture publique, ajouter une protection anti-abus, une limitation des essais de codes, un nettoyage des sessions anonymes et des salles abandonnées. Le stockage du navigateur conserve la session anonyme. Effacer les données du navigateur fait perdre cette identité.

Ce jalon ne lance aucune manche et ne collecte aucune position. Les fonctions de carte, QR et économie sont prévues comme étapes ultérieures. Le projet vise des interactions de jeu abstraites, sans suivi tactique de personnes ni intégration d’armes réelles.

## 1. Préparer Supabase

1. Ouvre le tableau de bord Supabase du projet correspondant à l’URL fournie.
2. Dans Authentication, active les connexions anonymes dans les réglages de connexion.
3. Dans Settings → API Keys, copie la clé **Publishable**. Une ancienne clé publique `anon` fonctionne aussi. Ne mets jamais une clé `secret` ou `service_role` dans le navigateur.
4. Pour un projet neuf, ouvre SQL Editor et exécute le contenu de `supabase/migrations/202612180001_salles.sql`. Si le projet contient déjà des tables portant ces noms, examine les conflits avant exécution. Cette migration n’a pas été appliquée au projet hébergé.

Autre méthode avec Supabase CLI installé et connecté, depuis ce dossier

```powershell
supabase login
supabase link --project-ref fwueputrvtmxqopojgaq
supabase db push --dry-run
supabase db push
```

Le fichier `seed.sql` est réservé au développement local. Ne l’exécute pas sur le projet hébergé.

## 2. Démarrer l’application

Installe Node.js 20 ou plus récent. Dans PowerShell, depuis ce dossier

```powershell
Copy-Item .env.example .env.local
notepad .env.local
```

Remplace la valeur `COLLER_LA_CLE_PUBLIQUE_PUBLISHABLE_OU_ANON` par la clé publique. L’URL du projet fourni est déjà renseignée. Puis lance

```powershell
npm.cmd ci
npm.cmd run dev
```

Ouvre l’adresse locale affichée par Vite. Sur macOS ou Linux, utilise `npm` à la place de `npm.cmd`.

## 3. Tester le jalon

1. Ouvre l’application dans deux navigateurs distincts, ou sur deux appareils avec une URL HTTPS accessible. Deux onglets d’un même profil partagent la session.
2. Accepte les consignes dans chaque navigateur. Dans le premier, saisis un pseudo, choisis 1 contre 1 et crée la salle.
3. Dans le second, saisis un autre pseudo et le code affiché, puis rejoins la salle.
4. Vérifie la répartition A et B. Les deux participants appuient sur « Je suis prêt ».
5. L’hôte appuie sur « Valider la salle ». Les deux écrans doivent afficher « Salle prête ».
6. Quitte la salle et vérifie que le rôle d’hôte est transféré si nécessaire.

Pour créer un salon temporaire depuis le terminal, après configuration de `.env.local`

```powershell
npm.cmd run salle:test
```

Le terminal affiche un code et attend Entrée pour fermer le salon. Une session anonyme de test est créée dans le projet configuré.

## 4. Vérifier le code

```powershell
npm.cmd test
npm.cmd run build
```

Les tests couvrent les validations du salon et exécutent la migration dans PostgreSQL embarqué avec une simulation d’Auth. Ils vérifient notamment les droits de lecture, la capacité, la validation par l’hôte et le transfert du rôle. Les échanges Realtime demandent un projet Supabase configuré. Pour un environnement local complet, utilise Supabase CLI et un moteur compatible Docker avec `supabase start`. Les données de démonstration sont alors chargées par le seed local.

## 5. Déployer

Sur Vercel ou Netlify, importe le dépôt avec le dossier `jeu-mobile` comme racine du projet. Configure `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` avec la clé publique. Utilise `npm run build` comme commande de compilation et `dist` comme dossier de sortie. Déploie en HTTPS.

Sur iPhone, ouvre le site HTTPS dans Safari, touche Partager puis « Sur l’écran d’accueil ». Sur Android, utilise l’option d’installation du navigateur. Les futures fonctions de caméra et de localisation nécessiteront HTTPS et les autorisations du navigateur.

## Références

- https://supabase.com/docs/guides/auth/auth-anonymous
- https://supabase.com/docs/guides/getting-started/api-keys
- https://supabase.com/docs/guides/local-development
