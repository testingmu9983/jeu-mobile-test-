# Plan d’architecture

## Objectif du premier jalon
Une application mobile installable permettant de créer ou rejoindre une salle, choisir un format, répartir les participants et signaler leur disponibilité.

## Architecture
- React, TypeScript, Vite et Tailwind pour l’interface en français.
- Supabase Auth anonyme pour identifier chaque session sans compte classique.
- Postgres pour les salles et participants. Les modifications passent par des fonctions SQL contrôlées et atomiques.
- RLS limite la lecture aux membres de la salle. Realtime signale les changements, avec actualisation périodique de secours.
- Une PWA fournit le manifeste et un cache du squelette de l’application.

## Jalons
1. Salle d’attente, format, équipes et disponibilité.
2. Carte et zone de jeu, avec consentement à la localisation et minimisation des données.
3. Interaction QR abstraite et validation serveur.
4. Gestion des manches et objectifs abstraits.
5. Économie virtuelle et objets abstraits.
6. Capacités virtuelles et règles de partie.
7. Sécurité, accessibilité, installation et tests mobiles.

Les étapes suivantes restent à concevoir. Aucun suivi des adversaires ni mécanisme lié à des armes réelles ne fait partie de ce jalon.
