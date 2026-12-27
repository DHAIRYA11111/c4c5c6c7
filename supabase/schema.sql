-- Shiv Prem Agencies - production database, authentication and admin access
-- Run once in the Supabase SQL Editor for the Shiv Prem project.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null, full_name text, phone text,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(), sku text unique not null, name text not null,
  description text, category text not null default 'candle',
  collection text not null default 'standard' check (collection in ('standard','premium','signature')),
  price_per_kg numeric(12,2) not null check (price_per_kg >= 0), image_url text,
  active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
-- Fragrance detail fields. Safe to re-run: adds these columns if this project's
-- products table already existed before they were introduced.
alter table public.products add column if not exists notes jsonb not null default '{"top":[],"heart":[],"base":[]}'::jsonb;
alter table public.products add column if not exists usage_percent numeric(5,2);
create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
  recipient_name text not null, phone text not null, address_line_1 text not null, city text not null, pin_code text not null,
  notes text, is_default boolean not null default false, created_at timestamptz not null default now()
);
create table if not exists public.carts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items)='array'),
  updated_at timestamptz not null default now()
);
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(), order_number text unique not null default ('SPA-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
  user_id uuid references public.profiles(id) on delete set null, customer_name text not null, customer_email text, customer_phone text not null,
  shipping_address jsonb not null, subtotal numeric(12,2) not null check (subtotal >= 0), shipping_amount numeric(12,2) not null default 0,
  total_amount numeric(12,2) not null check (total_amount >= 0), currency text not null default 'INR',
  status text not null default 'pending_payment' check (status in ('pending_payment','paid','processing','dispatched','delivered','cancelled')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','paid','failed','refunded')),
  razorpay_order_id text unique, razorpay_payment_id text unique,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
-- GST breakdown. Safe to re-run: adds this column if this project's orders
-- table already existed before GST was introduced. GST is charged at 18% of
-- the cart subtotal and is included in total_amount by create_order() below.
alter table public.orders add column if not exists gst_amount numeric(12,2) not null default 0;
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null, product_name text not null, category text not null default 'candle',
  unit_price numeric(12,2) not null check (unit_price >= 0), quantity_litres numeric(10,2) not null check (quantity_litres > 0), line_total numeric(12,2) not null check (line_total >= 0)
);
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(), product_id uuid references public.products(id) on delete set null,
  user_id uuid references public.profiles(id) on delete set null, name text not null, email text not null, phone text,
  application text, message text not null, status text not null default 'new' check (status in ('new','contacted','quoted','closed')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id,email,full_name) values (new.id,coalesce(new.email,'guest-'||new.id::text||'@guest.invalid'),coalesce(new.raw_user_meta_data ->> 'full_name',''))
  on conflict (id) do update set email=excluded.email,full_name=coalesce(nullif(excluded.full_name,''),profiles.full_name);
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles for each row execute procedure public.set_updated_at();
drop trigger if exists products_updated_at on public.products;
create trigger products_updated_at before update on public.products for each row execute procedure public.set_updated_at();
drop trigger if exists orders_updated_at on public.orders;
create trigger orders_updated_at before update on public.orders for each row execute procedure public.set_updated_at();
drop trigger if exists enquiries_updated_at on public.enquiries;
create trigger enquiries_updated_at before update on public.enquiries for each row execute procedure public.set_updated_at();
drop trigger if exists carts_updated_at on public.carts;
create trigger carts_updated_at before update on public.carts for each row execute procedure public.set_updated_at();

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id=auth.uid() and role='admin');
$$;
-- Customers may edit their details, but cannot promote their own account.
-- Trusted SQL Editor/service-role administration is still permitted.
create or replace function public.protect_profile_role() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and coalesce(auth.role(),'') in ('anon','authenticated') and not public.is_admin() then
    raise exception 'Only an administrator can change account roles';
  end if;
  return new;
