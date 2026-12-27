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
