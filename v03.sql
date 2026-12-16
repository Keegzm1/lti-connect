-- New lead checks run inside the write transaction. Never return another portfolio's details.
create or replace function lti_private.lead_phone(v text) returns text language sql immutable set search_path='' as $$
 select nullif(regexp_replace(regexp_replace(regexp_replace(v,'[^0-9]','','g'),'^00',''),'^0([0-9]{9})$','27\1'),'')
$$;
create or replace function lti_private.check_lead() returns trigger language plpgsql security definer set search_path='' as $$
declare d jsonb:=new.data; candidate record; exact_match boolean; can_review boolean; possible_match boolean;
begin
 perform pg_advisory_xact_lock(hashtext('lti-demo-new-lead'));
 select role in ('admin','superadmin','manager') and enabled into can_review from public.staff where id=nullif(current_setting('lti.actor',true),'')::uuid;
 for candidate in select id,data as x from public.leads loop
 exact_match:=lower(candidate.x->>'email')=lower(d->>'email')
 or array[lti_private.lead_phone(candidate.x->>'mobile'),lti_private.lead_phone(candidate.x->>'alternative')] && array[lti_private.lead_phone(d->>'mobile'),lti_private.lead_phone(d->>'alternative')]
 or candidate.x->>'identityKey'=d->>'identityKey' or candidate.x->>'passportKey'=d->>'passportKey';
 possible_match:=length(trim(d->>'address'))>0 and regexp_replace(lower(candidate.x->>'name'),'[^[:alnum:]]','','g')=regexp_replace(lower(d->>'name'),'[^[:alnum:]]','','g')
 and regexp_replace(lower(candidate.x->>'address'),'[^[:alnum:]]','','g')=regexp_replace(lower(d->>'address'),'[^[:alnum:]]','','g');
 if exact_match then raise exception 'duplicate contact'; end if;
 if possible_match and not coalesce(can_review and d->>'reviewed'='yes',false) then raise exception 'duplicate review'; end if;
 end loop;
 return new;
end $$;
revoke all on function lti_private.check_lead(),lti_private.lead_phone(text) from public,anon,authenticated;
create trigger check_duplicate_leads before insert on public.leads for each row execute function lti_private.check_lead();