end; $$;
drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role before update on public.profiles for each row execute procedure public.protect_profile_role();
-- Safe checkout: totals are calculated from current server-side product pricing.
create or replace function public.create_order(order_data jsonb,item_data jsonb) returns public.orders language plpgsql security definer set search_path = public as $$
declare new_order public.orders; item jsonb; db_product public.products; subtotal numeric(12,2):=0; gst numeric(12,2); qty numeric(10,2);
begin
  if auth.uid() is null then raise exception 'Please sign in before placing your order'; end if;
  if jsonb_typeof(order_data) is distinct from 'object' or jsonb_typeof(item_data) is distinct from 'array' then raise exception 'Invalid order details'; end if;
  if jsonb_array_length(item_data)=0 or jsonb_array_length(item_data)>100 then raise exception 'Your bag must contain between 1 and 100 items'; end if;
  if length(trim(coalesce(order_data ->> 'name','')))<2 then raise exception 'Please enter your full name'; end if;
  if coalesce(order_data ->> 'phone','') !~ '^[0-9+() -]{7,20}$' then raise exception 'Please enter a valid phone number'; end if;
  if length(trim(coalesce(order_data -> 'address' ->> 'address','')))<5 or length(trim(coalesce(order_data -> 'address' ->> 'city','')))<2 or coalesce(order_data -> 'address' ->> 'pin','') !~ '^[0-9]{6}$' then raise exception 'Please enter your complete delivery address and six digit PIN code'; end if;
  for item in select * from jsonb_array_elements(item_data) loop
    select * into db_product from public.products where id=(item ->> 'id')::uuid and active=true for share;
    if not found then raise exception 'One or more products are unavailable'; end if;
    -- quantity_litres is a legacy column name: the storefront and catalogue
    -- sell by weight (kg). Keep the wire field for existing customer bags.
    if (item ->> 'litres') is null or (item ->> 'litres') !~ '^[0-9]+([.][0-9]{1,2})?$' then raise exception 'Please enter a valid quantity with up to two decimal places'; end if;
    qty:=(item ->> 'litres')::numeric;
    if qty<0.1 or qty>10000 then raise exception 'Quantity must be between 0.1 kg and 10,000 kg'; end if;
    subtotal:=subtotal+round(db_product.price_per_kg*qty,2);
  end loop;
  -- GST is charged at 18% of the cart subtotal, calculated here server-side
  -- so the amount actually billed can never be edited from the browser.
  gst:=round(subtotal*0.18,2);
  insert into public.orders(user_id,customer_name,customer_email,customer_phone,shipping_address,subtotal,gst_amount,total_amount)
  values(auth.uid(),order_data ->> 'name',order_data ->> 'email',order_data ->> 'phone',order_data -> 'address',subtotal,gst,subtotal+gst) returning * into new_order;
  for item in select * from jsonb_array_elements(item_data) loop
    select * into db_product from public.products where id=(item ->> 'id')::uuid; qty:=(item ->> 'litres')::numeric;
    insert into public.order_items(order_id,product_id,product_name,category,unit_price,quantity_litres,line_total)
    values(new_order.id,db_product.id,db_product.name,db_product.category,db_product.price_per_kg,qty,round(db_product.price_per_kg*qty,2));
  end loop;
  return new_order;
end; $$;

alter table public.profiles enable row level security; alter table public.products enable row level security; alter table public.addresses enable row level security;
alter table public.orders enable row level security; alter table public.order_items enable row level security; alter table public.enquiries enable row level security;
alter table public.carts enable row level security;
-- Allow this setup script to be safely re-run.
drop policy if exists "profiles own record" on public.profiles;
drop policy if exists "profiles own or admin" on public.profiles;
drop policy if exists "profiles update own or admin" on public.profiles;
drop policy if exists "addresses own record" on public.addresses;
drop policy if exists "addresses own or admin" on public.addresses;
drop policy if exists "orders own record" on public.orders;
drop policy if exists "orders own or admin" on public.orders;
drop policy if exists "orders admin update" on public.orders;
drop policy if exists "order items for own orders" on public.order_items;
drop policy if exists "items own order or admin" on public.order_items;
drop policy if exists "products public catalog" on public.products;
drop policy if exists "products admin manage" on public.products;
drop policy if exists "enquiries public create" on public.enquiries;
drop policy if exists "enquiries own or admin view" on public.enquiries;
drop policy if exists "enquiries admin update" on public.enquiries;
drop policy if exists "carts own or admin" on public.carts;
create policy "profiles own or admin" on public.profiles for select using(auth.uid()=id or public.is_admin());
create policy "profiles update own or admin" on public.profiles for update using(auth.uid()=id or public.is_admin()) with check(auth.uid()=id or public.is_admin());
create policy "products public catalog" on public.products for select using(active=true or public.is_admin());
create policy "products admin manage" on public.products for all using(public.is_admin()) with check(public.is_admin());
create policy "addresses own or admin" on public.addresses for all using(auth.uid()=user_id or public.is_admin()) with check(auth.uid()=user_id or public.is_admin());
create policy "orders own or admin" on public.orders for select using(auth.uid()=user_id or public.is_admin());
create policy "orders admin update" on public.orders for update using(public.is_admin()) with check(public.is_admin());
create policy "items own order or admin" on public.order_items for select using(public.is_admin() or exists(select 1 from public.orders where orders.id=order_items.order_id and orders.user_id=auth.uid()));
create policy "enquiries public create" on public.enquiries for insert with check(user_id is null or auth.uid()=user_id);
create policy "enquiries own or admin view" on public.enquiries for select using(auth.uid()=user_id or public.is_admin());
create policy "enquiries admin update" on public.enquiries for update using(public.is_admin()) with check(public.is_admin());
create policy "carts own or admin" on public.carts for all using(auth.uid()=user_id or public.is_admin()) with check(auth.uid()=user_id or public.is_admin());
revoke all on function public.create_order(jsonb,jsonb) from public,anon;
grant execute on function public.create_order(jsonb,jsonb) to authenticated;

