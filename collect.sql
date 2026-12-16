alter table public.settings add column experience jsonb not null default '{}';
-- Only the existing isolated API worker may transact customer, reviewer or administrator changes.
create function lti_private.collect_request(operation text, actor uuid, payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.staff; result jsonb;
begin
 if not exists(select from lti_private.preview_worker where id=auth.uid()) then raise insufficient_privilege; end if;
 if operation='Copy' then select experience->'copy' into result from public.settings where id=1; return coalesce(result,'{}'); end if;
 if actor is not null then select * into strict s from public.staff where id=actor and enabled and demo for share; end if;
 perform set_config('lti.actor',coalesce(actor::text,''),true);
 perform set_config('lti.action',operation,true);
 if operation='Experience' and s.role in ('admin','superadmin') then
 update public.settings set experience=payload->'next' where id=1 and experience=payload->'previous';
 elsif operation in ('Document request','Document review','Document portal') then
 update public.leads l set data=payload->'data', secrets=payload->'secrets',revision=l.revision+1,updated_at=now()
 where l.id=(payload->>'id')::uuid and l.revision=(payload->>'revision')::int and
 ((actor is null and operation='Document portal') or s.role in ('admin','superadmin')
 or (operation='Document request' and ((s.role='rep' and l.owner_id=actor) or
 (s.role='manager' and s.team<>'' and exists(select from public.staff t where t.id=l.owner_id and t.role='rep' and t.team=s.team))))
 or (operation='Document review' and ((s.role='finance' and l.finance_id=actor) or (s.role='compliance' and l.compliance_id=actor))));
 else raise insufficient_privilege;
 end if;
 if not found then raise exception 'Conflict'; end if;
 return 'true'::jsonb;
end $$;
create function public.collect_request(operation text, actor uuid, payload jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select lti_private.collect_request(operation,actor,payload)
$$;
revoke all on function lti_private.collect_request(text,uuid,jsonb),public.collect_request(text,uuid,jsonb) from public,anon;
grant execute on function lti_private.collect_request(text,uuid,jsonb),public.collect_request(text,uuid,jsonb) to authenticated;
-- Protect against closure through older preview clients, too.
create function lti_private.required_documents() returns trigger language plpgsql set search_path='' as $$
begin
 if new.data->>'closed' is not null and old.data->>'closed' is null and exists(
 select from jsonb_array_elements(new.data->'documents') q,
 lateral jsonb_array_elements(q->'items') i
 where i->>'required'='true' and i->>'state' is distinct from 'Approved')
 then raise exception 'Required document approval outstanding'; end if;
 return new;
end $$;
revoke all on function lti_private.required_documents() from public,anon,authenticated;
create trigger require_document_approval before update on public.leads for each row execute function lti_private.required_documents();
