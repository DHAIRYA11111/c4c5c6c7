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
