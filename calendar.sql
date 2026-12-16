-- Scope meeting-only invitations separately from full lead access.
create or replace function lti_private.calendar_scope() returns jsonb
language sql stable security definer set search_path='' as $$
 with viewer as (select * from public.staff where id=auth.uid() and enabled),
 directory as (
 select s.id,s.name,s.team,s.role,s.enabled
 from public.staff s,viewer v
 where s.role in ('manager','rep') and
 (v.role in ('admin','superadmin') or
 (v.role in ('rep','manager') and v.team<>'' and s.team=v.team))
 ),
 hosted as (
 select l.id,l.owner_id,l.data->>'name' as customer,l.data->>'verified' as verified,
  m - 'notes' - 'summary' - 'followup' - 'attached' - 'changes' as meeting
 from viewer v join public.leads l on l.owner_id<>v.id
 join public.staff o on o.id=l.owner_id and o.team=v.team and o.role='rep',
 lateral jsonb_array_elements(l.data->'consultations') m
 where v.role='rep' and v.team<>'' and m->>'host'=v.id::text
 )
 select jsonb_build_object('directory',coalesce((select jsonb_agg(directory) from directory),'[]'),
 'hosted',coalesce((select jsonb_agg(hosted) from hosted),'[]'))
$$;
create or replace function public.calendar_scope() returns jsonb
language sql stable security invoker set search_path='' as $$ select lti_private.calendar_scope() $$;
revoke execute on function public.calendar_scope(),lti_private.calendar_scope() from public,anon;
grant execute on function public.calendar_scope(),lti_private.calendar_scope() to authenticated;

-- Check only new or moved time slots. Existing demo overlaps remain visible
-- until rescheduled, and never block unrelated edits or cancellation.
create or replace function lti_private.check_slots() returns trigger
language plpgsql security definer set search_path='' as $$
declare m jsonb; previous jsonb; host_id uuid; begins timestamptz; ends timestamptz;
begin
 if tg_op='UPDATE' and new.owner_id=old.owner_id and
   new.data->'consultations' is not distinct from old.data->'consultations' then return new; end if;
 perform pg_advisory_xact_lock(780021);
 for m in select * from jsonb_array_elements(new.data->'consultations') loop
  if m->>'outcome' <> 'Scheduled' then continue; end if;
  if tg_op='UPDATE' and old.owner_id=new.owner_id then
   select x into previous from jsonb_array_elements(old.data->'consultations') x where x->>'id'=m->>'id';
   if previous->>'outcome'='Scheduled' and previous->>'when'=m->>'when'
     and previous->>'host' is not distinct from m->>'host'
     and previous->>'duration' is not distinct from m->>'duration' then continue; end if;
  end if;
  host_id:=coalesce((m->>'host')::uuid,new.owner_id);
  if not exists(select 1 from public.staff h join public.staff o on h.team=o.team
    where h.id=host_id and o.id=new.owner_id and h.enabled and h.role='rep') then
    raise exception 'invalid meeting host';
  end if;
  begins:=(m->>'when')::timestamptz;
  ends:=begins+make_interval(mins=>coalesce((m->>'duration')::integer,30));
  if exists (
    select 1 from (
      select owner_id,data from public.leads where id<>new.id
      union all select new.owner_id,new.data
    ) l, lateral jsonb_array_elements(l.data->'consultations') x
    where x->>'outcome'='Scheduled' and x->>'id' is distinct from m->>'id'
    and coalesce((x->>'host')::uuid,l.owner_id)=host_id
    and (x->>'when')::timestamptz<ends
    and (x->>'when')::timestamptz+make_interval(mins=>coalesce((x->>'duration')::integer,30))>begins
  ) then raise exception 'meeting conflict'; end if;
 end loop;
 return new;
end $$;
revoke execute on function lti_private.check_slots() from public,anon,authenticated;
drop trigger if exists calendar_slots on public.leads;
create trigger calendar_slots before insert or update on public.leads for each row execute function lti_private.check_slots();
