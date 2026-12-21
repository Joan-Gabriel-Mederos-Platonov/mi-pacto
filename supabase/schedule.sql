-- Optional proactive settlement with Supabase Cron enabled.
select cron.schedule('mi-pacto-semanas','*/15 * * * *',$$
 select pact_private.close_weeks(p.user_id) from public.profiles p
 where coalesce((select max(w.id)+7 from public.weeks w where w.user_id=p.user_id),p.since)
 < date_trunc('week',now() at time zone p.zone)::date;
$$);
