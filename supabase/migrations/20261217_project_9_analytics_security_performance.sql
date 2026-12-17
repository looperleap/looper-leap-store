create table if not exists public.api_rate_limits(bucket text not null,subject_hash text not null,window_started_at timestamptz not null,request_count integer not null default 0 check(request_count>=0),updated_at timestamptz not null default now(),primary key(bucket,subject_hash));
alter table public.api_rate_limits enable row level security;
revoke all on public.api_rate_limits from anon,authenticated;
grant all on public.api_rate_limits to service_role;
create or replace function public.consume_api_rate_limit(p_bucket text,p_subject text,p_limit integer default 20,p_window_seconds integer default 60) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_now timestamptz:=clock_timestamp();v_row public.api_rate_limits%rowtype;v_window integer:=greatest(1,least(coalesce(p_window_seconds,60),86400));v_limit integer:=greatest(1,least(coalesce(p_limit,20),10000));
begin
 if p_bucket is null or length(p_bucket)>80 or p_subject is null or length(p_subject)>128 then raise exception 'Invalid rate limit key';end if;
 insert into public.api_rate_limits(bucket,subject_hash,window_started_at,request_count,updated_at) values(p_bucket,p_subject,v_now,1,v_now)
 on conflict(bucket,subject_hash) do update set window_started_at=case when public.api_rate_limits.window_started_at<=v_now-make_interval(secs=>v_window) then v_now else public.api_rate_limits.window_started_at end,request_count=case when public.api_rate_limits.window_started_at<=v_now-make_interval(secs=>v_window) then 1 else public.api_rate_limits.request_count+1 end,updated_at=v_now returning * into v_row;
 return jsonb_build_object('allowed',v_row.request_count<=v_limit,'retry_after',greatest(1,ceil(extract(epoch from(v_row.window_started_at+make_interval(secs=>v_window)-v_now)))::integer),'remaining',greatest(0,v_limit-v_row.request_count));
end;$$;
revoke all on function public.consume_api_rate_limit(text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.consume_api_rate_limit(text,text,integer,integer) to service_role;
create index if not exists orders_created_status_idx on public.orders(created_at desc,status);
create index if not exists orders_user_created_idx on public.orders(user_id,created_at desc);
create index if not exists products_active_category_idx on public.products(is_active,category);
create index if not exists api_rate_limits_updated_idx on public.api_rate_limits(updated_at);
