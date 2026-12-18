-- Données fictives réservées à la base locale Supabase.
-- Ne pas exécuter ce fichier sur un projet hébergé.
insert into auth.users (id, aud, role, created_at, updated_at)
values
  ('00000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', now(), now()),
  ('00000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', now(), now())
on conflict (id) do nothing;
insert into public.lobbies (id, code, host_id, team_size)
values ('00000000-0000-4000-8000-000000000010', 'DEMO', '00000000-0000-4000-8000-000000000001', 1)
on conflict (id) do nothing;
insert into public.lobby_members (lobby_id, user_id, nickname, team, ready)
values
  ('00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000001', 'Démo A', 'A', true),
  ('00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000002', 'Démo B', 'B', true)
on conflict (lobby_id, user_id) do nothing;
