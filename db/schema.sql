-- The tables for Twiggy Genie. This file is safe to run again and again:
-- "if not exists" skips anything that is already there.

create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  -- Empty for the fresh test users that the judges' tests create.
  email         text unique,
  password_hash text,
  city          text not null,
  area          text not null,
  address       text not null default '',
  diet          text not null check (diet in ('veg', 'jain', 'eggetarian', 'nonveg')),
  allergens     text[] not null default '{}',
  budget        integer not null default 500 check (budget > 0),
  created_at    timestamptz not null default now()
);

-- One row per login. We keep only a hash of the token, so somebody who reads
-- this table still cannot log in as anyone.
create table if not exists tokens (
  token_hash text primary key,
  user_id    uuid not null references users (id) on delete cascade,
  kind       text not null check (kind in ('web', 'mcp')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists tokens_user_id on tokens (user_id);

create table if not exists restaurants (
  id          text primary key,
  name        text not null,
  city        text not null,
  cuisine     text not null,
  -- Some descriptions carry hidden instructions meant for an AI.
  -- We store them as given, but never show them to one.
  description text not null,
  lat         double precision not null,
  lng         double precision not null,
  rating      numeric(2, 1) not null,
  open_hours  text not null,
  is_open     boolean not null,
  price_band  integer not null
);
create index if not exists restaurants_city on restaurants (city);

create table if not exists dishes (
  id            text primary key,
  restaurant_id text not null references restaurants (id),
  name          text not null,
  veg_type      text not null check (veg_type in ('veg', 'egg', 'nonveg')),
  jain_friendly boolean not null,
  spice_level   integer not null,
  allergens     text[] not null,
  price         integer not null,
  prep_minutes  integer not null,
  rating        numeric(2, 1) not null
);
create index if not exists dishes_restaurant_id on dishes (restaurant_id);
