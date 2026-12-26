create table if not exists public.days(
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 day date not null,
 income numeric(12,2) not null default 0 check(income>=0),
 fuel numeric(12,2) not null default 0 check(fuel>=0),
 other numeric(12,2) not null default 0 check(other>=0),
 note text not null default '',
 deleted boolean not null default false,
 primary key(user_id,day));
create table if not exists public.monthly_costs(
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 month text not null,
 epf numeric(12,2) not null default 0,
 loan numeric(12,2) not null default 0,
 home numeric(12,2) not null default 0,
 personal numeric(12,2) not null default 0,
 reserve numeric(5,2) not null default 10,
 primary key(user_id,month));
alter table public.days enable row level security;
alter table public.monthly_costs enable row level security;
create policy "own days" on public.days for all to authenticated
 using(auth.uid()=user_id) with check(auth.uid()=user_id);
create policy "own costs" on public.monthly_costs for all to authenticated
 using(auth.uid()=user_id) with check(auth.uid()=user_id);
grant select,insert,update,delete on public.days,public.monthly_costs to authenticated;