-- Site settings table for hero background, category images, slideshow, and featured products
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;
drop policy if exists "site_settings public read" on public.site_settings;
drop policy if exists "site_settings auth write" on public.site_settings;
drop policy if exists "site_settings admin write" on public.site_settings;
create policy "site_settings public read" on public.site_settings for select using (true);
create policy "site_settings admin write" on public.site_settings for all using (public.is_admin()) with check (public.is_admin());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('product-images','product-images',true,52428800,array['image/png','image/jpeg','image/webp','image/avif','video/mp4','video/webm','video/quicktime'])
on conflict(id) do update set public=true,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "product images public view" on storage.objects;
drop policy if exists "product images admin upload" on storage.objects;
drop policy if exists "product images auth upload" on storage.objects;
drop policy if exists "product images admin update" on storage.objects;
drop policy if exists "product images admin delete" on storage.objects;

create policy "product images public view" on storage.objects for select using(bucket_id='product-images');
create policy "product images admin upload" on storage.objects for insert with check(bucket_id='product-images' and public.is_admin());
create policy "product images admin update" on storage.objects for update using(bucket_id='product-images' and public.is_admin()) with check(bucket_id='product-images' and public.is_admin());
create policy "product images admin delete" on storage.objects for delete using(bucket_id='product-images' and public.is_admin());

-- After creating your first account, run once (with your actual email):
-- update public.profiles set role='admin' where email='you@yourcompany.com';


-- Sample discovery box migration
-- Shiv Prem Agencies: seven-fragrance discovery box, ₹999 INCLUDING GST.
-- Run after schema.sql for an existing project, or run the updated full schema.
-- Safe to re-run. Preserves existing products, customer data and orders.

alter table public.orders add column if not exists sample_request_id uuid;
create unique index if not exists orders_sample_request_unique
  on public.orders(user_id,sample_request_id) where sample_request_id is not null;
alter table public.order_items add column if not exists quantity_unit text not null default 'kg';
alter table public.order_items add column if not exists sample_selections jsonb not null default '[]'::jsonb;

do $$ begin
  if not exists(select 1 from pg_constraint where conname='order_items_quantity_unit_check' and conrelid='public.order_items'::regclass) then
    alter table public.order_items add constraint order_items_quantity_unit_check check(quantity_unit in ('kg','box','ml'));
  end if;
  if not exists(select 1 from pg_constraint where conname='order_items_sample_selections_check' and conrelid='public.order_items'::regclass) then
    alter table public.order_items add constraint order_items_sample_selections_check check(jsonb_typeof(sample_selections)='array');
  end if;
end $$;

create or replace function public.create_sample_order(order_data jsonb,selected_product_ids jsonb,request_id uuid)
returns public.orders language plpgsql security definer set search_path=public as $$
declare
  new_order public.orders;
  db_product public.products;
  product_id_value jsonb;
  samples jsonb:='[]'::jsonb;
  existing_ids jsonb;
