-- Run only in the isolated demo database, after schema.sql
create table lti_private.preview_worker (
 id uuid primary key references auth.users(id) on delete cascade
);
revoke all on lti_private.preview_worker from public, anon, authenticated;
create function lti_private.preview_request(operation text, actor uuid, payload jsonb)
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
create function public.preview_request(operation text, actor uuid, payload jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select lti_private.preview_request(operation,actor,payload)
$$;
revoke all on function lti_private.preview_request(text,uuid,jsonb),public.preview_request(text,uuid,jsonb) from public,anon;
grant execute on function lti_private.preview_request(text,uuid,jsonb),public.preview_request(text,uuid,jsonb) to authenticated;
