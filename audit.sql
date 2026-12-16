-- Keep historical events intact and restrict the workspace audit feed.
alter policy history on public.events using (
 (lti_private.me()).role in ('admin','superadmin')
 or ((lti_private.me()).role='compliance' and exists(select 1 from public.leads where leads.id=events.lead_id))
);
