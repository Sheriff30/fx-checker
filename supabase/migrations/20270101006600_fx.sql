-- FX Checker: what a person keeps beside the rates. The rates themselves are nobody's, and come from elsewhere.
create schema if not exists fx;
grant usage on schema fx to anon, authenticated;

create domain fx.code as text check (value ~ '^[A-Z]{3}$');
create table fx.pins (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  base fx.code not null,
  quote fx.code not null check (quote <> base),
  created_at timestamptz not null default clock_timestamp(),
  primary key (user_id, base, quote)
);
create table fx.conversions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  base fx.code not null,
  quote fx.code not null check (quote <> base),
  amount numeric not null check (amount > 0 and amount <= 1e12),
  -- As it was that day. What it brought is worked out, never stored beside it.
  rate numeric not null check (rate > 0 and rate < 1e12),
  at timestamptz not null default now()
);
create index conversions_user on fx.conversions (user_id, at desc);
create table fx.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  base fx.code not null,
  quote fx.code not null check (quote <> base),
  target numeric not null check (target > 0 and target < 1e12),
  -- Which side it is waited for from.
  is_above boolean not null,
  hit_at timestamptz,
  created_at timestamptz not null default now()
);
create index alerts_user on fx.alerts (user_id);
create table fx.greeted (user_id uuid primary key references auth.users on delete cascade);

alter table fx.pins enable row level security;
alter table fx.conversions enable row level security;
alter table fx.alerts enable row level security;
alter table fx.greeted enable row level security;
create policy "own pins" on fx.pins to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own conversions" on fx.conversions to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own alerts" on fx.alerts to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, delete, insert (base, quote) on fx.pins to authenticated;
-- A conversion is a record: it can be thrown away, not rewritten.
grant select, delete, insert (id, base, quote, amount, rate) on fx.conversions to authenticated;
grant select, delete, insert (id, base, quote, target, is_above), update (hit_at) on fx.alerts to authenticated;

-- The first visit. A guest finds a desk that has been worked at, its examples made out of the rates of the day, which
-- the page has and this doesn't. They are only ever shown to the guest who sent them.
create function fx.start(p_rates jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then raise exception 'signed out' using errcode = '42501'; end if;
  insert into fx.greeted (user_id) values (v_user) on conflict do nothing;
  if not found or not (select coalesce(is_anonymous, false) from auth.users where id = v_user) then return; end if;
  insert into fx.pins (user_id, base, quote) select v_user, base, quote from (values
    (1, 'USD', 'EUR'), (2, 'GBP', 'USD'), (3, 'USD', 'JPY'), (4, 'USD', 'EGP'), (5, 'EUR', 'GBP'), (6, 'AUD', 'NZD'), (7, 'USD', 'INR'), (8, 'EUR', 'CHF'), (9, 'GBP', 'JPY'), (10, 'USD', 'TRY')
  ) x(n, base, quote) where p_rates ? base and p_rates ? quote order by n;
  -- `drift`: how far the rate was from today's, in percent.
  insert into fx.conversions (user_id, base, quote, amount, rate, at)
  select v_user, base, quote, amount, round((p_rates ->> quote)::numeric / (p_rates ->> base)::numeric * (1 - drift / 100), 8), now() - ago from (values
    ('USD', 'EUR', 1000, 0.0, interval '20 minutes'), ('EUR', 'JPY', 500, 0.0, interval '34 minutes'), ('GBP', 'USD', 250, 0.0, interval '50 minutes'), ('USD', 'GBP', 1500, 0.0, interval '65 minutes'),
    ('EGP', 'USD', 50000, 0.4, interval '26 hours'), ('EUR', 'INR', 100, -0.7, interval '3 days'), ('AUD', 'USD', 2000, 1.3, interval '9 days'), ('CHF', 'EUR', 750, -1.1, interval '16 days')
  ) x(base, quote, amount, drift, ago) where p_rates ? base and p_rates ? quote;
  insert into fx.alerts (user_id, base, quote, target, is_above)
  select v_user, base, quote, round((p_rates ->> quote)::numeric / (p_rates ->> base)::numeric * (1 + away / 100), 4), away > 0 from (values ('USD', 'EUR', 2.5), ('GBP', 'EGP', -3.0)) x(base, quote, away) where p_rates ? base and p_rates ? quote;
end $$;
revoke execute on all functions in schema fx from public;
grant execute on function fx.start to authenticated;
