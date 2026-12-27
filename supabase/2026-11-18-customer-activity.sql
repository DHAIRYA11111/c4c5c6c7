begin;

create table if not exists public.store_activity (
  id uuid primary key,
  visit uuid not null,
  step integer not null check (step between 1 and 501),
  occurred_at timestamptz not null default now(),
  kind text not null check (kind in ('page','click','attention','product','bag','checkout','payment_link')),
  page text not null check (length(page) between 1 and 140),
  target text not null default '' check (length(target) <= 140),
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 100),
  order_id uuid unique references public.orders(id) on delete cascade
);
create index if not exists store_activity_recent on public.store_activity(occurred_at);
create index if not exists store_activity_visit on public.store_activity(visit,step);
create unique index if not exists store_activity_once on public.store_activity(visit,step) where kind <> 'payment_link';
alter table public.store_activity enable row level security;
revoke all on public.store_activity from public, anon, authenticated;
grant select, insert, delete on public.store_activity to service_role;

-- Bound ingestion and expire only the records owned by this feature.
create or replace function public.record_store_activity(event_data jsonb)
returns void language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(61948271);
  if (select count(*) from (select 1 from public.store_activity where occurred_at > now() - interval '1 minute' limit 1500) as recent) >= 1500 then
    raise exception 'Activity intake busy';
  end if;
  delete from public.store_activity where id in (select id from public.store_activity where occurred_at < now() - interval '31 days' order by occurred_at limit 500);
  insert into public.store_activity(id,visit,step,occurred_at,kind,page,target,items)
  values ((event_data->>'id')::uuid,(event_data->>'visit')::uuid,(event_data->>'step')::int,
    least(now(),greatest(now()-interval '2 minutes',(event_data->>'at')::timestamptz)),
    event_data->>'kind',event_data->>'page',event_data->>'target',event_data->'items')
  on conflict do nothing;
end;
$$;
revoke all on function public.record_store_activity(jsonb) from public,anon,authenticated;
grant execute on function public.record_store_activity(jsonb) to service_role;

notify pgrst, 'reload schema';
commit;
