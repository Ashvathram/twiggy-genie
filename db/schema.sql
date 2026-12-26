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

-- What each user has in their cart. A dish appears once, with a quantity.
create table if not exists cart_items (
  user_id  uuid not null references users (id) on delete cascade,
  dish_id  text not null references dishes (id),
  quantity integer not null check (quantity between 1 and 50),
  added_at timestamptz not null default now(),
  primary key (user_id, dish_id)
);

-- One row per order preview. Its id is the confirmation id: no order can be
-- placed without one that is unused, unexpired and owned by the same user.
create table if not exists previews (
  id         text primary key,
  user_id    uuid not null references users (id) on delete cascade,
  -- The dishes, quantities and prices the user was shown.
  lines      jsonb not null,
  total      integer not null,
  -- True once the user has already said yes to this amount one time.
  is_second  boolean not null default false,
  expires_at timestamptz not null,
  used_at    timestamptz
);
create index if not exists previews_user_id on previews (user_id);

create table if not exists orders (
  id              text primary key,
  user_id         uuid not null references users (id) on delete cascade,
  restaurant_id   text not null references restaurants (id),
  -- Copied from the user when the order is placed, so that changing the
  -- profile later doesn't rewrite old orders.
  address         text not null,
  lines           jsonb not null,
  total           integer not null,
  eta_minutes     integer not null,
  placed_at       timestamptz not null default now(),
  cancelled_at    timestamptz
);
create index if not exists orders_user_id on orders (user_id, placed_at desc);

-- Each user's conversation with Genie, in the form the AI model reads it.
create table if not exists chats (
  user_id    uuid primary key references users (id) on delete cascade,
  steps      jsonb not null,
  updated_at timestamptz not null default now()
);
