-- One-time fictional fixture for the existing isolated V0.2 demo.
-- Execute before calendar.sql in the same transaction. Never reseed users.
do $$
declare r record; k int; idx int; host uuid; t timestamptz; state text; m jsonb;
 base timestamptz:=(date_trunc('day',now() at time zone 'Africa/Johannesburg') + interval '9 hours') at time zone 'Africa/Johannesburg';
begin
 if exists(select 1 from public.leads l, lateral jsonb_array_elements(l.data->'consultations') x where x->>'fixture'='calendar02') then return; end if;
 if (select count(*) from public.staff where role='rep' and enabled and demo)<>5 then raise exception 'Expected five seeded representatives'; end if;
 perform set_config('lti.action','Calendar setup',true);
 update public.leads l set data=jsonb_set(data,'{consultations}',(
   select jsonb_agg(jsonb_build_object('id',gen_random_uuid(),'host',l.owner_id,'duration',30,'type','Consultation','platform','LTI Room','confirmation','Pending')||x order by pos)
   from jsonb_array_elements(data->'consultations') with ordinality as ms(x,pos)
 )),revision=revision+1,updated_at=now()
 where jsonb_array_length(data->'consultations')>0;
 for r in select s.id,s.team,array_agg(l.id order by (l.data->'contract'->>'signed') nulls last,l.id) customers,
   row_number() over(order by s.name)::int n from public.staff s join public.leads l on l.owner_id=s.id
   where s.role='rep' and s.enabled and s.demo group by s.id loop
  for k in 1..7 loop
   idx:=1+((k-1)%array_length(r.customers,1));
   host:=r.id;
   if k=7 then select id into host from public.staff where team=r.team and id<>r.id and role='rep' and demo and enabled order by name limit 1; end if;
   t:=base+make_interval(days=>(array[-7,-2,-1,0,0,2,5])[k],mins=>(array[0,90,45,30,180,60,r.n*60])[k]);
   if r.n=1 and k=5 then t:=base+interval '40 minutes'; end if;
   state:=(array['Completed','No-show','Cancelled','Scheduled','Scheduled','Scheduled','Scheduled'])[k];
   m:=jsonb_build_object('id',gen_random_uuid(),'fixture','calendar02','when',t,'recorded',now(),
   'duration',case when k=4 then 45 else 30 end,'outcome',state,'host',host,
   'type',(array['Consultation','Discovery','Follow-up','Discovery','Membership review','Follow-up','Consultation'])[k],
   'platform',(array['LTI Room','Teams','Zoom','Google Meet','LTI Room','Zoom','Teams'])[k],
   'confirmation',case when k in (1,4,6) then 'Confirmed' else 'Pending' end,
   'consent',k=1,'attached',k=1,'notes',(array['Reviewed membership options.','Customer did not attend.','Customer postponed the call.','Discuss holiday preferences.','Compare package benefits.','Check the revised travel dates.','Cover for a colleague.'])[k],
   'summary',case when k=1 then 'Reviewed travel preferences, benefits and payment options.' else '' end,
   'changes',case when k=6 then jsonb_build_array(jsonb_build_object('action','Rescheduled','from',t-interval '1 day','at',now()))
    when k=7 then jsonb_build_array(jsonb_build_object('action','Transferred','previousHost',r.id,'at',now())) else '[]'::jsonb end);
   update public.leads set data=jsonb_set(data,'{consultations}',(data->'consultations')||jsonb_build_array(m)),revision=revision+1,updated_at=now() where id=r.customers[idx];
  end loop;
 end loop;
end $$;
