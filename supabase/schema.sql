-- Wyrmspire database schema for Supabase (Postgres).
-- Paste this whole file into the Supabase SQL editor and run it, then run game_data.sql.
-- It is safe to run again after an update.
--
-- Rules it enforces:
--   * Row level security is on for every table.
--   * A player can only write their own save. Everything else is written by the
--     functions at the bottom, which check what they are asked to do.
--   * Trades and guild boss damage are worked out here, never trusted from the game.

-- =====================================================================
-- Tables
-- =====================================================================

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name ~ '^[A-Za-z0-9_]{3,16}$'),
  created_at timestamptz not null default now()
);
create unique index if not exists players_name_lower on public.players (lower(name));

-- Which sign-in (device) belongs to which player. Recovery re-points a new device at an old player.
create table if not exists public.player_auth (
  auth_id uuid primary key references auth.users (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade
);
create index if not exists player_auth_player on public.player_auth (player_id);

-- Recovery code hashes. No policy at all: only the functions below can touch this.
create table if not exists public.player_secrets (
  player_id uuid primary key references public.players (id) on delete cascade,
  salt text not null,
  recovery_hash text not null,
  fails int not null default 0,
  locked_until timestamptz
);

create table if not exists public.saves (
  player_id uuid primary key references public.players (id) on delete cascade,
  data jsonb not null check (octet_length(data::text) < 600000),
  saved_at timestamptz not null,           -- when the game saved it on the device
  version int not null default 1,
  updated_at timestamptz not null default now()
);

-- Public snapshot used by leaderboards and profile pages. Written by submit_profile().
create table if not exists public.profiles (
  player_id uuid primary key references public.players (id) on delete cascade,
  name text not null,
  total_level int not null default 10,
  levels jsonb not null default '{}',      -- skill -> level (worked out here from XP)
  skill_xp jsonb not null default '{}',    -- skill -> XP
  gear jsonb not null default '{}',        -- slot -> { base, rarity }
  pet jsonb,                               -- { family, form, element, level }
  ascensions int not null default 0,
  rating int not null default 0,           -- combat rating, capped by Spellcasting level
  stats jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
create index if not exists profiles_total on public.profiles (total_level desc);
create index if not exists profiles_asc on public.profiles (ascensions desc);

create table if not exists public.boss_records (
  player_id uuid not null references public.players (id) on delete cascade,
  boss_id text not null,
  ms int not null,
  updated_at timestamptz not null default now(),
  primary key (player_id, boss_id)
);
create index if not exists boss_records_best on public.boss_records (boss_id, ms);

-- Ids the game knows about, with item values. Filled by game_data.sql (generated from the game's data files).
create table if not exists public.game_ids (
  kind text not null,                      -- 'item' | 'gear' | 'boss' | 'pet'
  id text not null,
  value int not null default 0,
  primary key (kind, id)
);

create table if not exists public.trades (
  id bigint generated always as identity primary key,
  from_player uuid not null references public.players (id) on delete cascade,
  to_player uuid not null references public.players (id) on delete cascade,
  from_name text not null,
  to_name text not null,
  item text not null,                      -- an item id, or 'gold'
  qty int not null check (qty > 0),
  value bigint not null,
  status text not null default 'pending' check (status in ('pending', 'claimed', 'declined', 'returned')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists trades_to on public.trades (to_player, status);
create index if not exists trades_from on public.trades (from_player, status);

create table if not exists public.trade_limits (
  player_id uuid not null references public.players (id) on delete cascade,
  day date not null,
  sent int not null default 0,
  value bigint not null default 0,
  primary key (player_id, day)
);

create table if not exists public.guild_boss (
  week int primary key,
  boss_id text not null,
  max_hp bigint not null,
  hp bigint not null,
  killed_at timestamptz,
  settled boolean not null default false
);

create table if not exists public.guild_boss_hits (
  week int not null,
  player_id uuid not null references public.players (id) on delete cascade,
  name text not null,
  damage bigint not null default 0,
  attacks_today int not null default 0,
  last_day date not null default current_date,
  primary key (week, player_id)
);

create table if not exists public.guild_boss_rewards (
  week int not null,
  player_id uuid not null references public.players (id) on delete cascade,
  marks int not null,
  egg text,
  claimed boolean not null default false,
  primary key (week, player_id)
);

create table if not exists public.feed (
  id bigint generated always as identity primary key,
  player_id uuid not null references public.players (id) on delete cascade,
  name text not null,
  kind text not null,
  detail text not null,
  created_at timestamptz not null default now()
);
create index if not exists feed_recent on public.feed (created_at desc);

-- =====================================================================
-- Row level security
-- =====================================================================

-- Who am I? The player linked to the signed-in device, or null.
create or replace function public.my_player() returns uuid
language sql stable security definer set search_path = public as $$
  select player_id from public.player_auth where auth_id = auth.uid()
$$;

alter table public.players enable row level security;
alter table public.player_auth enable row level security;
alter table public.player_secrets enable row level security;
alter table public.saves enable row level security;
alter table public.profiles enable row level security;
alter table public.boss_records enable row level security;
alter table public.game_ids enable row level security;
alter table public.trades enable row level security;
alter table public.trade_limits enable row level security;
alter table public.guild_boss enable row level security;
alter table public.guild_boss_hits enable row level security;
alter table public.guild_boss_rewards enable row level security;
alter table public.feed enable row level security;

-- Public reading (signed-in players only)
drop policy if exists players_read on public.players;
create policy players_read on public.players for select to authenticated using (true);
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (true);
drop policy if exists boss_records_read on public.boss_records;
create policy boss_records_read on public.boss_records for select to authenticated using (true);
drop policy if exists game_ids_read on public.game_ids;
create policy game_ids_read on public.game_ids for select to authenticated using (true);
drop policy if exists guild_boss_read on public.guild_boss;
create policy guild_boss_read on public.guild_boss for select to authenticated using (true);
drop policy if exists guild_hits_read on public.guild_boss_hits;
create policy guild_hits_read on public.guild_boss_hits for select to authenticated using (true);
drop policy if exists feed_read on public.feed;
create policy feed_read on public.feed for select to authenticated using (true);

-- Private reading
drop policy if exists player_auth_own on public.player_auth;
create policy player_auth_own on public.player_auth for select to authenticated using (auth_id = auth.uid());
drop policy if exists trades_mine on public.trades;
create policy trades_mine on public.trades for select to authenticated
  using (from_player = public.my_player() or to_player = public.my_player());
drop policy if exists trade_limits_own on public.trade_limits;
create policy trade_limits_own on public.trade_limits for select to authenticated using (player_id = public.my_player());
drop policy if exists guild_rewards_own on public.guild_boss_rewards;
create policy guild_rewards_own on public.guild_boss_rewards for select to authenticated using (player_id = public.my_player());

-- The one table players write directly: their own save, and only their own.
drop policy if exists saves_select on public.saves;
create policy saves_select on public.saves for select to authenticated using (player_id = public.my_player());
drop policy if exists saves_insert on public.saves;
create policy saves_insert on public.saves for insert to authenticated with check (player_id = public.my_player());
drop policy if exists saves_update on public.saves;
create policy saves_update on public.saves for update to authenticated
  using (player_id = public.my_player()) with check (player_id = public.my_player());

-- No insert, update or delete policy exists for any other table, so the game cannot write to them.
-- Belt and braces: take the write grants away as well.
revoke insert, update, delete on public.players, public.player_auth, public.player_secrets, public.profiles, public.boss_records,
  public.game_ids, public.trades, public.trade_limits, public.guild_boss, public.guild_boss_hits, public.guild_boss_rewards, public.feed
  from anon, authenticated;
revoke all on public.player_secrets from anon, authenticated;
revoke all on public.saves from anon;

-- Say exactly what a signed-in player may touch. (New Supabase projects no longer hand these out by default.)
grant usage on schema public to anon, authenticated;
grant select on public.players, public.player_auth, public.profiles, public.boss_records, public.game_ids, public.trades,
  public.trade_limits, public.guild_boss, public.guild_boss_hits, public.guild_boss_rewards, public.feed to authenticated;
grant select, insert, update on public.saves to authenticated;

-- =====================================================================
-- Helpers
-- =====================================================================

-- The game's XP curve (js/data/formulas.js), so levels are worked out here and cannot be invented.
create or replace function public.xp_for_level(lvl int) returns bigint
language plpgsql immutable as $$
declare pts float8 := 0; l int;
begin
  if lvl <= 1 then return 0; end if;
  for l in 1 .. least(lvl, 99) - 1 loop
    pts := pts + floor(l + 300 * power(2::float8, l / 7.0::float8));
  end loop;
  return floor(pts / 4)::bigint;
end $$;

create or replace function public.level_for_xp(xp numeric) returns int
language plpgsql immutable as $$
declare l int;
begin
  for l in reverse 99 .. 2 loop
    if public.xp_for_level(l) <= xp then return l; end if;
  end loop;
  return 1;
end $$;

create or replace function public.rating_cap(spell_level int) returns int
language sql immutable as $$ select (20 + 0.3 * spell_level * spell_level)::int $$;

create or replace function public.guild_week() returns int
language sql stable as $$ select floor(extract(epoch from now()) / 604800)::int $$;

-- =====================================================================
-- Accounts
-- =====================================================================

-- Pick (or change) your display name. Creates the player on first call.
create or replace function public.claim_name(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := public.my_player(); clean text := btrim(p_name);
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if clean !~ '^[A-Za-z0-9_]{3,16}$' then raise exception 'bad_name'; end if;
  if exists (select 1 from public.players where lower(name) = lower(clean) and id is distinct from me) then
    raise exception 'name_taken';
  end if;
  if me is null then
    insert into public.players (name) values (clean) returning id into me;
    insert into public.player_auth (auth_id, player_id) values (auth.uid(), me);
  else
    update public.players set name = clean where id = me;
    update public.profiles set name = clean where player_id = me;
  end if;
  return me;
end $$;

-- Make a new recovery code. It is returned once and only its hash is kept.
create or replace function public.new_recovery_code() returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := public.my_player(); code text; s text;
begin
  if me is null then raise exception 'no_player'; end if;
  code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16));
  s := replace(gen_random_uuid()::text, '-', '');
  insert into public.player_secrets (player_id, salt, recovery_hash)
    values (me, s, encode(sha256(convert_to(s || code, 'UTF8')), 'hex'))
  on conflict (player_id) do update set salt = excluded.salt, recovery_hash = excluded.recovery_hash, fails = 0, locked_until = null;
  return code;
end $$;

-- On a new device: name + recovery code links this device to the old player.
-- Five wrong codes lock recovery for that name for an hour.
create or replace function public.recover_account(p_name text, p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare target uuid; sec public.player_secrets%rowtype; clean text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select id into target from public.players where lower(name) = lower(btrim(p_name));
  if target is null then raise exception 'wrong_name_or_code'; end if;
  select * into sec from public.player_secrets where player_id = target for update;
  if not found then raise exception 'wrong_name_or_code'; end if;
  if sec.locked_until is not null and sec.locked_until > now() then raise exception 'locked'; end if;
  if sec.recovery_hash <> encode(sha256(convert_to(sec.salt || clean, 'UTF8')), 'hex') then
    update public.player_secrets
      set fails = case when fails + 1 >= 5 then 0 else fails + 1 end,
          locked_until = case when fails + 1 >= 5 then now() + interval '1 hour' else null end
      where player_id = target;
    return null;                       -- the game shows "wrong name or code"
  end if;
  update public.player_secrets set fails = 0, locked_until = null where player_id = target;
  insert into public.player_auth (auth_id, player_id) values (auth.uid(), target)
    on conflict (auth_id) do update set player_id = excluded.player_id;
  return target;
end $$;

-- =====================================================================
-- Profiles and records
-- =====================================================================

-- p: { xp: { skill: xp }, gear: { slot: { base, rarity } }, pet: { family, form, element, level },
--      ascensions, rating, stats: { ... } }
-- Levels are worked out here from XP. XP may not rise faster than the best possible rate since the
-- last submission, gear and pet ids must be ones the game has, and the combat rating is capped by level.
create or replace function public.submit_profile(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.my_player();
  old public.profiles%rowtype;
  skills text[] := array['herbalism','mining','hunting','fishing','alchemy','enchanting','runecrafting','cooking','spellcasting','taming'];
  k text; v numeric; prev numeric; lv int; total int := 0;
  lvls jsonb := '{}'; xps jsonb := '{}';
  elapsed numeric; asc_n int := coalesce((p->>'ascensions')::int, 0);
  g record; clean_gear jsonb := '{}'; clean_pet jsonb := null; r int;
begin
  if me is null then raise exception 'no_player'; end if;
  select * into old from public.profiles where player_id = me;
  elapsed := case when old.player_id is null then null else extract(epoch from now() - old.updated_at) end;
  if asc_n < 0 or asc_n > 1000 or (old.player_id is not null and asc_n > old.ascensions + 1) then raise exception 'bad_ascensions'; end if;

  foreach k in array skills loop
    v := floor(coalesce((p->'xp'->>k)::numeric, 0));
    if v < 0 or v > 200000000 then raise exception 'bad_xp'; end if;
    if old.player_id is not null and asc_n = old.ascensions then
      prev := coalesce((old.skill_xp->>k)::numeric, 0);
      if v - prev > 300 * elapsed + 20000 then raise exception 'xp_too_fast'; end if;
    end if;
    lv := public.level_for_xp(v);
    total := total + lv;
    lvls := lvls || jsonb_build_object(k, lv);
    xps := xps || jsonb_build_object(k, v);
  end loop;

  if jsonb_typeof(p->'gear') = 'object' then
    for g in select key, value from jsonb_each(p->'gear') loop
      if g.key not in ('staff','tome','hat','robe','gloves','boots','amulet','ring') then raise exception 'bad_gear'; end if;
      if not exists (select 1 from public.game_ids where kind = 'gear' and id = g.value->>'base') then raise exception 'bad_gear'; end if;
      clean_gear := clean_gear || jsonb_build_object(g.key,
        jsonb_build_object('base', g.value->>'base', 'rarity', least(4, greatest(0, coalesce((g.value->>'rarity')::int, 0)))));
    end loop;
  end if;

  if jsonb_typeof(p->'pet') = 'object' then
    if not exists (select 1 from public.game_ids where kind = 'pet' and id = p->'pet'->>'family') then raise exception 'bad_pet'; end if;
    clean_pet := jsonb_build_object('family', p->'pet'->>'family', 'form', left(coalesce(p->'pet'->>'form', 'base'), 4),
      'element', left(p->'pet'->>'element', 10), 'level', least(60, greatest(1, coalesce((p->'pet'->>'level')::int, 1))));
  end if;

  r := least(greatest(0, coalesce((p->>'rating')::numeric, 0))::int, public.rating_cap((lvls->>'spellcasting')::int));

  insert into public.profiles (player_id, name, total_level, levels, skill_xp, gear, pet, ascensions, rating, stats, updated_at)
  values (me, (select name from public.players where id = me), total, lvls, xps, clean_gear, clean_pet, asc_n, r,
    jsonb_build_object('kills', least(1e9, coalesce((p->'stats'->>'kills')::numeric, 0)),
                       'playHours', least(1e6, coalesce((p->'stats'->>'playHours')::numeric, 0)),
                       'hatched', least(1e6, coalesce((p->'stats'->>'hatched')::numeric, 0))), now())
  on conflict (player_id) do update set name = excluded.name, total_level = excluded.total_level, levels = excluded.levels,
    skill_xp = excluded.skill_xp, gear = excluded.gear, pet = excluded.pet, ascensions = excluded.ascensions,
    rating = excluded.rating, stats = excluded.stats, updated_at = now();
end $$;

-- Best kill time for a boss or dungeon. Only ever improves.
create or replace function public.submit_boss_time(p_boss text, p_ms int) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.my_player();
begin
  if me is null then raise exception 'no_player'; end if;
  if not exists (select 1 from public.game_ids where kind = 'boss' and id = p_boss) then raise exception 'bad_boss'; end if;
  if p_ms < 3000 or p_ms > 86400000 then raise exception 'bad_time'; end if;
  insert into public.boss_records (player_id, boss_id, ms) values (me, p_boss, p_ms)
  on conflict (player_id, boss_id) do update set ms = least(public.boss_records.ms, excluded.ms), updated_at = now();
end $$;

-- =====================================================================
-- Trading
-- =====================================================================

-- Offer an item (or gold) to a friend. Checks: the item exists, you own that many in your
-- cloud save, you have sent fewer than 5 trades today, and the value is not more than the
-- receiver's level allows. Returns the trade id; the game then removes the items locally.
create or replace function public.send_trade(p_to text, p_item text, p_qty int) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.my_player(); target public.players%rowtype; my_name text;
  unit int; total bigint; owned numeric; lim public.trade_limits%rowtype; cap bigint; new_id bigint;
  today date := (now() at time zone 'utc')::date;
begin
  if me is null then raise exception 'no_player'; end if;
  if p_qty is null or p_qty < 1 or p_qty > 1000000 then raise exception 'bad_qty'; end if;
  select * into target from public.players where lower(name) = lower(btrim(p_to));
  if target.id is null then raise exception 'no_such_player'; end if;
  if target.id = me then raise exception 'cannot_trade_with_yourself'; end if;

  if p_item = 'gold' then unit := 1;
  else
    select value into unit from public.game_ids where kind = 'item' and id = p_item;
    if unit is null then raise exception 'not_tradable'; end if;
  end if;
  total := greatest(1, unit)::bigint * p_qty;

  select case when p_item = 'gold' then (data->>'gold')::numeric else (data->'bank'->>p_item)::numeric end
    into owned from public.saves where player_id = me;
  if coalesce(owned, 0) < p_qty then raise exception 'not_enough'; end if;

  insert into public.trade_limits (player_id, day) values (me, today) on conflict do nothing;
  select * into lim from public.trade_limits where player_id = me and day = today for update;
  if lim.sent >= 5 then raise exception 'daily_limit'; end if;

  select 1000 + 250 * coalesce((select total_level from public.profiles where player_id = target.id), 10) into cap;
  if total > cap then raise exception 'too_valuable'; end if;

  select name into my_name from public.players where id = me;
  insert into public.trades (from_player, to_player, from_name, to_name, item, qty, value)
    values (me, target.id, my_name, target.name, p_item, p_qty, total) returning id into new_id;
  update public.trade_limits set sent = sent + 1, value = value + total where player_id = me and day = today;
  return new_id;
end $$;

-- Receiver: accept (the item is handed over, once) or decline (it goes back to the sender).
create or replace function public.respond_trade(p_id bigint, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := public.my_player(); t public.trades%rowtype;
begin
  if me is null then raise exception 'no_player'; end if;
  select * into t from public.trades where id = p_id for update;
  if not found or t.to_player <> me or t.status <> 'pending' then raise exception 'nothing_to_claim'; end if;
  if t.created_at < now() - interval '48 hours' then raise exception 'expired'; end if;
  update public.trades set status = case when p_accept then 'claimed' else 'declined' end, resolved_at = now() where id = p_id;
  if p_accept then return jsonb_build_object('item', t.item, 'qty', t.qty); end if;
  return null;
end $$;

-- Sender: take back a trade that was declined, has expired (48 hours), or is still waiting.
create or replace function public.reclaim_trade(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := public.my_player(); t public.trades%rowtype;
begin
  if me is null then raise exception 'no_player'; end if;
  select * into t from public.trades where id = p_id for update;
  if not found or t.from_player <> me or t.status not in ('pending', 'declined') then raise exception 'nothing_to_claim'; end if;
  update public.trades set status = 'returned', resolved_at = now() where id = p_id;
  return jsonb_build_object('item', t.item, 'qty', t.qty);
end $$;

-- =====================================================================
-- Weekly guild boss
-- =====================================================================

-- Pay out a finished week. Killed: 15 Guild Marks plus up to 50 by share of damage, and a chance
-- of a dragon egg that grows with your share. Not killed: 5 marks for turning up.
create or replace function public.settle_guild_boss(p_week int) returns void
language plpgsql security definer set search_path = public as $$
declare b public.guild_boss%rowtype; total numeric; h record; share numeric; egg text;
begin
  select * into b from public.guild_boss where week = p_week for update;
  if not found or b.settled then return; end if;
  select coalesce(sum(damage), 0) into total from public.guild_boss_hits where week = p_week;
  for h in select * from public.guild_boss_hits where week = p_week and damage > 0 loop
    share := h.damage / greatest(total, 1);
    egg := null;
    if b.killed_at is not null and random() < least(0.5, 0.05 + share * 0.5) then egg := 'dragon_egg_' || split_part(b.boss_id, '_', 1); end if;
    insert into public.guild_boss_rewards (week, player_id, marks, egg)
      values (p_week, h.player_id, case when b.killed_at is not null then 15 + round(50 * share)::int else 5 end, egg)
    on conflict do nothing;
  end loop;
  update public.guild_boss set settled = true where week = p_week;
end $$;

-- This week's boss, made on first use. Its HP is sized from how hard last week's raiders could hit,
-- so it takes most of the group turning up most days to bring it down.
create or replace function public.ensure_guild_boss() returns public.guild_boss
language plpgsql security definer set search_path = public as $$
declare w int := public.guild_week(); b public.guild_boss%rowtype; hp_new numeric; old_week int;
  dragons text[] := array['fire_wyrm', 'frost_wyrm', 'arcane_wyrm', 'nature_wyrm', 'shadow_wyrm'];
begin
  select * into b from public.guild_boss where week = w;
  if found then return b; end if;
  for old_week in select week from public.guild_boss where week < w and not settled loop
    perform public.settle_guild_boss(old_week);
  end loop;
  select coalesce(sum(pr.rating), 0) * 60 * 21 * 0.6 into hp_new
    from public.guild_boss_hits h join public.profiles pr on pr.player_id = h.player_id where h.week = w - 1;
  hp_new := greatest(30000, hp_new);
  insert into public.guild_boss (week, boss_id, max_hp, hp) values (w, dragons[(w % 5) + 1], hp_new, hp_new) on conflict do nothing;
  select * into b from public.guild_boss where week = w;
  return b;
end $$;

-- One raid attack. The game sends nothing: damage comes from your stored combat rating
-- (already capped by level) and a roll made here. Three attacks a day.
create or replace function public.guild_boss_attack() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.my_player(); b public.guild_boss%rowtype; pr public.profiles%rowtype; h public.guild_boss_hits%rowtype;
  today date := (now() at time zone 'utc')::date; dmg bigint; left_hp bigint;
begin
  if me is null then raise exception 'no_player'; end if;
  select * into pr from public.profiles where player_id = me;
  if not found then raise exception 'no_profile'; end if;
  perform public.ensure_guild_boss();
  select * into b from public.guild_boss where week = public.guild_week() for update;   -- one attack at a time
  if b.hp <= 0 then raise exception 'already_dead'; end if;

  insert into public.guild_boss_hits (week, player_id, name, last_day) values (b.week, me, pr.name, today) on conflict do nothing;
  select * into h from public.guild_boss_hits where week = b.week and player_id = me for update;
  if h.last_day <> today then h.attacks_today := 0; end if;
  if h.attacks_today >= 3 then raise exception 'no_attacks_left'; end if;

  dmg := least(b.hp, greatest(1, round(least(pr.rating, public.rating_cap((pr.levels->>'spellcasting')::int)) * 60 * (0.8 + random() * 0.4))::bigint));
  left_hp := b.hp - dmg;
  update public.guild_boss set hp = left_hp, killed_at = case when left_hp <= 0 then now() else null end where week = b.week;
  update public.guild_boss_hits set damage = damage + dmg, attacks_today = h.attacks_today + 1, last_day = today, name = pr.name
    where week = b.week and player_id = me;
  if left_hp <= 0 then perform public.settle_guild_boss(b.week); end if;
  return jsonb_build_object('damage', dmg, 'hp', left_hp, 'max_hp', b.max_hp, 'killed', left_hp <= 0, 'attacks_left', 2 - h.attacks_today);
end $$;

-- Everything the guild boss screen needs in one call (also rolls the week over).
create or replace function public.guild_state() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := public.my_player(); b public.guild_boss%rowtype; h public.guild_boss_hits%rowtype;
  today date := (now() at time zone 'utc')::date;
begin
  if me is null then raise exception 'no_player'; end if;
  b := public.ensure_guild_boss();
  select * into h from public.guild_boss_hits where week = b.week and player_id = me;
  return jsonb_build_object(
    'week', b.week, 'boss', b.boss_id, 'hp', b.hp, 'max_hp', b.max_hp, 'killed', b.killed_at is not null,
    'my_damage', coalesce(h.damage, 0),
    'attacks_left', case when h.player_id is null or h.last_day <> today then 3 else 3 - h.attacks_today end,
    'top', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'damage', x.damage)), '[]'::jsonb)
            from (select name, damage from public.guild_boss_hits where week = b.week order by damage desc limit 10) x),
    'rewards', (select coalesce(jsonb_agg(jsonb_build_object('week', r.week, 'marks', r.marks, 'egg', r.egg)), '[]'::jsonb)
                from public.guild_boss_rewards r where r.player_id = me and not r.claimed));
end $$;

-- Collect every unclaimed reward. Each can be collected once.
create or replace function public.claim_guild_rewards() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := public.my_player(); marks_total int; eggs jsonb;
begin
  if me is null then raise exception 'no_player'; end if;
  with got as (
    update public.guild_boss_rewards set claimed = true where player_id = me and not claimed returning marks, egg)
  select coalesce(sum(marks), 0)::int, coalesce(jsonb_agg(egg) filter (where egg is not null), '[]'::jsonb) into marks_total, eggs from got;
  return jsonb_build_object('marks', marks_total, 'eggs', eggs);
end $$;

-- =====================================================================
-- Activity feed
-- =====================================================================

create or replace function public.post_feed(p_kind text, p_detail text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.my_player();
begin
  if me is null then raise exception 'no_player'; end if;
  if p_kind not in ('rare_drop', 'level_99', 'ascension', 'boss_kill', 'dragon_egg') then raise exception 'bad_kind'; end if;
  if p_detail is null or length(p_detail) < 1 or length(p_detail) > 80 then raise exception 'bad_detail'; end if;
  if (select count(*) from public.feed where player_id = me and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'slow_down';
  end if;
  insert into public.feed (player_id, name, kind, detail) values (me, (select name from public.players where id = me), p_kind, p_detail);
  delete from public.feed where created_at < now() - interval '30 days';
end $$;

-- =====================================================================
-- Who may call what
-- =====================================================================
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.my_player(), public.claim_name(text), public.new_recovery_code(), public.recover_account(text, text),
  public.submit_profile(jsonb), public.submit_boss_time(text, int),
  public.send_trade(text, text, int), public.respond_trade(bigint, boolean), public.reclaim_trade(bigint),
  public.guild_boss_attack(), public.guild_state(), public.claim_guild_rewards(), public.post_feed(text, text),
  public.xp_for_level(int), public.level_for_xp(numeric), public.rating_cap(int), public.guild_week()
  to authenticated;
-- settle_guild_boss and ensure_guild_boss are only called by the functions above.
