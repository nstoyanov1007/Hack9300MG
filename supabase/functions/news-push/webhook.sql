-- The Vault secret news_webhook_secret must match NEWS_WEBHOOK_SECRET.
begin;
create extension if not exists pg_net;
create or replace function public.dispatch_school_news()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  token text;
begin
  select decrypted_secret into token from vault.decrypted_secrets where name = 'news_webhook_secret';
  if token is null then raise warning 'Missing news webhook secret'; return new; end if;
  perform net.http_post(
    url := 'https://knjntcrhttwyrvuheqlr.supabase.co/functions/v1/news-push',
    headers := jsonb_build_object('Content-Type','application/json','x-news-secret',token),
    body := jsonb_build_object('type','INSERT','schema','public','table','news_push_targets','record',to_jsonb(new)),
    timeout_milliseconds := 15000
  );
  return new;
end;
$$;
revoke execute on function public.dispatch_school_news() from public, anon, authenticated;
drop trigger if exists dispatch_school_news on public.news_push_targets;
create trigger dispatch_school_news after insert on public.news_push_targets
for each row execute function public.dispatch_school_news();
commit;
