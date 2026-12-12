-- Run once in the Supabase SQL editor before enabling the webhook.
begin;
create table if not exists public.news_devices (
  subscription_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade
);
alter table public.news_devices enable row level security;
revoke all on public.news_devices from public, anon, authenticated;
create or replace function public.set_news_device(device uuid, enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  if enabled then
    insert into public.news_devices values (device, auth.uid())
    on conflict (subscription_id) do update set user_id = auth.uid();
  else
    delete from public.news_devices where subscription_id = device and user_id = auth.uid();
  end if;
end;
$$;
revoke execute on function public.set_news_device(uuid, boolean) from public, anon;
grant execute on function public.set_news_device(uuid, boolean) to authenticated;

create table if not exists public.news_push_targets (
  news_id bigint not null references public.news(news_id) on delete cascade,
  subscription_id uuid not null references public.news_devices(subscription_id) on delete cascade,
  title text not null,
  primary key (news_id, subscription_id)
);
alter table public.news_push_targets enable row level security;
revoke all on public.news_push_targets from public, anon, authenticated;

create or replace function public.queue_matching_news()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.news_push_targets (news_id, subscription_id, title)
  select n.news_id, d.subscription_id, n.title
  from public.news n
  join public.person_interests pi on pi.interest_id = new.interest_id
  join public.users u on u.person_id = pi.person_id
  join public.news_devices d on d.user_id = u.user_id
  where n.news_id = new.news_id
  on conflict (news_id, subscription_id) do nothing;
  return new;
end;
$$;
revoke execute on function public.queue_matching_news() from public, anon, authenticated;
drop trigger if exists queue_matching_news on public.news_interests;
create trigger queue_matching_news after insert on public.news_interests
for each row execute function public.queue_matching_news();
commit;
