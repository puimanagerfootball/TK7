-- Only active owners/platform admins may delete an empty, non-primary venue.
-- Existing fixture/session foreign keys are a second guard against concurrent writes.
create function public.tk7_delete_empty_venue(p_org text,p_venue text,p_version timestamptz)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,tk7_private as $$
declare org public.tk7_organizations;prior public.tk7_venues;
begin
 select * into org from public.tk7_organizations where id=p_org for update;
 if not found or auth.uid() is null or not(public.is_superadmin() or (tk7_private.owns_organization(p_org) and tk7_private.organization_active(p_org))) then raise exception 'Owner required';end if;
 select * into prior from public.tk7_venues where id=p_venue for update;
 if not found then return jsonb_build_object('deleted',true);end if;
 if prior.organization_id<>p_org then raise exception 'Venue access denied';end if;
 if prior.is_primary or prior.id='tk7' then raise exception 'Primary venue cannot be deleted';end if;
 if p_version is null or prior.updated_at is distinct from p_version then raise exception 'Venue changed; refresh first';end if;
 if exists(select 1 from public.match_days where venue_id=p_venue) or exists(select 1 from public.tk7_signup_sessions where venue_id=p_venue) then raise exception 'Venue has history';end if;
 begin
  delete from public.tk7_venues where id=p_venue and organization_id=p_org;
 exception when foreign_key_violation then raise exception 'Venue has history';
 end;
 return jsonb_build_object('deleted',true);
end$$;
revoke all on function public.tk7_delete_empty_venue(text,text,timestamptz) from public,anon;
grant execute on function public.tk7_delete_empty_venue(text,text,timestamptz) to authenticated;

