-- Existing policies allow a person to INSERT their own member row and UPDATE
-- it. RLS alone therefore did not protect role/status from self-approval. Keep
-- those policies/normal admin flows, but enforce the sensitive transitions here.
create schema if not exists club_membership_private;
revoke all on schema club_membership_private from public,anon,authenticated;

create function club_membership_private.maintenance()
returns boolean language sql stable security definer set search_path='' as $$
  select current_setting('role',true) in ('service_role','postgres','supabase_admin','supabase_auth_admin')
    or (current_setting('role',true)='none' and (session_user in ('postgres','supabase_admin','supabase_auth_admin') or exists(
      select 1 from pg_catalog.pg_roles where rolname=session_user and rolsuper)))
$$;

create function club_membership_private.guard_member()
returns trigger language plpgsql volatile security definer set search_path='' as $$
declare actor uuid:=auth.uid(); club uuid; manager boolean;
begin
  if club_membership_private.maintenance() then
    if tg_op='DELETE' then return old; else return new; end if;
  end if;
  if actor is null then raise exception 'Logga in för att hantera medlemskap.' using errcode='42501'; end if;
  if tg_op='DELETE' then club:=old.club_id; else club:=new.club_id; end if;
  if tg_op='UPDATE' and (new.id is distinct from old.id or new.club_id is distinct from old.club_id
    or new.user_id is distinct from old.user_id or new.joined_at is distinct from old.joined_at) then
    raise exception 'Medlemskapets identitet kan inte ändras.' using errcode='42501';
  end if;
  -- Cascading deletion follows the already-authorized deletion of its parent.
  if tg_op='DELETE' and not exists(select 1 from public.clubs where id=club) then return old; end if;
  select coalesce(created_by=actor,false) into manager from public.clubs where id=club;
  manager:=coalesce(manager,false);
  if not manager then
    -- Keep legitimately delegated admins. Lock the approval row while granting
    -- privileges, so a concurrent revocation cannot be ignored.
    perform 1 from public.club_members where club_id=club and user_id=actor
      and role='admin' and status='accepted' for share;
    manager:=found;
  end if;
  if tg_op='DELETE' then
    if manager or old.user_id=actor then return old; end if;
  elsif manager then
    return new;
  elsif tg_op='INSERT' then
    if new.user_id=actor and new.role='member' and new.status='pending' then return new; end if;
  elsif new.user_id=actor and new.role is not distinct from old.role
    and new.status is not distinct from old.status then
    return new;
  end if;
  raise exception 'Bara en godkänd klubbadministratör kan ändra roll eller godkänna medlemskap.' using errcode='42501';
end $$;

create function club_membership_private.guard_club_owner()
returns trigger language plpgsql volatile security definer set search_path='' as $$
begin
  if club_membership_private.maintenance() then return new; end if;
  if auth.uid() is null then raise exception 'Logga in för att hantera klubben.' using errcode='42501'; end if;
  if tg_op='INSERT' and new.created_by is distinct from auth.uid() then
    raise exception 'Klubben måste skapas av det inloggade kontot.' using errcode='42501';
  end if;
  if tg_op='UPDATE' and (new.id is distinct from old.id or new.created_by is distinct from old.created_by
    or new.created_at is distinct from old.created_at) then
    raise exception 'Klubbens identitet och skapare kan inte ändras av klienten.' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on all functions in schema club_membership_private from public,anon,authenticated;
create trigger guard_club_membership before insert or update or delete on public.club_members
  for each row execute function club_membership_private.guard_member();
create trigger guard_club_owner before insert or update on public.clubs
  for each row execute function club_membership_private.guard_club_owner();
