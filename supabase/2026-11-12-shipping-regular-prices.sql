-- Restore catalogue rates and charge shipping server-side before taking payment.
begin;

update public.products
set price_per_kg=original_price_per_kg,
    price_10ml=coalesce(original_price_10ml,price_10ml),
    original_price_per_kg=null,
    original_price_10ml=null
where original_price_per_kg is not null
  and price_per_kg=round(original_price_per_kg*0.90,2);

update public.site_settings
set value=jsonb_set(value,'{text}',to_jsonb('25+ years of fragrance expertise ✦ Candle fragrances, perfume oils and essential oils'::text)), updated_at=now()
where key='announcement' and value->>'text' ilike '%diwali%';

create or replace function public.bulk_shipping_charge(grams numeric)
returns numeric language sql immutable strict set search_path=public as $$
  select case when grams > 0 then 50 + 30 * greatest(0,ceil((grams-100)/100)) else 0 end;
$$;
revoke all on function public.bulk_shipping_charge(numeric) from public,anon,authenticated;

create or replace function public.create_order_before_welcome(order_data jsonb,item_data jsonb) returns public.orders language plpgsql security definer set search_path = public as $$
declare new_order public.orders; item jsonb; db_product public.products; subtotal numeric(12,2):=0; gst numeric(12,2); qty numeric(10,2); unit text; line_price numeric(12,2); total_grams numeric:=0; shipping numeric(12,2);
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
      total_grams:=total_grams+qty*1000;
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
  shipping:=public.bulk_shipping_charge(total_grams);
  insert into public.orders(user_id,customer_name,customer_email,customer_phone,shipping_address,subtotal,gst_amount,shipping_amount,total_amount)
  values(auth.uid(),order_data ->> 'name',order_data ->> 'email',order_data ->> 'phone',order_data -> 'address',subtotal,gst,shipping,subtotal+gst+shipping) returning * into new_order;
  for item in select * from jsonb_array_elements(item_data) loop
    select * into db_product from public.products where id=(item ->> 'id')::uuid; qty:=(item ->> 'litres')::numeric;
    unit:=coalesce(nullif(item->>'quantity_unit',''),'kg');
    insert into public.order_items(order_id,product_id,product_name,category,unit_price,quantity_litres,quantity_unit,line_total)
    values(new_order.id,db_product.id,db_product.name,db_product.category,case when unit='ml' then coalesce(db_product.price_10ml,round(db_product.price_per_kg/100,2)) else db_product.price_per_kg end,qty,unit,case when unit='ml' then round(coalesce(db_product.price_10ml,round(db_product.price_per_kg/100,2))*qty/10,2) else round(db_product.price_per_kg*qty,2) end);
  end loop;
  return new_order;
end; $$;

create or replace function public.create_sample_order_before_welcome(order_data jsonb,selected_product_ids jsonb,request_id uuid)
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

  -- The ₹999 product price includes GST. Delivery is a separate ₹50 charge.
  insert into public.orders(user_id,customer_name,customer_email,customer_phone,shipping_address,subtotal,gst_amount,shipping_amount,total_amount,currency,sample_request_id)
    values(auth.uid(),order_data->>'name',order_data->>'email',order_data->>'phone',order_data->'address',846.61,152.39,50,1049.00,'INR',request_id)
    returning * into new_order;
  insert into public.order_items(order_id,product_id,product_name,category,unit_price,quantity_litres,quantity_unit,line_total,sample_selections)
    values(new_order.id,null,'Fragrance Discovery Box — 7 × 10 ml','sample',846.61,1,'box',846.61,samples);
  return new_order;
end $$;

create or replace function public.create_order(order_data jsonb,item_data jsonb) returns public.orders language plpgsql security definer set search_path=public as $$
declare saved public.orders; code text:=upper(trim(coalesce(order_data->>'promo_code','')));
begin
 if auth.uid() is null then raise exception 'Please sign in before placing your order'; end if;
 if order_data->>'pricing_version' is distinct from 'shipping-2026-11-12' then
  raise exception 'Pricing and delivery charges have changed. Refresh this page before placing your order.';
 end if;
 if jsonb_typeof(item_data)='array' and exists(select 1 from jsonb_array_elements(item_data) item where coalesce(nullif(item->>'quantity_unit',''),'kg')<>'kg') then raise exception 'Individual 10 ml bottles are no longer available. Choose a bulk pack or the sample box.'; end if;
 perform pg_advisory_xact_lock(hashtextextended('welcome:'||auth.uid()::text,0));
 if code<>'' then perform public.check_first_order_promo(code); end if;
 saved:=public.create_order_before_welcome(order_data,item_data);
 if code<>'' then saved:=public.apply_first_order_promo_internal(saved.id,code); end if;
 return saved;
end $$;

create or replace function public.create_sample_order(order_data jsonb,selected_product_ids jsonb,request_id uuid) returns public.orders language plpgsql security definer set search_path=public as $$
declare saved public.orders; code text:=upper(trim(coalesce(order_data->>'promo_code','')));
begin
 if auth.uid() is null then raise exception 'Please sign in before placing your order'; end if;
 if order_data->>'pricing_version' is distinct from 'shipping-2026-11-12' then
  raise exception 'Pricing and delivery charges have changed. Refresh this page before placing your order.';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('welcome:'||auth.uid()::text,0));
 if code<>'' then perform public.check_first_order_promo(code); end if;
 saved:=public.create_sample_order_before_welcome(order_data,selected_product_ids,request_id);
 if coalesce(saved.discount_code,'')<>'' and saved.discount_code<>code then raise exception 'This saved order uses a different promo. Please start a new checkout.'; end if;
 if code<>'' then saved:=public.apply_first_order_promo_internal(saved.id,code); end if;
 return saved;
end $$;
notify pgrst,'reload schema';
commit;

select count(*) filter (where active) as active_products,
       count(*) filter (where active and original_price_per_kg is not null) as active_products_with_previous_price,
       max(price_per_kg) filter (where sku='S-012') as oak_barrel_kg
from public.products;
