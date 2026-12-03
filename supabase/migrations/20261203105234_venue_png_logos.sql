-- Public PNG logos; only the active organization owner/platform admin can write them.
set local lock_timeout='5s';
set local statement_timeout='30s';
alter table public.tk7_venues add column logo_path text;
alter table public.tk7_venues add constraint tk7_venue_logo_path_valid check(
 logo_path is null or (length(logo_path)<=200 and logo_path ~ '^[a-z][a-z0-9-]{0,63}/[a-z][a-z0-9-]{0,63}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$'
 and split_part(logo_path,'/',1)=organization_id and split_part(logo_path,'/',2)=id));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('tk7-venue-logos','tk7-venue-logos',true,2097152,array['image/png']) on conflict(id) do nothing;
do $$begin
 if not exists(select 1 from storage.buckets where id='tk7-venue-logos' and public and file_size_limit=2097152 and allowed_mime_types=array['image/png']) then raise exception 'Unexpected logo bucket configuration';end if;
end$$;
create function tk7_private.can_write_venue_logo(p_path text) returns boolean language sql stable security definer set search_path=pg_catalog,public,tk7_private as $$
 select auth.uid() is not null and p_path ~ '^[a-z][a-z0-9-]{0,63}/[a-z][a-z0-9-]{0,63}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$'
 and (public.is_superadmin() or (tk7_private.owns_organization(split_part(p_path,'/',1)) and tk7_private.organization_active(split_part(p_path,'/',1))))
 and not exists(select 1 from public.tk7_venues v where v.id=split_part(p_path,'/',2) and v.organization_id<>split_part(p_path,'/',1))
$$;
create function tk7_private.can_delete_venue_logo(p_path text) returns boolean language sql stable security definer set search_path=pg_catalog,public,tk7_private as $$
 select tk7_private.can_write_venue_logo(p_path) and not exists(select 1 from public.tk7_venues where logo_path=p_path)
$$;
revoke all on function tk7_private.can_write_venue_logo(text),tk7_private.can_delete_venue_logo(text) from public,anon,authenticated,service_role;
-- Boolean predicates needed by Storage RLS only. No internal ownership helpers are exposed.
grant execute on function tk7_private.can_write_venue_logo(text),tk7_private.can_delete_venue_logo(text) to authenticated;
create policy tk7_venue_logo_insert on storage.objects for insert to authenticated
 with check(bucket_id='tk7-venue-logos' and tk7_private.can_write_venue_logo(name));
create policy tk7_venue_logo_owner_read on storage.objects for select to authenticated
 using(bucket_id='tk7-venue-logos' and tk7_private.can_write_venue_logo(name));
create policy tk7_venue_logo_delete on storage.objects for delete to authenticated
 using(bucket_id='tk7-venue-logos' and tk7_private.can_delete_venue_logo(name));
-- No UPDATE policy: every upload uses an immutable UUID path rather than overwriting.
create function public.tk7_save_owned_venue(p_org text,p_id text,p_name text,p_map_url text,p_start_time time,p_minutes integer,p_visible boolean,p_primary boolean,p_teams text[],p_template uuid,p_version timestamptz,p_logo_path text)
 returns jsonb language plpgsql security definer set search_path=pg_catalog,public,tk7_private as $$
declare previous public.tk7_venues;result jsonb;
begin
 if auth.uid() is null or not(public.is_superadmin() or (tk7_private.owns_organization(p_org) and tk7_private.organization_active(p_org))) then raise exception 'Owner required';end if;
 -- Serialize with venue settings/subscription changes in the existing writer.
 perform 1 from public.tk7_organizations where id=p_org for update;
 select * into previous from public.tk7_venues where id=p_id for update;
 if found and previous.organization_id<>p_org then raise exception 'Venue access denied';end if;
 if found and previous.updated_at is distinct from p_version and not(p_version is null and previous.logo_path is not distinct from p_logo_path) then raise exception 'Venue changed; refresh first';end if;
 if p_logo_path is not null then
  if not tk7_private.can_write_venue_logo(p_logo_path) or split_part(p_logo_path,'/',1)<>p_org or split_part(p_logo_path,'/',2)<>p_id
   or not exists(select 1 from storage.objects where bucket_id='tk7-venue-logos' and name=p_logo_path) then raise exception 'Uploaded PNG logo required';end if;
 end if;
 result:=public.tk7_save_owned_venue(p_org,p_id,p_name,p_map_url,p_start_time,p_minutes,p_visible,p_primary,p_teams,p_template,p_version);
 update public.tk7_venues set logo_path=p_logo_path,updated_at=clock_timestamp() where id=p_id and organization_id=p_org and logo_path is distinct from p_logo_path;
 return (select to_jsonb(v) from public.tk7_venues v where id=p_id and organization_id=p_org);
end$$;
revoke all on function public.tk7_save_owned_venue(text,text,text,text,time,integer,boolean,boolean,text[],uuid,timestamptz,text) from public,anon,authenticated;
grant execute on function public.tk7_save_owned_venue(text,text,text,text,time,integer,boolean,boolean,text[],uuid,timestamptz,text) to authenticated;
notify pgrst,'reload schema';
