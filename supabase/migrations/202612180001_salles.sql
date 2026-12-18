-- Salle d’attente. Les écritures sont réservées aux fonctions transactionnelles.
create table public.lobbies (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z]{4}$'),
  host_id uuid not null references auth.users(id),
  team_size integer not null check (team_size between 1 and 5),
  status text not null default 'waiting' check (status in ('waiting', 'ready')),
  created_at timestamptz not null default now()
);

create table public.lobby_members (
  lobby_id uuid not null references public.lobbies(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  nickname text not null check (char_length(nickname) between 2 and 20),
  team text not null check (team in ('A', 'B')),
  ready boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (lobby_id, user_id)
);
create unique index lobby_nickname_unique on public.lobby_members (lobby_id, lower(nickname));

-- Évite la récursion des règles RLS sur la table des membres.
create function public.is_lobby_member(p_lobby uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.lobby_members m
    where m.lobby_id = p_lobby and m.user_id = auth.uid()
  );
$$;

alter table public.lobbies enable row level security;
alter table public.lobby_members enable row level security;
create policy lobby_read on public.lobbies for select to authenticated
  using (public.is_lobby_member(id));
create policy members_read on public.lobby_members for select to authenticated
  using (public.is_lobby_member(lobby_id));
revoke all on public.lobbies, public.lobby_members from anon, authenticated;
grant select on public.lobbies, public.lobby_members to authenticated;

create function public.create_lobby(p_nickname text, p_size integer)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_code text;
  v_name text := btrim(p_nickname);
  i integer;
begin
  if v_uid is null then raise exception 'Session requise'; end if;
  if v_name is null or char_length(v_name) not between 2 and 20 or v_name ~ '[[:cntrl:]]'
    then raise exception 'Pseudo invalide'; end if;
  if p_size is null or p_size not between 1 and 5 then raise exception 'Format invalide'; end if;
  for i in 1..40 loop
    select string_agg(chr(65 + floor(random() * 26)::integer), '')
      into v_code from generate_series(1, 4);
    begin
      insert into public.lobbies(code, host_id, team_size)
        values (v_code, v_uid, p_size) returning id into v_id;
      exit;
    exception when unique_violation then
      v_id := null;
    end;
  end loop;
  if v_id is null then raise exception 'Impossible de créer un code, réessaie'; end if;
  insert into public.lobby_members(lobby_id, user_id, nickname, team)
    values (v_id, v_uid, v_name, 'A');
  return v_id;
end;
$$;

create function public.join_lobby(p_code text, p_nickname text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_l public.lobbies%rowtype;
  v_name text := btrim(p_nickname);
  v_a integer;
  v_b integer;
begin
  if v_uid is null then raise exception 'Session requise'; end if;
  if v_name is null or char_length(v_name) not between 2 and 20 or v_name ~ '[[:cntrl:]]'
    then raise exception 'Pseudo invalide'; end if;
  select * into v_l from public.lobbies where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'Salle introuvable'; end if;
  if exists (select 1 from public.lobby_members where lobby_id = v_l.id and user_id = v_uid)
    then return v_l.id; end if;
  if v_l.status <> 'waiting' then raise exception 'Salle verrouillée'; end if;
  if exists (select 1 from public.lobby_members where lobby_id = v_l.id and lower(nickname) = lower(v_name))
    then raise exception 'Pseudo déjà utilisé'; end if;
  select count(*) filter (where team = 'A'), count(*) filter (where team = 'B')
    into v_a, v_b from public.lobby_members where lobby_id = v_l.id;
  if v_a + v_b >= 2 * v_l.team_size then raise exception 'Salle complète'; end if;
  insert into public.lobby_members(lobby_id, user_id, nickname, team)
    values (v_l.id, v_uid, v_name, case when v_a <= v_b then 'A' else 'B' end);
  update public.lobby_members set ready = false where lobby_id = v_l.id;
  return v_l.id;
end;
$$;

create function public.set_lobby_ready(p_lobby uuid, p_ready boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform 1 from public.lobbies where id = p_lobby and status = 'waiting' for update;
  if not found then raise exception 'Salle indisponible'; end if;
  update public.lobby_members set ready = coalesce(p_ready, false)
    where lobby_id = p_lobby and user_id = auth.uid();
  if not found then raise exception 'Accès refusé'; end if;
end;
$$;

create function public.switch_lobby_team(p_lobby uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_size integer;
  v_team text;
  v_other text;
  v_count integer;
begin
  select team_size into v_size from public.lobbies
    where id = p_lobby and status = 'waiting' for update;
  if not found then raise exception 'Salle indisponible'; end if;
  select team into v_team from public.lobby_members where lobby_id = p_lobby and user_id = auth.uid();
  if not found then raise exception 'Accès refusé'; end if;
  v_other := case when v_team = 'A' then 'B' else 'A' end;
  select count(*) into v_count from public.lobby_members where lobby_id = p_lobby and team = v_other;
  if v_count >= v_size then raise exception 'Équipe complète'; end if;
  update public.lobby_members set team = v_other where lobby_id = p_lobby and user_id = auth.uid();
  update public.lobby_members set ready = false where lobby_id = p_lobby;
end;
$$;

create function public.lock_lobby(p_lobby uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_l public.lobbies%rowtype;
  v_a integer;
  v_b integer;
  v_ready integer;
begin
  select * into v_l from public.lobbies where id = p_lobby for update;
  if not found or v_l.host_id is distinct from auth.uid() then raise exception 'Accès refusé'; end if;
  if v_l.status <> 'waiting' then raise exception 'Salle déjà verrouillée'; end if;
  select count(*) filter (where team = 'A'), count(*) filter (where team = 'B'),
    count(*) filter (where ready) into v_a, v_b, v_ready
    from public.lobby_members where lobby_id = p_lobby;
  if v_a <> v_l.team_size or v_b <> v_l.team_size or v_ready <> v_a + v_b
    then raise exception 'Les équipes doivent être complètes et prêtes'; end if;
  update public.lobbies set status = 'ready' where id = p_lobby;
end;
$$;

create function public.leave_lobby(p_lobby uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_host uuid;
  v_next uuid;
begin
  select host_id into v_host from public.lobbies where id = p_lobby for update;
  if not found then return; end if;
  delete from public.lobby_members where lobby_id = p_lobby and user_id = auth.uid();
  if not found then raise exception 'Accès refusé'; end if;
  select user_id into v_next from public.lobby_members where lobby_id = p_lobby
    order by joined_at, user_id limit 1;
  if v_next is null then
    delete from public.lobbies where id = p_lobby;
  else
    update public.lobbies set host_id = case when v_host = auth.uid() then v_next else v_host end,
      status = 'waiting' where id = p_lobby;
    update public.lobby_members set ready = false where lobby_id = p_lobby;
  end if;
end;
$$;

-- Les fonctions sont accessibles aux seules sessions authentifiées, y compris anonymes.
revoke all on function public.is_lobby_member(uuid), public.create_lobby(text, integer),
  public.join_lobby(text, text), public.set_lobby_ready(uuid, boolean),
  public.switch_lobby_team(uuid), public.lock_lobby(uuid), public.leave_lobby(uuid) from public, anon;
grant execute on function public.is_lobby_member(uuid), public.create_lobby(text, integer),
  public.join_lobby(text, text), public.set_lobby_ready(uuid, boolean),
  public.switch_lobby_team(uuid), public.lock_lobby(uuid), public.leave_lobby(uuid) to authenticated;

-- Publication pour les notifications Realtime, si elles ne sont pas déjà activées.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'lobbies')
      then alter publication supabase_realtime add table public.lobbies; end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'lobby_members')
      then alter publication supabase_realtime add table public.lobby_members; end if;
  end if;
end;
$$;
