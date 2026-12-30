-- Preserve all existing order units. For 100ml, quantity_litres holds a bottle count.
begin;
set local lock_timeout='5s';
alter table public.order_items drop constraint order_items_quantity_unit_check,
  add constraint order_items_quantity_unit_check check (
    quantity_unit in ('kg','box','ml') or
    (quantity_unit='100ml' and quantity_litres between 1 and 1000 and quantity_litres=trunc(quantity_litres))
  );

create or replace function public.create_bottle_order(order_data jsonb, item_data jsonb)
returns public.orders language plpgsql security definer set search_path='' as $$
declare
  buyer uuid:=auth.uid();
  code text:=upper(trim(coalesce(order_data->>'promo_code','')));
  saved public.orders;
  entry jsonb;
  product public.products;
  qty numeric;
  rate numeric;
  unit text;
  goods numeric:=0;
  grams numeric:=0;
  bottles integer:=0;
  tax numeric;
  delivery numeric;
  destination jsonb:=order_data->'address';
begin
  if buyer is null then raise exception 'Please sign in before placing your order'; end if;
  if order_data->>'pricing_version' is distinct from 'shipping-2026-11-12' then
    raise exception 'Please refresh to see current prices and delivery charges';
  end if;
  if jsonb_typeof(item_data) is distinct from 'array' or jsonb_typeof(destination) is distinct from 'object' then
    raise exception 'Invalid order details';
  end if;
  if jsonb_array_length(item_data) not between 1 and 100 then raise exception 'Choose between 1 and 100 items'; end if;
  if length(trim(coalesce(order_data->>'name',''))) not between 2 and 120
    or coalesce(order_data->>'phone','') !~ '^[0-9+() -]{7,20}$'
    or length(trim(coalesce(destination->>'address',''))) < 5
    or length(trim(coalesce(destination->>'city',''))) < 2
    or coalesce(destination->>'pin','') !~ '^[0-9]{6}$' then
    raise exception 'Check your name, phone, address, city and six digit PIN code';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('welcome:'||buyer::text,0));
  if code<>'' then perform public.check_first_order_promo(code); end if;
  for entry in select value from jsonb_array_elements(item_data) loop
    if coalesce(entry->>'litres','') !~ '^[0-9]{1,5}([.][0-9]{1,2})?$' then raise exception 'Invalid quantity'; end if;
    qty:=(entry->>'litres')::numeric;
    unit:=entry->>'quantity_unit';
    select * into product from public.products where id=(entry->>'id')::uuid and active for share;
    if not found or coalesce(product.price_per_kg,0)<=0 then raise exception 'One or more products are unavailable'; end if;
    if unit='100ml' and qty between 1 and 1000 and qty=trunc(qty) then
      rate:=round(product.price_per_kg/10,2);
      bottles:=bottles+qty::integer;
    elsif unit='kg' and qty between 0.1 and 10000 then
      rate:=product.price_per_kg;
      grams:=grams+qty*1000;
    else raise exception 'Choose whole 100 ml bottles or a valid weight';
    end if;
    goods:=goods+round(qty*rate,2);
  end loop;
  if bottles=0 then raise exception 'A 100 ml bottle is required'; end if;
  tax:=round(goods*0.18,2);
  delivery:=public.bulk_shipping_charge(grams)+80*bottles;
  insert into public.orders(user_id,customer_name,customer_email,customer_phone,shipping_address,subtotal,gst_amount,shipping_amount,total_amount)
    values(buyer,order_data->>'name',order_data->>'email',order_data->>'phone',destination,goods,tax,delivery,goods+tax+delivery)
    returning * into saved;
  insert into public.order_items(order_id,product_id,product_name,category,unit_price,quantity_litres,quantity_unit,line_total)
    select saved.id,p.id,p.name,p.category,price,cart.litres,cart.quantity_unit,round(price*cart.litres,2)
    from jsonb_to_recordset(item_data) as cart(id uuid,litres numeric,quantity_unit text)
    join public.products p on p.id=cart.id
    cross join lateral (select case when cart.quantity_unit='100ml' then round(p.price_per_kg/10,2) else p.price_per_kg end as price) as pricing;
  if code<>'' then saved:=public.apply_first_order_promo_internal(saved.id,code); end if;
  return saved;
end $$;
revoke all on function public.create_bottle_order(jsonb,jsonb) from public,anon;
grant execute on function public.create_bottle_order(jsonb,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
