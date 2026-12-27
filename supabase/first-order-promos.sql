-- First-order welcome offer. Codes are random, account-bound and reserved to one order.
-- Retry the same unpaid order without consuming another code. Existing totals are never retroactively changed.
begin;
alter table public.orders add column if not exists discount_code text;
alter table public.orders add column if not exists discount_amount numeric(12,2) not null default 0;
create table if not exists public.first_order_promos (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 code text not null unique default ('WELCOME-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
 used_order_id uuid unique references public.orders(id) on delete restrict,
 created_at timestamptz not null default now(), reserved_at timestamptz
);
alter table public.first_order_promos enable row level security;
drop policy if exists "welcome code owner read" on public.first_order_promos;
create policy "welcome code owner read" on public.first_order_promos for select using(user_id=auth.uid() or public.is_admin());
revoke all on public.first_order_promos from anon,authenticated;
grant select on public.first_order_promos to authenticated;

create or replace function public.claim_first_order_promo() returns jsonb language plpgsql security definer set search_path=public as $$
declare promo public.first_order_promos;
begin
 if auth.uid() is null then raise exception 'Sign in to get your personal welcome code'; end if;
 perform pg_advisory_xact_lock(hashtextextended('welcome:'||auth.uid()::text,0));
 if exists(select 1 from public.orders where user_id=auth.uid() and (payment_status in ('paid','refunded') or status in ('paid','processing','dispatched','delivered'))) then
  return jsonb_build_object('eligible',false,'message','The welcome offer is only for your first order.');
 end if;
 insert into public.first_order_promos(user_id) values(auth.uid()) on conflict(user_id) do nothing;
 select * into promo from public.first_order_promos where user_id=auth.uid();
 return jsonb_build_object('eligible',true,'code',promo.code,'percent',5,'reserved_order_id',promo.used_order_id);
end $$;

create or replace function public.check_first_order_promo(p_code text) returns jsonb language plpgsql security definer set search_path=public as $$
declare promo public.first_order_promos;
begin
 if auth.uid() is null then raise exception 'Please sign in to use your welcome code'; end if;
 select * into promo from public.first_order_promos where user_id=auth.uid() and code=upper(trim(p_code));
 if not found then raise exception 'This welcome code is invalid or belongs to another account'; end if;
 if exists(select 1 from public.orders where user_id=auth.uid() and (payment_status in ('paid','refunded') or status in ('paid','processing','dispatched','delivered'))) then raise exception 'This offer is only for your first order and cannot be used again'; end if;
 return jsonb_build_object('eligible',true,'code',promo.code,'percent',5,'reserved_order_id',promo.used_order_id);
end $$;

-- Private helper, callable only through the secured order wrappers.
create or replace function public.apply_first_order_promo_internal(p_order_id uuid,p_code text) returns public.orders language plpgsql security definer set search_path=public as $$
declare saved public.orders; promo public.first_order_promos; discount numeric(12,2); tax numeric(12,2);
begin
 perform public.check_first_order_promo(p_code);
 select * into promo from public.first_order_promos where user_id=auth.uid() for update;
 select * into saved from public.orders where id=p_order_id and user_id=auth.uid() for update;
 if not found then raise exception 'Your saved order could not be found'; end if;
 if saved.discount_code=promo.code and promo.used_order_id=saved.id then return saved; end if;
 if promo.used_order_id is not null then raise exception 'Your welcome code is already reserved for another order. Retry that order with the same bag and delivery details.'; end if;
 if saved.status<>'pending_payment' or saved.payment_status not in ('unpaid','failed') or saved.razorpay_order_id is not null then raise exception 'This payment has already started. A promo cannot be added to it.'; end if;
 discount:=round(saved.subtotal*.05,2);
 tax:=round((saved.subtotal-discount)*.18,2);
 update public.orders set discount_code=promo.code,discount_amount=discount,gst_amount=tax,total_amount=saved.subtotal-discount+tax+saved.shipping_amount where id=saved.id returning * into saved;
 update public.first_order_promos set used_order_id=saved.id,reserved_at=now() where user_id=auth.uid();
 return saved;
end $$;

-- Preserve the deployed, validated order builders exactly once. No destructive schema changes.
do $$ begin
 if to_regprocedure('public.create_order_before_welcome(jsonb,jsonb)') is null then
  execute replace(pg_get_functiondef('public.create_order(jsonb,jsonb)'::regprocedure),'FUNCTION public.create_order(', 'FUNCTION public.create_order_before_welcome(');
 end if;
 if to_regprocedure('public.create_sample_order_before_welcome(jsonb,jsonb,uuid)') is null then
  execute replace(pg_get_functiondef('public.create_sample_order(jsonb,jsonb,uuid)'::regprocedure),'FUNCTION public.create_sample_order(', 'FUNCTION public.create_sample_order_before_welcome(');
 end if;
end $$;
revoke all on function public.create_order_before_welcome(jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.create_sample_order_before_welcome(jsonb,jsonb,uuid) from public,anon,authenticated;
revoke all on function public.apply_first_order_promo_internal(uuid,text) from public,anon,authenticated;

create or replace function public.create_order(order_data jsonb,item_data jsonb) returns public.orders language plpgsql security definer set search_path=public as $$
declare saved public.orders; code text:=upper(trim(coalesce(order_data->>'promo_code','')));
begin
 if auth.uid() is null then raise exception 'Please sign in before placing your order'; end if;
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
 perform pg_advisory_xact_lock(hashtextextended('welcome:'||auth.uid()::text,0));
 if code<>'' then perform public.check_first_order_promo(code); end if;
 saved:=public.create_sample_order_before_welcome(order_data,selected_product_ids,request_id);
 if coalesce(saved.discount_code,'')<>'' and saved.discount_code<>code then raise exception 'This saved order uses a different promo. Please start a new checkout.'; end if;
 if code<>'' then saved:=public.apply_first_order_promo_internal(saved.id,code); end if;
 return saved;
end $$;
revoke all on function public.claim_first_order_promo() from public,anon;
revoke all on function public.check_first_order_promo(text) from public,anon;
revoke all on function public.create_order(jsonb,jsonb) from public,anon;
revoke all on function public.create_sample_order(jsonb,jsonb,uuid) from public,anon;
grant execute on function public.claim_first_order_promo(),public.check_first_order_promo(text),public.create_order(jsonb,jsonb),public.create_sample_order(jsonb,jsonb,uuid) to authenticated;
notify pgrst,'reload schema';
commit;
select 'First-order codes ready' as result;
