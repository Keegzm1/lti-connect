create or replace function public.write_record(a uuid, op text, item jsonb) returns void language plpgsql security definer set search_path='' as $$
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
create or replace function lti_private.preview_request(operation text, actor uuid, payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item jsonb;
begin
 if not exists (select 1 from lti_private.preview_worker where id=auth.uid()) then
   raise insufficient_privilege;
 end if;
 if operation='Read' then
   select to_jsonb(l) into item from public.leads l where l.id=(payload->>'id')::uuid;
   return item;
 end if;
 if operation not in ('Draft','Prepare','Cancel','Replace','Generate pack','Send pack','Meeting invitation','Meeting reminder','Communication','Access code','Access verified','Access failed','Correction requested','Payment failed','Payment cancelled','Mandate rejected','Mandate expired','Bank authentication','Meeting joined','Created','Edited','Assigned','Configure','Staff','Package','Send code','Failed verification','Verified via Email','Verified via SMS','Consultation','Issue','Resend','Payment request','Mandate request','Signed','Mandate approved','Payment received') then
   raise insufficient_privilege;
 end if;
 if actor is not null and not exists(select 1 from public.staff where id=actor and demo and enabled) then
   raise insufficient_privilege;
 end if;
 if operation='Staff' and not exists(select 1 from public.staff where id=(payload->>'id')::uuid and demo) then
   raise insufficient_privilege;
 end if;
 perform public.write_record(actor,operation,payload);
 return 'true'::jsonb;
end $$;
