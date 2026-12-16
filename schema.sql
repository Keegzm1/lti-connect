create table public.staff(
 id uuid primary key references auth.users,
 name text not null, role text not null check(role in ('superadmin','admin','manager','rep','finance','compliance')),
 team text not null default '', enabled boolean default true, demo boolean default false
);
create table public.packages(id uuid primary key default gen_random_uuid(), data jsonb not null);
create table public.settings(id int primary key check(id=1), company text not null);
insert into settings values(1,'Leisure Travel International');
create table public.leads(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references staff,
 finance_id uuid references staff, compliance_id uuid references staff,
 data jsonb not null, secrets jsonb not null default '{}',
 created_at timestamptz default now(), updated_at timestamptz default now(), revision int default 0
);
create table public.events(id bigint generated always as identity primary key, actor uuid, lead_id uuid, action text, happened timestamptz default now());
alter table staff enable row level security;
alter table packages enable row level security;
alter table settings enable row level security;
alter table leads enable row level security;
alter table events enable row level security;
revoke all on staff,packages,settings,leads,events from public,anon,authenticated;
grant select on staff,packages,settings,events to authenticated;
grant select(id,owner_id,finance_id,compliance_id,data,created_at,updated_at,revision) on leads to authenticated;
grant all on staff,packages,settings,leads,events to service_role;
create function public.me() returns public.staff language sql stable security definer set search_path='' as $$
 select s from public.staff s where s.id=auth.uid() and enabled
$$;
create policy directory on staff for select using (
 id=auth.uid() or (public.me()).role in ('superadmin','admin') or
 ((public.me()).role='manager' and role='rep' and team=(public.me()).team and team<>''));
create policy portfolio on leads for select using (
 case (public.me()).role
 when 'rep' then owner_id=auth.uid()
 when 'manager' then exists(select 1 from staff where id=owner_id and role='rep' and team=(public.me()).team and team<>'')
 when 'finance' then finance_id=auth.uid()
 when 'compliance' then compliance_id=auth.uid()
 else (public.me()).role in ('superadmin','admin') end);
create policy catalog on packages for select using ((public.me()).id is not null);
create policy config on settings for select using ((public.me()).id is not null);
create policy history on events for select using ((public.me()).role='superadmin' or exists(select 1 from leads where leads.id=events.lead_id));
create function public.log_change() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.events(actor,lead_id,action) values
 (nullif(current_setting('lti.actor',true),'')::uuid,
 case when tg_table_name='leads' then (to_jsonb(new)->>'id')::uuid end,
 coalesce(nullif(current_setting('lti.action',true),''),tg_op||' '||tg_table_name||' '||(to_jsonb(new)->>'id')));
 return new;
end $$;
create trigger lead_log after insert or update on leads for each row execute function log_change();
create trigger staff_log after insert or update on staff for each row execute function log_change();
create trigger package_log after insert or update on packages for each row execute function log_change();
create trigger settings_log after update on settings for each row execute function log_change();
-- Only the trusted API may submit mutations. Recheck ownership at commit time.
create function public.write_record(a uuid, op text, item jsonb) returns void language plpgsql security definer set search_path='' as $$
declare
 s public.staff; r public.leads; target public.staff; k uuid:=(item->>'id')::uuid;
begin
 perform set_config('lti.actor',coalesce(a::text,''),true);
 perform set_config('lti.action',op||' '||k::text,true);
 if a is not null then
 select * into strict s from public.staff where id=a and enabled for share;
 elsif op not in ('Access code','Access verified','Access failed','Correction requested','Payment failed','Payment cancelled','Mandate rejected','Mandate expired','Bank authentication','Meeting joined','Signed','Payment received','Mandate approved') then raise exception 'Denied';
 end if;
 if op='Configure' and s.role='superadmin' then
 update public.settings set company=item->>'company' where id=1;
 elsif op='Package' and s.role in ('admin','superadmin') then
 insert into public.packages values(k,item->'data') on conflict(id) do update set data=excluded.data;
 elsif op='Staff' and s.role in ('admin','superadmin') and k<>a then
 select * into target from public.staff where id=k for update;
 if s.role='admin' and (target.role in ('admin','superadmin') or item->>'role' in ('admin','superadmin')) then raise exception 'Denied'; end if;
 insert into public.staff(id,name,role,team,enabled) values(k,item->>'name',item->>'role',item->>'team',(item->>'enabled')::boolean)
 on conflict(id) do update set name=excluded.name,role=excluded.role,team=excluded.team,enabled=excluded.enabled;
 else
 r:=jsonb_populate_record(null::public.leads,item);
 if op in ('Created','Assigned') then
 select * into strict target from public.staff where id=r.owner_id and enabled and role='rep' for share;
 if not (s.role in ('admin','superadmin') or (s.role='manager' and target.team=s.team and s.team<>'') or (s.role='rep' and op='Created' and a=r.owner_id)) then raise exception 'Denied'; end if;
 end if;
 if op='Created' then
 insert into public.leads(id,owner_id,data) values(k,r.owner_id,r.data);
 else
 update public.leads l set owner_id=r.owner_id, finance_id=r.finance_id, compliance_id=r.compliance_id,
 data=r.data,secrets=r.secrets,updated_at=now(),revision=l.revision+1
 where l.id=k and l.revision=r.revision and (
 a is null or s.role in ('superadmin','admin') or
 (s.role='manager' and exists(select 1 from public.staff t where t.id=l.owner_id and t.role='rep' and t.team=s.team and s.team<>'')) or
 (s.role='rep' and l.owner_id=a and op<>'Assigned') or
 (s.role='finance' and l.finance_id=a and op in ('Payment request','Mandate request')));
 if not found then raise exception 'Conflict'; end if;
 end if;
 end if;
end $$;
revoke execute on function public.write_record(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.write_record(uuid,text,jsonb) to service_role;
insert into packages(data) values
('{"name":"Coastal Escape","description":"Local seaside breaks","months":12,"price":7200,"deposit":1200,"monthly":500,"terms":"12 monthly payments after deposit","benefits":"Two weekend stays","conditions":"Subject to availability","active":true}'),
('{"name":"Explorer Plus","description":"Regional getaways","months":24,"price":15600,"deposit":1200,"monthly":600,"terms":"24 monthly payments after deposit","benefits":"Four regional stays","conditions":"Excludes flights","active":true}');
create schema if not exists lti_private;
revoke all on schema lti_private from public,anon,authenticated;
alter function public.me() set schema lti_private;
revoke execute on function lti_private.me() from public,anon;
grant usage on schema lti_private to authenticated;
grant execute on function lti_private.me() to authenticated;
revoke execute on function public.log_change() from public,anon,authenticated;