begin
  if auth.uid() is null then raise exception 'Please sign in before ordering your sample box'; end if;
  if request_id is null then raise exception 'A sample checkout reference is required'; end if;
  if jsonb_typeof(order_data) is distinct from 'object' or jsonb_typeof(selected_product_ids) is distinct from 'array' then
    raise exception 'Please check your sample order details';
  end if;
  if jsonb_array_length(selected_product_ids)<>7 or (select count(distinct value) from jsonb_array_elements(selected_product_ids))<>7 then
    raise exception 'Choose exactly seven different fragrances for your sample box';
  end if;
  if length(trim(coalesce(order_data->>'name','')))<2 then raise exception 'Please enter your full name'; end if;
  if coalesce(order_data->>'phone','') !~ '^[0-9+() -]{7,20}$' then raise exception 'Please enter a valid phone number'; end if;
  if coalesce(order_data->>'email','') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then raise exception 'Please enter a valid email address'; end if;
  if length(trim(coalesce(order_data->'address'->>'address','')))<5 or length(trim(coalesce(order_data->'address'->>'city','')))<2 or coalesce(order_data->'address'->>'pin','') !~ '^[1-9][0-9]{5}$' then
    raise exception 'Please enter your complete delivery address and six digit PIN code';
  end if;

  -- A double click, network retry or second request for the same checkout
  -- returns the same saved order. All pricing is fixed here, never by a client.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || request_id::text,0));
  select * into new_order from public.orders where user_id=auth.uid() and sample_request_id=request_id;
  if found then
    select jsonb_agg(sample->'id' order by position) into existing_ids
      from public.order_items item cross join lateral jsonb_array_elements(item.sample_selections) with ordinality as entries(sample,position)
      where item.order_id=new_order.id;
    if existing_ids is distinct from selected_product_ids or new_order.shipping_address is distinct from order_data->'address'
      or new_order.customer_name is distinct from order_data->>'name' or new_order.customer_email is distinct from order_data->>'email'
      or new_order.customer_phone is distinct from order_data->>'phone' then
      raise exception 'This checkout reference belongs to a different selection. Please start a new sample order';
    end if;
    return new_order;
  end if;

  for product_id_value in select value from jsonb_array_elements(selected_product_ids) loop
    if jsonb_typeof(product_id_value) is distinct from 'string' or (product_id_value#>>'{}') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'A selected fragrance could not be found. Please update your box';
    end if;
    select * into db_product from public.products where id=(product_id_value#>>'{}')::uuid and active=true and category='candle' for share;
    if not found then raise exception 'A selected fragrance is unavailable. Please choose another fragrance'; end if;
    samples:=samples||jsonb_build_array(jsonb_build_object('id',db_product.id,'sku',db_product.sku,'name',db_product.name,'volume_ml',10));
  end loop;

  -- 999/1.18 rounded to paise gives 846.61 before tax + 152.39 GST.
  insert into public.orders(user_id,customer_name,customer_email,customer_phone,shipping_address,subtotal,gst_amount,shipping_amount,total_amount,currency,sample_request_id)
    values(auth.uid(),order_data->>'name',order_data->>'email',order_data->>'phone',order_data->'address',846.61,152.39,0,999,'INR',request_id)
    returning * into new_order;
  insert into public.order_items(order_id,product_id,product_name,category,unit_price,quantity_litres,quantity_unit,line_total,sample_selections)
    values(new_order.id,null,'Fragrance Discovery Box — 7 × 10 ml','sample',846.61,1,'box',846.61,samples);
  return new_order;
end $$;

revoke all on function public.create_sample_order(jsonb,jsonb,uuid) from public,anon;
grant execute on function public.create_sample_order(jsonb,jsonb,uuid) to authenticated;

-- Existing orders/order_items RLS remains unchanged. The existing secured
-- Razorpay API reads the saved order total and verifies captured payment.
-- Nothing in this migration marks an order paid or alters existing balances.

-- Individual 10 ml bottles. Prices are per bottle, excluding GST; null defaults to per-kg price divided by 100.
alter table public.products add column if not exists price_10ml numeric(12,2);
alter table public.order_items add column if not exists quantity_unit text not null default 'kg';
do $$ begin
  if not exists(select 1 from pg_constraint where conname='products_price_10ml_check' and conrelid='public.products'::regclass) then
    alter table public.products add constraint products_price_10ml_check check(price_10ml is null or price_10ml > 0);
  end if;
end $$;

create or replace function public.create_order(order_data jsonb,item_data jsonb) returns public.orders language plpgsql security definer set search_path = public as $$
declare new_order public.orders; item jsonb; db_product public.products; subtotal numeric(12,2):=0; gst numeric(12,2); qty numeric(10,2); unit text; line_price numeric(12,2);
begin
  if auth.uid() is null then raise exception 'Please sign in before placing your order'; end if;
  if jsonb_typeof(order_data) is distinct from 'object' or jsonb_typeof(item_data) is distinct from 'array' then raise exception 'Invalid order details'; end if;
  if jsonb_array_length(item_data)=0 or jsonb_array_length(item_data)>100 then raise exception 'Your bag must contain between 1 and 100 items'; end if;
  if length(trim(coalesce(order_data ->> 'name','')))<2 then raise exception 'Please enter your full name'; end if;
  if coalesce(order_data ->> 'phone','') !~ '^[0-9+() -]{7,20}$' then raise exception 'Please enter a valid phone number'; end if;
  if length(trim(coalesce(order_data -> 'address' ->> 'address','')))<5 or length(trim(coalesce(order_data -> 'address' ->> 'city','')))<2 or coalesce(order_data -> 'address' ->> 'pin','') !~ '^[0-9]{6}$' then raise exception 'Please enter your complete delivery address and six digit PIN code'; end if;
  for item in select * from jsonb_array_elements(item_data) loop
    select * into db_product from public.products where id=(item ->> 'id')::uuid and active=true for share;
    if not found then raise exception 'One or more products are unavailable'; end if;
    -- quantity_litres is a legacy column name: the storefront and catalogue
    -- sell by weight (kg). Keep the wire field for existing customer bags.
    if (item ->> 'litres') is null or (item ->> 'litres') !~ '^[0-9]+([.][0-9]{1,2})?$' then raise exception 'Please enter a valid quantity with up to two decimal places'; end if;
    qty:=(item ->> 'litres')::numeric;
    unit:=coalesce(nullif(item->>'quantity_unit',''),'kg');
    if unit='kg' then
      if qty<0.1 or qty>10000 then raise exception 'Quantity must be between 0.1 kg and 10,000 kg'; end if;
      line_price:=round(db_product.price_per_kg*qty,2);
    elsif unit='ml' then
      if qty<10 or qty>10000 or mod(qty,10)<>0 then raise exception '10 ml bottles must be ordered in whole bottles'; end if;
      line_price:=round(coalesce(db_product.price_10ml,round(db_product.price_per_kg/100,2))*qty/10,2);
    else raise exception 'Invalid product quantity unit';
    end if;
    subtotal:=subtotal+line_price;
  end loop;
  -- GST is charged at 18% of the cart subtotal, calculated here server-side
  -- so the amount actually billed can never be edited from the browser.
  gst:=round(subtotal*0.18,2);
  insert into public.orders(user_id,customer_name,customer_email,customer_phone,shipping_address,subtotal,gst_amount,total_amount)
  values(auth.uid(),order_data ->> 'name',order_data ->> 'email',order_data ->> 'phone',order_data -> 'address',subtotal,gst,subtotal+gst) returning * into new_order;
  for item in select * from jsonb_array_elements(item_data) loop
    select * into db_product from public.products where id=(item ->> 'id')::uuid; qty:=(item ->> 'litres')::numeric;
    unit:=coalesce(nullif(item->>'quantity_unit',''),'kg');
    insert into public.order_items(order_id,product_id,product_name,category,unit_price,quantity_litres,quantity_unit,line_total)
    values(new_order.id,db_product.id,db_product.name,db_product.category,case when unit='ml' then coalesce(db_product.price_10ml,round(db_product.price_per_kg/100,2)) else db_product.price_per_kg end,qty,unit,case when unit='ml' then round(coalesce(db_product.price_10ml,round(db_product.price_per_kg/100,2))*qty/10,2) else round(db_product.price_per_kg*qty,2) end);
  end loop;
  return new_order;
end; $$;

revoke all on function public.create_order(jsonb,jsonb) from public,anon;
grant execute on function public.create_order(jsonb,jsonb) to authenticated;
notify pgrst, 'reload schema';

-- Diwali sale migration (run after ten-ml.sql).
begin;
alter table public.products add column if not exists original_price_per_kg numeric(12,2);
alter table public.products add column if not exists original_price_10ml numeric(12,2);
update public.products set original_price_per_kg=price_per_kg, original_price_10ml=coalesce(price_10ml,round(price_per_kg/100,2)),price_10ml=round(coalesce(price_10ml,round(price_per_kg/100,2))*0.90,2),price_per_kg=round(price_per_kg*0.90,2) where active=true and original_price_per_kg is null;
insert into public.site_settings(key,value) values('announcement','{"text":"25+ years of fragrance expertise ✦ Diwali sale: 10% off all products ✦ Discounted prices shown include the offer; GST shown at checkout","speed":"normal","enabled":true}'::jsonb) on conflict(key) do update set value=excluded.value,updated_at=now();
create or replace function public.create_sample_order(order_data jsonb,selected_product_ids jsonb,request_id uuid)
returns public.orders language plpgsql security definer set search_path=public as $$
declare
  new_order public.orders;
  db_product public.products;
  product_id_value jsonb;
  samples jsonb:='[]'::jsonb;
  existing_ids jsonb;
begin
  if auth.uid() is null then raise exception 'Please sign in before ordering your sample box'; end if;
  if request_id is null then raise exception 'A sample checkout reference is required'; end if;
  if jsonb_typeof(order_data) is distinct from 'object' or jsonb_typeof(selected_product_ids) is distinct from 'array' then
    raise exception 'Please check your sample order details';
  end if;
  if jsonb_array_length(selected_product_ids)<>7 or (select count(distinct value) from jsonb_array_elements(selected_product_ids))<>7 then
    raise exception 'Choose exactly seven different fragrances for your sample box';
  end if;
  if length(trim(coalesce(order_data->>'name','')))<2 then raise exception 'Please enter your full name'; end if;
  if coalesce(order_data->>'phone','') !~ '^[0-9+() -]{7,20}$' then raise exception 'Please enter a valid phone number'; end if;
  if coalesce(order_data->>'email','') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then raise exception 'Please enter a valid email address'; end if;
  if length(trim(coalesce(order_data->'address'->>'address','')))<5 or length(trim(coalesce(order_data->'address'->>'city','')))<2 or coalesce(order_data->'address'->>'pin','') !~ '^[1-9][0-9]{5}$' then
    raise exception 'Please enter your complete delivery address and six digit PIN code';
  end if;

  -- A double click, network retry or second request for the same checkout
  -- returns the same saved order. All pricing is fixed here, never by a client.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || request_id::text,0));
  select * into new_order from public.orders where user_id=auth.uid() and sample_request_id=request_id;
  if found then
    select jsonb_agg(sample->'id' order by position) into existing_ids
      from public.order_items item cross join lateral jsonb_array_elements(item.sample_selections) with ordinality as entries(sample,position)
      where item.order_id=new_order.id;
    if existing_ids is distinct from selected_product_ids or new_order.shipping_address is distinct from order_data->'address'
      or new_order.customer_name is distinct from order_data->>'name' or new_order.customer_email is distinct from order_data->>'email'
      or new_order.customer_phone is distinct from order_data->>'phone' then
      raise exception 'This checkout reference belongs to a different selection. Please start a new sample order';
    end if;
    return new_order;
  end if;

  for product_id_value in select value from jsonb_array_elements(selected_product_ids) loop
    if jsonb_typeof(product_id_value) is distinct from 'string' or (product_id_value#>>'{}') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'A selected fragrance could not be found. Please update your box';
    end if;
    select * into db_product from public.products where id=(product_id_value#>>'{}')::uuid and active=true and category='candle' for share;
    if not found then raise exception 'A selected fragrance is unavailable. Please choose another fragrance'; end if;
    samples:=samples||jsonb_build_array(jsonb_build_object('id',db_product.id,'sku',db_product.sku,'name',db_product.name,'volume_ml',10));
  end loop;

  -- 899.10/1.18 rounded to paise gives 761.95 before tax + 137.15 GST.
  insert into public.orders(user_id,customer_name,customer_email,customer_phone,shipping_address,subtotal,gst_amount,shipping_amount,total_amount,currency,sample_request_id)
    values(auth.uid(),order_data->>'name',order_data->>'email',order_data->>'phone',order_data->'address',761.95,137.15,0,899.10,'INR',request_id)
    returning * into new_order;
  insert into public.order_items(order_id,product_id,product_name,category,unit_price,quantity_litres,quantity_unit,line_total,sample_selections)
    values(new_order.id,null,'Fragrance Discovery Box — 7 × 10 ml','sample',761.95,1,'box',761.95,samples);
  return new_order;
end $$;


commit;
select count(*) as discounted_products, min(price_per_kg) as lowest_sale_rate from public.products where active=true and original_price_per_kg is not null;
