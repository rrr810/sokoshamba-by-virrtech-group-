-- SokoShamba by VirrTech — Schema v3 (part 1: tables)
create extension if not exists "uuid-ossp";

create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null,
  email text not null,
  phone text,
  account_type text not null default 'buyer',
  county text default 'Nairobi',
  location text default '',
  bio text default '',
  avatar_url text default '',
  verified boolean default false,
  rating numeric(3,2) default 5.00,
  vehicle_type text,
  payload_capacity_kg numeric(8,2),
  availability_status text default 'available',
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create table if not exists public.products (
  id uuid default uuid_generate_v4() primary key,
  seller_id uuid references public.profiles(id) on delete cascade not null,
  category_id text,
  name text not null,
  description text,
  price numeric(12,2) not null default 0,
  unit text not null default 'kg',
  quantity numeric(12,2) not null default 0,
  min_order numeric(12,2) default 1,
  county text not null default 'Nairobi',
  sub_county text,
  location text,
  delivery_option text default 'Pickup & Delivery',
  contact_preference text default 'WhatsApp & Call',
  emoji text default '',
  status text default 'published',
  created_at timestamptz default now() not null
);

create table if not exists public.product_images (
  id uuid default uuid_generate_v4() primary key,
  product_id uuid references public.products(id) on delete cascade not null,
  url text not null,
  position integer default 0
);

create table if not exists public.orders (
  id uuid default uuid_generate_v4() primary key,
  reference text unique not null,
  buyer_id uuid references public.profiles(id) on delete set null,
  seller_id uuid references public.profiles(id) on delete set null,
  subtotal numeric(12,2) not null default 0,
  buyer_service_fee numeric(12,2) not null default 70.00,
  delivery_fee numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  farmer_commission_rate numeric(5,4) not null default 0.0500,
  farmer_commission numeric(12,2) default 0,
  farmer_net_payout numeric(12,2) default 0,
  commission numeric(12,2) default 0,
  seller_payout numeric(12,2) default 0,
  payment_method text default 'M-Pesa (Till 6978116)',
  payment_status text default 'Pending',
  status text default 'Pending',
  payout_status text default 'pending',
  payout_at timestamptz,
  payout_by text,
  payout_notes text,
  mpesa_receipt text,
  rider_id uuid references public.profiles(id) on delete set null,
  rider_assigned_at timestamptz,
  picked_up_at timestamptz,
  farmer_confirmed_pickup boolean default false,
  buyer_confirmed_delivery boolean default false,
  delivery_confirmed_at timestamptz,
  address jsonb not null default '{}'::jsonb,
  timeline jsonb not null default '[]'::jsonb,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create table if not exists public.order_items (
  id uuid default uuid_generate_v4() primary key,
  order_id uuid references public.orders(id) on delete cascade not null,
  product_id uuid references public.products(id) on delete set null,
  name_snapshot text not null,
  price_snapshot numeric(12,2) not null default 0,
  qty numeric(12,2) not null default 1,
  unit text not null default 'kg',
  image_url text
);

create table if not exists public.delivery_jobs (
  id uuid default uuid_generate_v4() primary key,
  order_id uuid not null,
  rider_id uuid references public.profiles(id) on delete set null,
  status text default 'available',
  vehicle_type text default 'Boda-boda',
  distance_km numeric(8,2) default 0,
  weight_kg numeric(8,2) default 0,
  fee_total numeric(12,2) default 0,
  rider_earns numeric(12,2) default 0,
  platform_earns numeric(12,2) default 0,
  pickup_county text default 'Nairobi',
  pickup_location text,
  dropoff_county text default 'Nairobi',
  dropoff_location text,
  pickup_at timestamptz,
  delivered_at timestamptz,
  confirmed_at timestamptz,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create table if not exists public.payouts (
  id uuid default gen_random_uuid() primary key,
  order_id uuid references public.orders(id) on delete set null,
  user_id uuid references public.profiles(id) on delete set null,
  payout_type text check (payout_type in ('farmer','rider')),
  amount numeric(12,2) default 0,
  mpesa_phone text,
  mpesa_receipt text,
  status text default 'pending',
  notes text,
  processed_by text,
  processed_at timestamptz,
  created_at timestamptz default now() not null
);

create table if not exists public.services (
  id uuid default uuid_generate_v4() primary key,
  provider_id uuid references public.profiles(id) on delete cascade not null,
  category text not null,
  name text not null,
  description text,
  price numeric(12,2) not null default 0,
  unit text not null default 'job',
  county text not null default 'Nairobi',
  location text,
  emoji text default '',
  rating numeric(3,2) default 5.00,
  created_at timestamptz default now() not null
);

create table if not exists public.service_bookings (
  id uuid default uuid_generate_v4() primary key,
  service_id uuid references public.services(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  date text,
  qty numeric(12,2) default 1,
  notes text,
  status text default 'pending',
  created_at timestamptz default now() not null
);

create table if not exists public.market_prices (
  id uuid default uuid_generate_v4() primary key,
  crop text not null,
  market text not null,
  county text not null,
  price numeric(12,2) not null default 0,
  unit text not null default 'kg',
  trend numeric(5,2) default 0,
  source text default 'SokoShamba market monitoring',
  recorded_on date default current_date not null,
  created_at timestamptz default now() not null
);

create table if not exists public.advisory_articles (
  id text primary key,
  category text not null,
  title text not null,
  author text default 'SokoShamba Desk',
  read_minutes integer default 5,
  image_url text,
  excerpt text,
  body text,
  is_published boolean default true,
  published_at timestamptz default now() not null,
  created_at timestamptz default now() not null
);

create table if not exists public.reviews (
  id uuid default uuid_generate_v4() primary key,
  order_id uuid references public.orders(id) on delete cascade,
  subject_id uuid references public.profiles(id) on delete cascade not null,
  reviewer_id uuid references public.profiles(id) on delete cascade not null,
  rating integer check (rating between 1 and 5),
  comment text,
  review_type text default 'seller',
  created_at timestamptz default now() not null
);

create table if not exists public.notifications (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  type text default 'system',
  title text not null,
  body text not null,
  read boolean default false,
  created_at timestamptz default now() not null
);

create table if not exists public.rider_profiles (
  id uuid references public.profiles(id) on delete cascade primary key,
  active_county text default 'Nairobi',
  vehicle_type text,
  payload_capacity_kg numeric(8,2),
  availability_status text default 'available',
  created_at timestamptz default now() not null
);

create table if not exists public.payments (
  id uuid default gen_random_uuid() primary key,
  reference text,
  order_id uuid references public.orders(id) on delete set null,
  amount numeric(12,2) default 0,
  status text default 'pending',
  provider text default 'paystack',
  raw jsonb default '{}'::jsonb,
  paid_at timestamptz,
  created_at timestamptz default now() not null
);

create index if not exists idx_products_status on public.products(status);
create index if not exists idx_products_seller on public.products(seller_id);
create index if not exists idx_orders_buyer on public.orders(buyer_id);
create index if not exists idx_orders_seller on public.orders(seller_id);
create index if not exists idx_orders_reference on public.orders(reference);
create index if not exists idx_delivery_jobs_status on public.delivery_jobs(status);
create index if not exists idx_delivery_jobs_rider on public.delivery_jobs(rider_id);
create index if not exists idx_market_prices_crop on public.market_prices(crop);
