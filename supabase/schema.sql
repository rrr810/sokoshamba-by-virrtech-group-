-- ============================================================================
-- SOKOSHAMBA COMPLETE PRODUCTION DATABASE SCHEMA
-- Kenyan AgriTech Marketplace with Accurate Financial Breakdown & Payouts
-- ============================================================================

create extension if not exists "uuid-ossp";

-- 1. PROFILES (Users: Farmers, Buyers, Suppliers, Riders, Admins)
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null,
  email text not null,
  phone text,
  account_type text not null check (account_type in ('farmer', 'buyer', 'supplier', 'rider', 'service', 'admin')),
  county text default 'Uasin Gishu',
  location text default '',
  bio text default '',
  avatar_url text default '',
  verified boolean default false,
  rating numeric(3,2) default 5.00,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.profiles enable row level security;
drop policy if exists "Public profiles are viewable by everyone" on public.profiles;
create policy "Public profiles are viewable by everyone" on public.profiles for select using (true);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile" on public.profiles for insert with check (true);

-- 2. PRODUCTS (Produce, Livestock, Inputs, Equipment)
create table if not exists public.products (
  id uuid default uuid_generate_v4() primary key,
  seller_id uuid references public.profiles(id) on delete cascade not null,
  category_id text not null,
  name text not null,
  description text,
  price numeric(12,2) not null check (price > 0),
  unit text not null,
  quantity numeric(12,2) not null default 0,
  min_order numeric(12,2) default 1,
  county text not null,
  sub_county text,
  location text,
  delivery_option text default 'Pickup & Delivery',
  contact_preference text default 'WhatsApp & Call',
  emoji text default '🌾',
  status text default 'published' check (status in ('published', 'draft', 'archived', 'out_of_stock')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.products enable row level security;
drop policy if exists "Products viewable by everyone" on public.products;
create policy "Products viewable by everyone" on public.products for select using (true);

drop policy if exists "Sellers can manage products" on public.products;
create policy "Sellers can manage products" on public.products for all using (true);

create table if not exists public.product_images (
  id uuid default uuid_generate_v4() primary key,
  product_id uuid references public.products(id) on delete cascade not null,
  url text not null,
  position integer default 0
);
alter table public.product_images enable row level security;
drop policy if exists "Product images viewable by everyone" on public.product_images;
create policy "Product images viewable by everyone" on public.product_images for select using (true);
drop policy if exists "Product images manageable" on public.product_images;
create policy "Product images manageable" on public.product_images for all using (true);

-- 3. ORDERS (With Exact Stored Financial Breakdown & Payout Tracking)
create table if not exists public.orders (
  id uuid default uuid_generate_v4() primary key,
  reference text unique not null,
  buyer_id uuid references public.profiles(id) on delete set null,
  seller_id uuid references public.profiles(id) on delete set null,
  
  -- Exact Financial Breakdown:
  subtotal numeric(12,2) not null default 0.00,
  buyer_service_fee numeric(12,2) not null default 30.00,
  delivery_fee numeric(12,2) not null default 0.00,
  total numeric(12,2) not null default 0.00,
  
  -- Farmer Commission & Exact Net Payout (Stored at order creation time):
  farmer_commission_rate numeric(5,4) not null default 0.0500,
  farmer_commission numeric(12,2) not null default 0.00,
  farmer_net_payout numeric(12,2) not null default 0.00,
  
  -- Payment & Payout Statuses:
  payment_method text default 'M-Pesa (Till 6978116)',
  payment_status text default 'Paid' check (payment_status in ('Pending', 'Paid', 'Failed', 'Cancelled', 'Refunded')),
  status text default 'Payment Received' check (status in ('Pending', 'Payment Received', 'Confirmed', 'Being Prepared', 'Ready', 'Rider Assigned', 'Out for Delivery', 'Delivered', 'Confirmed by Buyer', 'Cancelled', 'Disputed')),
  
  -- Admin Farmer Payout Tracking:
  payout_status text default 'pending' check (payout_status in ('pending', 'paid', 'cancelled')),
  payout_at timestamp with time zone,
  payout_by text,
  payout_notes text,
  mpesa_receipt text,
  
  address jsonb not null default '{}'::jsonb,
  timeline jsonb not null default '[]'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.orders enable row level security;
drop policy if exists "Orders viewable by everyone" on public.orders;
create policy "Orders viewable by everyone" on public.orders for select using (true);

drop policy if exists "Orders manageable by participants" on public.orders;
create policy "Orders manageable by participants" on public.orders for all using (true);

create table if not exists public.order_items (
  id uuid default uuid_generate_v4() primary key,
  order_id uuid references public.orders(id) on delete cascade not null,
  product_id uuid references public.products(id) on delete set null,
  name_snapshot text not null,
  price_snapshot numeric(12,2) not null,
  qty numeric(12,2) not null,
  unit text not null,
  image_url text
);
alter table public.order_items enable row level security;
drop policy if exists "Order items viewable" on public.order_items;
create policy "Order items viewable" on public.order_items for select using (true);
drop policy if exists "Order items manageable" on public.order_items;
create policy "Order items manageable" on public.order_items for all using (true);

-- 4. DELIVERY JOBS (Logistics & Routing)
create table if not exists public.delivery_jobs (
  id uuid default uuid_generate_v4() primary key,
  order_id text not null,
  rider_id uuid references public.profiles(id) on delete set null,
  status text default 'available' check (status in ('available', 'accepted', 'picked_up', 'out_for_delivery', 'delivered', 'confirmed', 'disputed')),
  vehicle_type text default 'Boda-boda',
  distance_km numeric(8,2) default 15,
  weight_kg numeric(8,2) default 30,
  fee_total numeric(12,2) default 0,
  rider_earns numeric(12,2) default 0,
  platform_earns numeric(12,2) default 0,
  pickup_county text not null,
  pickup_location text,
  dropoff_county text not null,
  dropoff_location text,
  pickup_at timestamp with time zone,
  delivered_at timestamp with time zone,
  confirmed_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.delivery_jobs enable row level security;
drop policy if exists "Delivery jobs viewable by all" on public.delivery_jobs;
create policy "Delivery jobs viewable by all" on public.delivery_jobs for select using (true);
drop policy if exists "Delivery jobs manageable" on public.delivery_jobs;
create policy "Delivery jobs manageable" on public.delivery_jobs for all using (true);

-- 5. SERVICES & BOOKINGS
create table if not exists public.services (
  id uuid default uuid_generate_v4() primary key,
  provider_id uuid references public.profiles(id) on delete cascade not null,
  category text not null,
  name text not null,
  description text,
  price numeric(12,2) not null,
  unit text not null,
  county text not null,
  location text,
  emoji text default '🚜',
  rating numeric(3,2) default 5.00,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);
alter table public.services enable row level security;
drop policy if exists "Services viewable" on public.services;
create policy "Services viewable" on public.services for select using (true);
drop policy if exists "Services manageable" on public.services for all using (true);

-- 6. ADVISORY ARTICLES & MARKET PRICES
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
  published_at timestamp with time zone default timezone('utc'::text, now()) not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);
alter table public.advisory_articles enable row level security;
drop policy if exists "Articles viewable" on public.advisory_articles;
create policy "Articles viewable" on public.advisory_articles for select using (true);

create table if not exists public.market_prices (
  id uuid default uuid_generate_v4() primary key,
  crop text not null,
  market text not null,
  county text not null,
  price numeric(12,2) not null,
  unit text not null,
  trend numeric(5,2) default 0.0,
  recorded_on date default current_date not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);
alter table public.market_prices enable row level security;
drop policy if exists "Prices viewable" on public.market_prices;
create policy "Prices viewable" on public.market_prices for select using (true);

-- 7. REVIEWS & NOTIFICATIONS
create table if not exists public.reviews (
  id uuid default uuid_generate_v4() primary key,
  order_id uuid references public.orders(id) on delete cascade,
  subject_id uuid references public.profiles(id) on delete cascade not null,
  reviewer_id uuid references public.profiles(id) on delete cascade not null,
  rating integer check (rating between 1 and 5),
  comment text,
  review_type text default 'seller',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);
alter table public.reviews enable row level security;
drop policy if exists "Reviews viewable" on public.reviews;
create policy "Reviews viewable" on public.reviews for select using (true);
drop policy if exists "Reviews insertable" on public.reviews;
create policy "Reviews insertable" on public.reviews for insert with check (true);

create table if not exists public.notifications (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  type text default 'system',
  title text not null,
  body text not null,
  read boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);
alter table public.notifications enable row level security;
drop policy if exists "Notifications viewable" on public.notifications;
create policy "Notifications viewable" on public.notifications for all using (true);

-- 8. STORAGE BUCKETS
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict (id) do nothing;

drop policy if exists "Public Access for Product Images" on storage.objects;
create policy "Public Access for Product Images" on storage.objects for select using (bucket_id = 'product-images');
drop policy if exists "Uploads for Product Images" on storage.objects;
create policy "Uploads for Product Images" on storage.objects for insert with check (bucket_id = 'product-images');

drop policy if exists "Public Access for Avatars" on storage.objects;
create policy "Public Access for Avatars" on storage.objects for select using (bucket_id = 'avatars');
drop policy if exists "Uploads for Avatars" on storage.objects;
create policy "Uploads for Avatars" on storage.objects for insert with check (bucket_id = 'avatars');
