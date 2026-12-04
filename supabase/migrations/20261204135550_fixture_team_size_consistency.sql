-- One immutable capacity per venue/date, regardless of which is created first.
create or replace function tk7_private.session_team_size() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if TG_OP='INSERT' then
  perform pg_advisory_xact_lock(hashtextextended('tk7-team-size:'||new.venue_id||':'||new.match_date::text,0));
  select case when d.match_date is not null then
    case when coalesce(d.settings->>'playersPerTeam','7') ~ '^(4|5|6|7|8|9|10|11)$' then coalesce(d.settings->>'playersPerTeam','7')::integer else 7 end
   else v.team_size end into new.team_size
  from public.tk7_venues v left join public.match_days d on d.venue_id=v.id and d.match_date=new.match_date where v.id=new.venue_id;
 elsif new.team_size is distinct from old.team_size then raise exception 'Session team size cannot change';
 end if;return new;
end$$;
revoke all on function tk7_private.session_team_size() from public,anon,authenticated;

create or replace function tk7_private.fixture_team_size() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare capacity integer;
begin
 if TG_OP='UPDATE' then
  capacity:=case when coalesce(old.settings->>'playersPerTeam','7') ~ '^(4|5|6|7|8|9|10|11)$' then coalesce(old.settings->>'playersPerTeam','7')::integer else 7 end;
 else
  perform pg_advisory_xact_lock(hashtextextended('tk7-team-size:'||new.venue_id||':'||new.match_date::text,0));
  select s.team_size into capacity from public.tk7_signup_sessions s
   join public.tk7_venues v on v.id=s.venue_id
   join public.tk7_line_settings c on c.id
   where s.venue_id=new.venue_id and s.match_date=new.match_date
    and s.group_id=case when v.organization_id='tk7' then c.group_id else 'tenant:'||v.organization_id end
    and s.environment=case when v.organization_id='tk7' then c.environment else 'production' end
   limit 1;
  if capacity is null then select v.team_size into capacity from public.tk7_venues v where v.id=new.venue_id;end if;
 end if;
 if capacity is null or capacity not between 4 and 11 then raise exception 'Invalid fixture capacity';end if;
 if new.settings is not null and jsonb_typeof(new.settings)<>'object' then raise exception 'Invalid fixture settings';end if;
 new.settings:=jsonb_set(coalesce(new.settings,'{}'::jsonb),'{playersPerTeam}',to_jsonb(capacity),true);
 return new;
end$$;
revoke all on function tk7_private.fixture_team_size() from public,anon,authenticated;
create trigger tk7_fixture_team_size before insert or update of settings on public.match_days
 for each row execute function tk7_private.fixture_team_size();

