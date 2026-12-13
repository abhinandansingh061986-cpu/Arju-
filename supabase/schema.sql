-- ============================================================================
-- LELO JI CAKE — Supabase PostgreSQL Schema, RLS Policies, RPCs & Initial Seed
-- Run this script once in your Supabase Dashboard -> SQL Editor.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. PROFILES (linked to Supabase Auth users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  mobile_number text not null default '',
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id and role = 'customer');

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id and role = 'customer');

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, mobile_number, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1)),
    lower(new.email),
    coalesce(trim(new.raw_user_meta_data->>'mobile_number'), ''),
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. ADDRESSES
create table if not exists public.addresses (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null default 'Home',
  full_name text not null,
  mobile_number text not null,
  address_line text not null,
  city text not null,
  state text not null,
  pin_code text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.addresses enable row level security;

drop policy if exists "Users manage own addresses" on public.addresses;
create policy "Users manage own addresses"
  on public.addresses for all
  using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

-- 3. WISHLISTS
create table if not exists public.wishlists (
  user_id uuid primary key references auth.users(id) on delete cascade,
  product_ids jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.wishlists enable row level security;

drop policy if exists "Users manage own wishlist" on public.wishlists;
create policy "Users manage own wishlist"
  on public.wishlists for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. CATEGORIES
create table if not exists public.categories (
  id text primary key,
  name text not null,
  slug text not null unique,
  description text not null default '',
  image_url text not null default '',
  display_order integer not null default 0,
  is_active boolean not null default true
);

alter table public.categories enable row level security;

drop policy if exists "Public can read active categories" on public.categories;
create policy "Public can read active categories"
  on public.categories for select
  using (is_active = true or public.is_admin());

drop policy if exists "Admins manage categories" on public.categories;
create policy "Admins manage categories"
  on public.categories for all
  using (public.is_admin())
  with check (public.is_admin());

-- 5. PRODUCTS
create table if not exists public.products (
  id text primary key,
  category_id text references public.categories(id) on delete set null,
  name text not null,
  slug text not null unique,
  short_description text not null default '',
  description text not null default '',
  base_price numeric not null,
  discount_price numeric,
  images jsonb not null default '[]'::jsonb,
  available_weights jsonb not null default '["0.5 KG","1 KG","1.5 KG","2 KG"]'::jsonb,
  available_flavors jsonb not null default '["Signature Classic"]'::jsonb,
  eggless_available boolean not null default true,
  with_egg_available boolean not null default true,
  is_best_seller boolean not null default false,
  is_new_arrival boolean not null default false,
  popularity_score integer not null default 80,
  rating_avg numeric not null default 0,
  review_count integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.products enable row level security;

drop policy if exists "Public can read active products" on public.products;
create policy "Public can read active products"
  on public.products for select
  using (is_active = true or public.is_admin());

drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products"
  on public.products for all
  using (public.is_admin())
  with check (public.is_admin());

-- 6. COUPONS
create table if not exists public.coupons (
  id text primary key,
  code text not null unique,
  description text not null default '',
  discount_type text not null check (discount_type in ('percentage', 'flat')),
  discount_value numeric not null,
  min_order_amount numeric not null default 0,
  max_discount numeric,
  expires_at timestamptz,
  is_active boolean not null default true
);

alter table public.coupons enable row level security;

drop policy if exists "Public can read active coupons" on public.coupons;
create policy "Public can read active coupons"
  on public.coupons for select
  using (is_active = true or public.is_admin());

drop policy if exists "Admins manage coupons" on public.coupons;
create policy "Admins manage coupons"
  on public.coupons for all
  using (public.is_admin())
  with check (public.is_admin());

-- 7. BANNERS
create table if not exists public.banners (
  id text primary key,
  title text not null,
  subtitle text not null default '',
  badge_text text not null default '',
  cta_text text not null default 'Shop Now',
  cta_link text not null default '/shop',
  image_url text not null default '',
  is_active boolean not null default true,
  display_order integer not null default 0
);

alter table public.banners enable row level security;

drop policy if exists "Public can read active banners" on public.banners;
create policy "Public can read active banners"
  on public.banners for select
  using (is_active = true or public.is_admin());

drop policy if exists "Admins manage banners" on public.banners;
create policy "Admins manage banners"
  on public.banners for all
  using (public.is_admin())
  with check (public.is_admin());

-- 8. STORE SETTINGS
create table if not exists public.store_settings (
  id text primary key default 'default',
  store_name text not null default 'LELO JI CAKE',
  tagline text not null default 'Har Celebration Mein Mithaas!',
  announcement_text text not null default '',
  whatsapp_number text not null default '',
  support_phone text not null default '',
  support_email text not null default '',
  store_address text not null default '',
  upi_id text not null default '',
  instagram_handle text not null default '',
  free_delivery_threshold numeric not null default 999,
  delivery_charge numeric not null default 79,
  payment_gateway_enabled boolean not null default false
);

alter table public.store_settings enable row level security;

drop policy if exists "Public can read store settings" on public.store_settings;
create policy "Public can read store settings"
  on public.store_settings for select
  using (true);

drop policy if exists "Admins update store settings" on public.store_settings;
create policy "Admins update store settings"
  on public.store_settings for all
  using (public.is_admin())
  with check (public.is_admin());

-- 9. ORDERS
create table if not exists public.orders (
  id text primary key,
  order_number text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  mobile_number text not null,
  email text not null,
  delivery_address text not null,
  city text not null,
  state text not null,
  pin_code text not null,
  delivery_date text not null,
  delivery_slot text not null,
  order_notes text not null default '',
  subtotal numeric not null,
  delivery_charge numeric not null,
  discount_amount numeric not null default 0,
  coupon_code text,
  total_amount numeric not null,
  payment_method text not null default 'COD',
  payment_status text not null default 'pending',
  order_status text not null default 'Order Placed',
  upi_reference text,
  razorpay_order_id text,
  razorpay_payment_id text,
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders enable row level security;

drop policy if exists "Users read own orders" on public.orders;
create policy "Users read own orders"
  on public.orders for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Admins manage orders" on public.orders;
create policy "Admins manage orders"
  on public.orders for all
  using (public.is_admin())
  with check (public.is_admin());

-- 10. REVIEWS
create table if not exists public.reviews (
  id text primary key,
  product_id text not null references public.products(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  customer_name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null,
  is_approved boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.reviews enable row level security;

drop policy if exists "Public reads approved reviews" on public.reviews;
create policy "Public reads approved reviews"
  on public.reviews for select
  using (is_approved = true or auth.uid() = user_id or public.is_admin());

drop policy if exists "Users submit own unapproved reviews" on public.reviews;
create policy "Users submit own unapproved reviews"
  on public.reviews for insert
  with check (auth.uid() = user_id and is_approved = false);

drop policy if exists "Admins manage reviews" on public.reviews;
create policy "Admins manage reviews"
  on public.reviews for all
  using (public.is_admin())
  with check (public.is_admin());

-- 11. CUSTOM CAKE REQUESTS
create table if not exists public.custom_cake_requests (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  mobile_number text not null,
  email text not null,
  cake_shape text not null,
  flavor text not null,
  weight text not null,
  frosting_color text not null,
  cake_message text not null default '',
  reference_image_url text,
  delivery_date text not null,
  special_instructions text not null default '',
  status text not null default 'New',
  created_at timestamptz not null default now()
);

alter table public.custom_cake_requests enable row level security;

drop policy if exists "Anyone can submit custom cake request" on public.custom_cake_requests;
create policy "Anyone can submit custom cake request"
  on public.custom_cake_requests for insert
  with check (status = 'New' and (user_id is null or user_id = auth.uid()));

drop policy if exists "Users read own custom cake requests" on public.custom_cake_requests;
create policy "Users read own custom cake requests"
  on public.custom_cake_requests for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Admins manage custom cake requests" on public.custom_cake_requests;
create policy "Admins manage custom cake requests"
  on public.custom_cake_requests for all
  using (public.is_admin())
  with check (public.is_admin());

-- 12. CONTACT INQUIRIES
create table if not exists public.contact_inquiries (
  id text primary key,
  name text not null,
  email text not null,
  phone text not null default '',
  subject text not null,
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.contact_inquiries enable row level security;

drop policy if exists "Anyone can submit contact inquiry" on public.contact_inquiries;
create policy "Anyone can submit contact inquiry"
  on public.contact_inquiries for insert
  with check (true);

drop policy if exists "Admins read contact inquiries" on public.contact_inquiries;
create policy "Admins read contact inquiries"
  on public.contact_inquiries for select
  using (public.is_admin());

-- 13. ADMIN CONFIG (strictly server/service_role only, zero public RLS policies)
create table if not exists public.admin_config (
  id text primary key default 'default',
  admin_passcode_hash text
);

alter table public.admin_config enable row level security;

-- 14. SECURE SERVER-PRICED ORDER CHECKOUT & ORDER TRACKING RPCS
create or replace function public.place_order(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_prod record;
  v_qty integer;
  v_weight text;
  v_mult numeric;
  v_unit_price numeric;
  v_line_total numeric;
  v_subtotal numeric := 0;
  v_items jsonb := '[]'::jsonb;
  v_coupon record;
  v_discount numeric := 0;
  v_applied_coupon text := null;
  v_settings record;
  v_delivery numeric := 79;
  v_total numeric := 0;
  v_order_id text;
  v_order_number text;
  v_payment_method text;
  v_payment_status text;
  v_now timestamptz := now();
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if jsonb_typeof(p_payload->'items') <> 'array' or jsonb_array_length(p_payload->'items') = 0 then
    raise exception 'Your cart is empty.';
  end if;

  for v_item in select * from jsonb_array_elements(p_payload->'items') loop
    select * into v_prod
    from public.products
    where id = (v_item->>'product_id') and is_active = true;

    if not found then
      raise exception 'One or more cakes in your cart are unavailable.';
    end if;

    v_qty := greatest(1, least(50, coalesce((v_item->>'quantity')::integer, 1)));
    v_weight := coalesce(nullif(trim(v_item->>'weight'), ''), '0.5 KG');
    v_mult := case v_weight
      when '0.5 KG' then 1
      when '1 KG' then 1.85
      when '1.5 KG' then 2.65
      when '2 KG' then 3.4
      else 1
    end;

    v_unit_price := round(coalesce(v_prod.discount_price, v_prod.base_price) * v_mult);
    v_line_total := v_unit_price * v_qty;
    v_subtotal := v_subtotal + v_line_total;

    v_items := v_items || jsonb_build_object(
      'id', 'oi-' || gen_random_uuid()::text,
      'product_id', v_prod.id,
      'product_name', v_prod.name,
      'product_image', coalesce(v_prod.images->>0, ''),
      'weight', v_weight,
      'flavor', coalesce(nullif(trim(v_item->>'flavor'), ''), coalesce(v_prod.available_flavors->>0, 'Classic')),
      'egg_preference', coalesce(nullif(trim(v_item->>'egg_preference'), ''), 'Eggless'),
      'cake_message', left(coalesce(v_item->>'cake_message', ''), 60),
      'delivery_date', coalesce(nullif(trim(v_item->>'delivery_date'), ''), p_payload->>'delivery_date'),
      'quantity', v_qty,
      'unit_price', v_unit_price,
      'line_total', v_line_total
    );
  end loop;

  if nullif(trim(coalesce(p_payload->>'coupon_code', '')), '') is not null then
    select * into v_coupon
    from public.coupons
    where upper(code) = upper(trim(p_payload->>'coupon_code'))
      and is_active = true
      and (expires_at is null or expires_at > v_now)
      and v_subtotal >= min_order_amount;

    if found then
      v_applied_coupon := v_coupon.code;
      if v_coupon.discount_type = 'percentage' then
        v_discount := round((v_subtotal * v_coupon.discount_value) / 100.0);
        if v_coupon.max_discount is not null then
          v_discount := least(v_discount, v_coupon.max_discount);
        end if;
      else
        v_discount := least(v_subtotal, v_coupon.discount_value);
      end if;
    end if;
  end if;

  select * into v_settings from public.store_settings where id = 'default';
  if found then
    if v_subtotal >= coalesce(v_settings.free_delivery_threshold, 999) then
      v_delivery := 0;
    else
      v_delivery := coalesce(v_settings.delivery_charge, 79);
    end if;
  end if;

  v_total := greatest(0, v_subtotal - v_discount + v_delivery);
  v_order_id := 'ord-' || gen_random_uuid()::text;
  v_order_number := 'LJC-' || extract(year from v_now)::integer::text || '-' || (100000 + floor(random() * 900000))::integer::text;
  v_payment_method := coalesce(nullif(trim(p_payload->>'payment_method'), ''), 'COD');
  v_payment_status := case when v_payment_method = 'UPI' then 'awaiting_verification' else 'pending' end;

  insert into public.orders (
    id, order_number, user_id, customer_name, mobile_number, email,
    delivery_address, city, state, pin_code, delivery_date, delivery_slot,
    order_notes, subtotal, delivery_charge, discount_amount, coupon_code,
    total_amount, payment_method, payment_status, order_status,
    upi_reference, razorpay_order_id, razorpay_payment_id, items, created_at, updated_at
  ) values (
    v_order_id,
    v_order_number,
    coalesce(v_uid, nullif(trim(coalesce(p_payload->>'user_id', '')), '')::uuid),
    trim(p_payload->>'customer_name'),
    trim(p_payload->>'mobile_number'),
    trim(p_payload->>'email'),
    trim(p_payload->>'delivery_address'),
    trim(p_payload->>'city'),
    trim(p_payload->>'state'),
    trim(p_payload->>'pin_code'),
    p_payload->>'delivery_date',
    p_payload->>'delivery_slot',
    trim(coalesce(p_payload->>'order_notes', '')),
    v_subtotal,
    v_delivery,
    v_discount,
    v_applied_coupon,
    v_total,
    v_payment_method,
    v_payment_status,
    'Order Placed',
    nullif(trim(coalesce(p_payload->>'upi_reference', '')), ''),
    nullif(trim(coalesce(p_payload->>'razorpay_order_id', '')), ''),
    null,
    v_items,
    v_now,
    v_now
  );

  select to_jsonb(o.*) into v_result from public.orders o where o.id = v_order_id;
  return v_result;
end;
$$;

create or replace function public.track_order(p_order_number text, p_mobile_last10 text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order record;
begin
  select * into v_order
  from public.orders
  where upper(order_number) = upper(trim(p_order_number))
    and right(regexp_replace(mobile_number, '\D', '', 'g'), 10) = right(regexp_replace(p_mobile_last10, '\D', '', 'g'), 10)
  limit 1;

  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'order_number', v_order.order_number,
    'customer_name', v_order.customer_name,
    'delivery_date', v_order.delivery_date,
    'delivery_slot', v_order.delivery_slot,
    'city', v_order.city,
    'state', v_order.state,
    'total_amount', v_order.total_amount,
    'payment_method', v_order.payment_method,
    'payment_status', v_order.payment_status,
    'order_status', v_order.order_status,
    'items', v_order.items,
    'created_at', v_order.created_at,
    'updated_at', v_order.updated_at
  );
end;
$$;

-- ============================================================================
-- INITIAL STOREFRONT SEED DATA (Categories, Signature Cakes, Coupons, Banners, Settings)
-- ============================================================================

insert into public.categories (id, name, slug, description, image_url, display_order, is_active) values
  ('cat-birthday', 'Birthday Cakes', 'birthday-cakes', 'Joyful layered and celebration birthday cakes finished with custom wishes.', '/src/assets/images/cake_birthday_pastel_1796890469638.jpg', 1, true),
  ('cat-chocolate', 'Chocolate Cakes', 'chocolate-cakes', 'Rich Belgian couverture ganache, fudge, and dark truffle indulgence.', '/src/assets/images/hero_chocolate_truffle_1796890470672.jpg', 2, true),
  ('cat-black-forest', 'Black Forest', 'black-forest', 'Classic chocolate sponge layered with whipped dairy cream and cherries.', '/src/assets/images/cake_black_forest_1796890471547.jpg', 3, true),
  ('cat-red-velvet', 'Red Velvet', 'red-velvet', 'Crimson cocoa sponge finished with silky cream cheese frosting.', '/src/assets/images/cake_red_velvet_1796890471547.jpg', 4, true),
  ('cat-pineapple', 'Pineapple Cakes', 'pineapple-cakes', 'Light Madagascar vanilla sponge infused with caramelized pineapple.', '/src/assets/images/cake_cupcakes_pineapple_1796890473698.jpg', 5, true),
  ('cat-wedding', 'Wedding Cakes', 'wedding-cakes', 'Bespoke multi-tier floral and pearl centerpieces for receptions.', '/src/assets/images/cake_wedding_floral_1796890471094.jpg', 6, true),
  ('cat-photo', 'Photo Cakes', 'photo-cakes', 'Edible high-definition photo prints on luscious whipped cream cakes.', '/src/assets/images/cake_birthday_pastel_1796890469638.jpg', 7, true),
  ('cat-designer', 'Designer Cakes', 'designer-cakes', 'Handcrafted fondant and buttercream couture celebration pieces.', '/src/assets/images/cake_wedding_floral_1796890471094.jpg', 8, true),
  ('cat-cupcakes', 'Cupcakes', 'cupcakes', 'Artisan swirled cupcake gift boxes baked fresh every morning.', '/src/assets/images/cake_cupcakes_pineapple_1796890473698.jpg', 9, true),
  ('cat-anniversary', 'Anniversary Cakes', 'anniversary-cakes', 'Romantic rose, pearl, and gold-leaf milestone cakes.', '/src/assets/images/cake_red_velvet_1796890471547.jpg', 10, true)
on conflict (id) do nothing;

insert into public.products (
  id, category_id, name, slug, short_description, description,
  base_price, discount_price, images, available_weights, available_flavors,
  eggless_available, with_egg_available, is_best_seller, is_new_arrival, popularity_score
) values
  (
    'prod-belgian-truffle', 'cat-chocolate',
    'Royal Belgian Chocolate Truffle', 'royal-belgian-chocolate-truffle',
    'Silky 54% dark Belgian chocolate ganache over moist cocoa sponge.',
    'Crafted with imported Belgian dark couverture chocolate and Dutch-processed cocoa, our signature truffle cake melts effortlessly on the palate. Finished with glossy ganache drip and edible 24k gold leaf.',
    799, 649,
    '["/src/assets/images/hero_chocolate_truffle_1796890470672.jpg","/src/assets/images/cake_black_forest_1796890471547.jpg"]'::jsonb,
    '["0.5 KG","1 KG","1.5 KG","2 KG"]'::jsonb,
    '["Belgian Dark Truffle","Milk Chocolate","Hazelnut Chocolate"]'::jsonb,
    true, true, true, false, 98
  ),
  (
    'prod-red-velvet-rose', 'cat-red-velvet',
    'Velvet Rose Cream Cheese Cake', 'velvet-rose-cream-cheese-cake',
    'Crimson cocoa sponge layered with whipped Madagascar vanilla cream cheese.',
    'Our velvety Red Velvet cake balances subtle cocoa notes with tangy, cloud-light cream cheese rosettes and dried culinary rose buds. A timeless favorite for anniversaries and intimate celebrations.',
    899, 749,
    '["/src/assets/images/cake_red_velvet_1796890471547.jpg","/src/assets/images/cake_wedding_floral_1796890471094.jpg"]'::jsonb,
    '["0.5 KG","1 KG","1.5 KG","2 KG"]'::jsonb,
    '["Classic Red Velvet","Strawberry Velvet"]'::jsonb,
    true, true, true, false, 94
  ),
  (
    'prod-pastel-birthday', 'cat-birthday',
    'Blush Berry Celebration Birthday Cake', 'blush-berry-celebration-birthday-cake',
    'Pastel blush buttercream sponge topped with fresh strawberries and gold pearls.',
    'Baked to turn every birthday wish into a cherished memory. Features triple-layered Madagascar vanilla sponge, strawberry compote filling, and hand-piped pastel blush buttercream.',
    849, 699,
    '["/src/assets/images/cake_birthday_pastel_1796890469638.jpg","/src/assets/images/cake_cupcakes_pineapple_1796890473698.jpg"]'::jsonb,
    '["0.5 KG","1 KG","1.5 KG","2 KG"]'::jsonb,
    '["Vanilla Strawberry","Butterscotch Crunch","Raspberry Cream"]'::jsonb,
    true, true, true, true, 92
  ),
  (
    'prod-midnight-black-forest', 'cat-black-forest',
    'Classic Midnight Black Forest', 'classic-midnight-black-forest',
    'Airy chocolate sponge layered with whipped cream, cherries, and chocolate curls.',
    'An iconic patisserie classic elevated with fresh whipped dairy cream, juicy sweet dark cherries, and generous hand-shaved dark chocolate ribbons around the crown.',
    699, 579,
    '["/src/assets/images/cake_black_forest_1796890471547.jpg","/src/assets/images/hero_chocolate_truffle_1796890470672.jpg"]'::jsonb,
    '["0.5 KG","1 KG","1.5 KG","2 KG"]'::jsonb,
    '["Classic Black Forest","Extra Cherry Truffle"]'::jsonb,
    true, true, true, false, 89
  ),
  (
    'prod-ivory-wedding', 'cat-wedding',
    'Ivory Pearl Two-Tier Wedding Cake', 'ivory-pearl-two-tier-wedding-cake',
    'Bespoke floral elegance crafted for engagements and grand receptions.',
    'Hand-sculpted ivory buttercream finish adorned with delicate sugar pearls and blush sugar roses. Available in custom flavor tiers to suit unforgettable wedding receptions.',
    2499, 2199,
    '["/src/assets/images/cake_wedding_floral_1796890471094.jpg","/src/assets/images/cake_red_velvet_1796890471547.jpg"]'::jsonb,
    '["1 KG","1.5 KG","2 KG"]'::jsonb,
    '["Belgian Chocolate","Vanilla Raspberry","Red Velvet"]'::jsonb,
    true, true, false, true, 86
  ),
  (
    'prod-cupcake-box', 'cat-cupcakes',
    'Assorted Luxury Cupcake Box', 'assorted-luxury-cupcake-box',
    'Artisan gourmet cupcakes in Belgian Chocolate, Red Velvet, and Pineapple Vanilla.',
    'Hand-piped every morning with Belgian chocolate swirls, berry cream cheese frosting, and caramelized tropical pineapple cream. Presented in an ivory ribbon patisserie box.',
    599, 499,
    '["/src/assets/images/cake_cupcakes_pineapple_1796890473698.jpg","/src/assets/images/cake_birthday_pastel_1796890469638.jpg"]'::jsonb,
    '["0.5 KG","1 KG"]'::jsonb,
    '["Assorted Trio","All Chocolate","All Red Velvet"]'::jsonb,
    true, true, true, false, 88
  ),
  (
    'prod-tropical-pineapple', 'cat-pineapple',
    'Tropical Sunshine Pineapple Cake', 'tropical-sunshine-pineapple-cake',
    'Refreshing caramelized pineapple chunks folded into light whipped cream.',
    'Delicate vanilla sponge infused with golden pineapple nectar and layered with fresh dairy cream and toasted almond slivers. Light, bright, and loved across all generations.',
    649, 549,
    '["/src/assets/images/cake_cupcakes_pineapple_1796890473698.jpg","/src/assets/images/cake_birthday_pastel_1796890469638.jpg"]'::jsonb,
    '["0.5 KG","1 KG","1.5 KG","2 KG"]'::jsonb,
    '["Classic Pineapple","Pineapple Almond"]'::jsonb,
    true, true, false, true, 83
  ),
  (
    'prod-designer-couture', 'cat-designer',
    'Blush Rose Couture Designer Cake', 'blush-rose-couture-designer-cake',
    'Hand-piped pastel buttercream couture cake with botanical sugar florals.',
    'A true centerpiece crafted by our senior patissiers with multi-layered sponge, subtle citrus-berry reduction, and sculptural blush sugar roses.',
    1299, 1099,
    '["/src/assets/images/cake_wedding_floral_1796890471094.jpg","/src/assets/images/cake_birthday_pastel_1796890469638.jpg"]'::jsonb,
    '["0.5 KG","1 KG","1.5 KG","2 KG"]'::jsonb,
    '["Hazelnut Praline","Red Velvet","Belgian Truffle"]'::jsonb,
    true, true, true, true, 90
  ),
  (
    'prod-anniversary-rose', 'cat-anniversary',
    'Sweetheart Anniversary Velvet Cake', 'sweetheart-anniversary-velvet-cake',
    'Romantic rose-adorned layer cake crafted for milestones and anniversaries.',
    'Celebrate another joyful year together with velvety crimson sponge, cream cheese rosettes, and complimentary gold calligraphy message on top.',
    949, 799,
    '["/src/assets/images/cake_red_velvet_1796890471547.jpg","/src/assets/images/cake_birthday_pastel_1796890469638.jpg"]'::jsonb,
    '["0.5 KG","1 KG","1.5 KG","2 KG"]'::jsonb,
    '["Red Velvet","Belgian Chocolate","Strawberry Cream"]'::jsonb,
    true, true, false, false, 85
  ),
  (
    'prod-photo-memory', 'cat-photo',
    'Signature Edible Photo Memory Cake', 'signature-edible-photo-memory-cake',
    'High-resolution edible print cake customized with your favorite celebration photo.',
    'Turn a cherished photograph into an unforgettable edible centerpiece. Printed with food-grade European edible inks on smooth whipped cream and moist sponge.',
    999, 849,
    '["/src/assets/images/cake_birthday_pastel_1796890469638.jpg","/src/assets/images/hero_chocolate_truffle_1796890470672.jpg"]'::jsonb,
    '["0.5 KG","1 KG","1.5 KG","2 KG"]'::jsonb,
    '["Pineapple","Chocolate Truffle","Vanilla Strawberry"]'::jsonb,
    true, true, false, true, 82
  )
on conflict (id) do nothing;

insert into public.coupons (id, code, description, discount_type, discount_value, min_order_amount, max_discount, is_active) values
  ('coup-mithaas10', 'MITHAAS10', '10% off on celebration orders above ₹799 (up to ₹300)', 'percentage', 10, 799, 300, true),
  ('coup-sweet150', 'SWEET150', 'Flat ₹150 off on orders above ₹1,499', 'flat', 150, 1499, null, true)
on conflict (id) do nothing;

insert into public.banners (id, title, subtitle, badge_text, cta_text, cta_link, image_url, is_active, display_order) values
  ('ban-festival', 'Festival Sweetness Offer', 'Enjoy 10% off freshly baked truffle & designer cakes with code MITHAAS10.', 'Seasonal Offer', 'Shop Cakes', '/shop', '/src/assets/images/hero_chocolate_truffle_1796890470672.jpg', true, 1),
  ('ban-custom', 'Bespoke Wedding & Theme Cakes', 'Choose your shape, flavour, frosting colour, and upload inspiration photos.', 'Custom Studio', 'Design Your Cake', '/custom-cake', '/src/assets/images/cake_wedding_floral_1796890471094.jpg', true, 2)
on conflict (id) do nothing;

insert into public.store_settings (id, store_name, tagline, announcement_text, free_delivery_threshold, delivery_charge, payment_gateway_enabled) values
  ('default', 'LELO JI CAKE', 'Har Celebration Mein Mithaas!', 'Free delivery on orders above ₹999 · Freshly baked daily · Code MITHAAS10 for 10% off', 999, 79, false)
on conflict (id) do nothing;

insert into public.admin_config (id, admin_passcode_hash) values ('default', null)
on conflict (id) do nothing;

-- 15. TABLE & RPC GRANTS FOR ANON / AUTHENTICATED ROLES (ENFORCED BY RLS)
grant usage on schema public to anon, authenticated;
grant select on public.categories, public.products, public.coupons, public.banners, public.store_settings to anon, authenticated;
grant select on public.reviews to anon, authenticated;
grant insert on public.reviews to authenticated;
grant insert on public.custom_cake_requests to anon, authenticated;
grant select on public.custom_cake_requests to authenticated;
grant insert on public.contact_inquiries to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.addresses, public.wishlists to authenticated;
grant select on public.orders to authenticated;
grant execute on function public.place_order(jsonb) to anon, authenticated;
grant execute on function public.track_order(text, text) to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

