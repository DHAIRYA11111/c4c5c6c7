-- Expand only the selection check. Preserve pricing, promo logic, locks and grants.
begin;
do $migration$
declare
  old_rule text := $$and active=true and category='candle' for share$$;
  new_rule text := $$and active=true and category in ('candle','agarbatti','soap-detergent','essential-oil') and sku not like 'FO-%' for share$$;
  fn regprocedure := 'public.create_sample_order_before_welcome(jsonb,jsonb,uuid)'::regprocedure;
  source_sql text := pg_get_functiondef(fn);
begin
  if position(new_rule in source_sql) = 0 then
    if array_length(string_to_array(source_sql, old_rule),1) <> 2 then
      raise exception 'Unexpected sample order definition';
    end if;
    execute replace(source_sql,old_rule,new_rule);
  end if;
  if position(new_rule in pg_get_functiondef(fn)) = 0 then raise exception 'Sample rule not applied'; end if;
end $migration$;
commit;
