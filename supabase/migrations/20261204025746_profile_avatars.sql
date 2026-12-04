-- Personal avatars are isolated from venue files and cannot change account authority.
set local lock_timeout='5s';
set local statement_timeout='30s';
alter table public.profiles add column avatar_path text;
alter table public.profiles add constraint tk7_profile_avatar_path check(avatar_path is null or (length(avatar_path)<=100 and avatar_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.png$' and split_part(avatar_path,'/',1)=id::text));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('tk7-profile-avatars','tk7-profile-avatars',true,2097152,array['image/png']) on conflict(id) do nothing;
do $$begin if not exists(select 1 from storage.buckets where id='tk7-profile-avatars' and public and file_size_limit=2097152 and allowed_mime_types=array['image/png']) then raise exception 'Unexpected avatar bucket configuration';end if;end$$;
create policy tk7_avatar_insert on storage.objects for insert to authenticated with check(bucket_id='tk7-profile-avatars' and split_part(name,'/',1)=(select auth.uid())::text and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.png$' and exists(select 1 from public.profiles where id=(select auth.uid())));
create policy tk7_avatar_read_own on storage.objects for select to authenticated using(bucket_id='tk7-profile-avatars' and split_part(name,'/',1)=(select auth.uid())::text);
create policy tk7_avatar_delete on storage.objects for delete to authenticated using(bucket_id='tk7-profile-avatars' and split_part(name,'/',1)=(select auth.uid())::text and not exists(select 1 from public.profiles where id=(select auth.uid()) and avatar_path=name));
-- Immutable uploads: there is deliberately no UPDATE policy.
create function public.tk7_set_profile_avatar(p_path text,p_expected text) returns text language plpgsql security definer set search_path=pg_catalog,public as $$
declare current_path text;uid uuid:=auth.uid();
begin
 if uid is null then raise exception 'Sign in required';end if;
 select avatar_path into current_path from public.profiles where id=uid for update;
 if not found then raise exception 'Profile required';end if;
 if current_path is distinct from p_expected and current_path is distinct from p_path then raise exception 'Profile image changed; refresh first';end if;
 if p_path is not null and (split_part(p_path,'/',1)<>uid::text or p_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.png$' or not exists(select 1 from storage.objects where bucket_id='tk7-profile-avatars' and name=p_path)) then raise exception 'Own uploaded image required';end if;
 update public.profiles set avatar_path=p_path where id=uid;
 return p_path;
end$$;
revoke all on function public.tk7_set_profile_avatar(text,text) from public,anon,authenticated;
grant execute on function public.tk7_set_profile_avatar(text,text) to authenticated;
notify pgrst,'reload schema';
