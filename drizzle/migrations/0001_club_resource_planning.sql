-- Club resource planning reuses clubs, accepted club_members, club_groups and
-- explicitly club-shared saved_courses. No memberships or customer data added.

create schema if not exists club_planning_private;
revoke all on schema club_planning_private from public, anon;
grant usage on schema club_planning_private to authenticated;

create table public.club_planning_resources (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  name text not null check(length(btrim(name)) between 1 and 100),
  kind text not null default 'hall' check(kind in ('hall','outdoor')),
  zones integer not null default 1 check(zones in (1,2,4)),
  revision integer not null default 1 check(revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id, club_id)
);
create index club_planning_resources_club on public.club_planning_resources(club_id);

create table public.club_planning_sessions (
  id uuid primary key,
  club_id uuid not null references public.clubs(id) on delete cascade,
  resource_id uuid not null,
  day date not null check(day between date '2000-01-01' and date '2100-12-31'),
  start_min integer not null check(start_min between 0 and 1435 and start_min % 5 = 0),
  end_min integer not null check(end_min between 5 and 1440 and end_min % 5 = 0),
  area_mask integer not null check(area_mask between 1 and 15),
  title text not null check(length(btrim(title)) between 1 and 120),
  note text not null default '' check(length(note) <= 1000),
  group_id uuid references public.club_groups(id) on delete set null,
  saved_course_id uuid references public.saved_courses(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  revision integer not null default 1 check(revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check(end_min > start_min and end_min - start_min <= 720),
  foreign key(resource_id, club_id) references public.club_planning_resources(id, club_id)
);
create index club_planning_sessions_week on public.club_planning_sessions(club_id, day, start_min);
create index club_planning_sessions_resource on public.club_planning_sessions(resource_id, day);

alter table public.club_planning_resources enable row level security;
alter table public.club_planning_sessions enable row level security;
-- There are deliberately no direct client table policies. All access goes
-- through the bounded RPCs below, including reads and optimistic revisions.
revoke all on public.club_planning_resources, public.club_planning_sessions from public, anon, authenticated;
grant all on public.club_planning_resources, public.club_planning_sessions to service_role;

create function club_planning_private.member(p_club uuid, p_write boolean default false)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if actor is null then raise exception 'Logga in för att öppna klubbplaneringen.' using errcode='42501'; end if;
  -- Every writer takes this same row lock before reading or changing a schedule.
  -- A second connection waits, then checks the committed schedule and revision.
  if p_write then
    perform 1 from public.clubs where id=p_club for update;
  end if;
  -- Do not let a membership revocation race a write that already passed auth.
  perform 1 from public.club_members
    where club_id=p_club and user_id=actor and status='accepted' for share;
  if not found then raise exception 'Du saknar ett godkänt medlemskap i klubben.' using errcode='42501'; end if;
  return actor;
end $$;

create function club_planning_private.check_session()
returns trigger language plpgsql volatile security definer set search_path = '' as $$
declare resource public.club_planning_resources;
begin
  if tg_op='UPDATE' and (new.id<>old.id or new.club_id<>old.club_id
    or (new.created_by is distinct from old.created_by and new.created_by is not null)) then
    raise exception 'Passets klubb och ägare kan inte bytas.' using errcode='42501';
  end if;
  -- This lock also covers writes made through a future server-side entry point.
  perform 1 from public.clubs where id=new.club_id for update;
  select * into resource from public.club_planning_resources
    where id=new.resource_id and club_id=new.club_id for share;
  if not found then raise exception 'Välj en hall eller plan som tillhör klubben.' using errcode='22023'; end if;
  if new.area_mask < 1 or new.area_mask > ((1 << resource.zones)-1) then
    raise exception 'Välj en giltig del av ytan.' using errcode='22023';
  end if;
  if new.group_id is not null then
    perform 1 from public.club_groups where id=new.group_id and club_id=new.club_id for share;
    if not found then raise exception 'Gruppen tillhör inte den här klubben.' using errcode='22023'; end if;
  end if;
  -- Keep the historical reservation editable if a course share is revoked.
  -- A new or changed link must always be shared now; reads recheck sharing.
  if new.saved_course_id is not null and
    (tg_op='INSERT' or new.saved_course_id is distinct from old.saved_course_id) then
    perform 1 from public.course_club_shares
      where course_id=new.saved_course_id and club_id=new.club_id for share;
    if not found then raise exception 'Banan måste vara delad med klubben. Välj en annan bana eller ta bort kopplingen.' using errcode='22023'; end if;
  end if;
  -- Same half-open time interval and area intersection as Aurora Plan.
  -- Adjacent times and disjoint areas remain available.
  if exists(select 1 from public.club_planning_sessions s
    where s.club_id=new.club_id and s.resource_id=new.resource_id and s.day=new.day
      and s.id<>new.id and (s.area_mask & new.area_mask)<>0
      and s.start_min<new.end_min and s.end_min>new.start_min) then
    raise exception 'Tiden krockar med ett annat pass på samma yta. Hämta veckan igen och välj en ledig tid.' using errcode='23P01';
  end if;
  if tg_op='UPDATE' then new.revision:=old.revision+1; end if;
  new.updated_at:=now();
  return new;
end $$;
create trigger club_planning_session_guard before insert or update on public.club_planning_sessions
  for each row execute function club_planning_private.check_session();

create function club_planning_private.clubs()
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare actor uuid:=auth.uid();
begin
  if actor is null then raise exception 'Logga in för att öppna klubbplaneringen.' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,
    'can_manage_resources',coalesce(c.created_by=actor,false)) order by c.name,c.id)
    from public.clubs c where exists(select 1 from public.club_members m
      where m.club_id=c.id and m.user_id=actor and m.status='accepted')),'[]'::jsonb);
end $$;

create function club_planning_private.week(p_club uuid,p_monday date)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare actor uuid; manager boolean;
begin
  actor:=club_planning_private.member(p_club);
  if p_monday is null or extract(isodow from p_monday)<>1
    or p_monday<date '2000-01-01' or p_monday>date '2100-12-25' then
    raise exception 'Välj en giltig kalendervecka.' using errcode='22023';
  end if;
  select coalesce(created_by=actor,false) into manager from public.clubs where id=p_club;
  return jsonb_build_object('week',p_monday,'can_manage_resources',manager,
    'resources',coalesce((select jsonb_agg(to_jsonb(r)-'club_id' order by r.name,r.id)
      from public.club_planning_resources r where r.club_id=p_club),'[]'::jsonb),
    'sessions',coalesce((select jsonb_agg((to_jsonb(s)-'created_by'-'club_id') || jsonb_build_object(
      'can_edit',manager or coalesce(s.created_by=actor,false),
      'group_name',g.name,'course_name',case when exists(select 1 from public.course_club_shares cs
        where cs.course_id=s.saved_course_id and cs.club_id=p_club) then c.name else null end)
      order by s.day,s.start_min,s.id)
      from public.club_planning_sessions s
      left join public.club_groups g on g.id=s.group_id and g.club_id=p_club
      left join public.saved_courses c on c.id=s.saved_course_id
      where s.club_id=p_club and s.day>=p_monday and s.day<p_monday+7),'[]'::jsonb),
    'groups',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'name',g.name) order by g.name,g.id)
      from public.club_groups g where g.club_id=p_club),'[]'::jsonb),
    'courses',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name) order by c.name,c.id)
      from public.saved_courses c where exists(select 1 from public.course_club_shares cs
        where cs.course_id=c.id and cs.club_id=p_club)),'[]'::jsonb));
end $$;

create function club_planning_private.course(p_club uuid,p_course uuid)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare result jsonb;
begin
  perform club_planning_private.member(p_club);
  select jsonb_build_object('id',c.id,'name',c.name,'course_data',c.course_data) into result
    from public.saved_courses c where c.id=p_course and exists(select 1 from public.course_club_shares cs
      where cs.course_id=c.id and cs.club_id=p_club);
  if result is null then raise exception 'Banan delas inte längre med klubben.' using errcode='42501'; end if;
  if octet_length(result::text)>1000000 then raise exception 'Banan är för stor för att öppnas här.' using errcode='22023'; end if;
  return result;
end $$;

create function club_planning_private.command(p_club uuid,p_action text,p_id uuid,p_revision integer,p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare actor uuid; manager boolean; resource public.club_planning_resources;
  previous public.club_planning_sessions; candidate public.club_planning_sessions; result uuid;
begin
  actor:=club_planning_private.member(p_club,true);
  select coalesce(created_by=actor,false) into manager from public.clubs where id=p_club;
  if p_action is null or p_id is null or p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>8000 then
    raise exception 'Uppgifterna kunde inte läsas. Försök igen.' using errcode='22023';
  end if;
  if p_action in ('create_resource','update_resource','delete_resource') then
    if not manager then raise exception 'Bara klubbansvarig kan ändra hallar och planer.' using errcode='42501'; end if;
    select * into resource from public.club_planning_resources where id=p_id and club_id=p_club;
    if p_action='create_resource' then
      if found then
        if resource.name=btrim(p_data->>'name') and resource.kind=p_data->>'kind'
          and resource.zones=(p_data->>'zones')::integer then
          return jsonb_build_object('id',resource.id,'revision',resource.revision);
        end if;
        raise exception 'Ytan finns redan. Hämta veckan igen.' using errcode='40001';
      end if;
      if (select count(*) from public.club_planning_resources where club_id=p_club)>=40 then
        raise exception 'Klubben kan ha högst 40 hallar och planer.' using errcode='22023';
      end if;
      insert into public.club_planning_resources(id,club_id,name,kind,zones)
        values(p_id,p_club,btrim(p_data->>'name'),p_data->>'kind',(p_data->>'zones')::integer)
        returning * into resource;
    else
      if not found then raise exception 'Ytan kunde inte hittas.' using errcode='42501'; end if;
      if p_revision is distinct from resource.revision then
        raise exception 'Ytan har ändrats av någon annan. Hämta veckan igen innan du sparar.' using errcode='40001';
      end if;
      if p_action='delete_resource' then
        if exists(select 1 from public.club_planning_sessions where resource_id=p_id) then
          raise exception 'Ytan har sparade pass och kan inte tas bort.' using errcode='22023';
        end if;
        delete from public.club_planning_resources where id=p_id;
        return jsonb_build_object('id',p_id,'deleted',true);
      end if;
      if (p_data->>'zones')::integer is distinct from resource.zones
        and exists(select 1 from public.club_planning_sessions where resource_id=p_id) then
        raise exception 'Indelningen kan inte ändras så länge ytan har sparade pass.' using errcode='22023';
      end if;
      update public.club_planning_resources set name=btrim(p_data->>'name'),kind=p_data->>'kind',
        zones=(p_data->>'zones')::integer,revision=revision+1,updated_at=now()
        where id=p_id returning * into resource;
    end if;
    return jsonb_build_object('id',resource.id,'revision',resource.revision);
  end if;
  if p_action not in ('create_session','update_session','delete_session') then
    raise exception 'Åtgärden finns inte.' using errcode='22023';
  end if;
  select * into previous from public.club_planning_sessions where id=p_id and club_id=p_club;
  if p_action<>'create_session' then
    if not found or not (manager or coalesce(previous.created_by=actor,false)) then
      raise exception 'Du får bara ändra dina egna pass.' using errcode='42501';
    end if;
    if p_revision is distinct from previous.revision then
      raise exception 'Passet har ändrats av någon annan. Hämta veckan igen innan du sparar.' using errcode='40001';
    end if;
    if p_action='delete_session' then
      delete from public.club_planning_sessions where id=p_id;
      return jsonb_build_object('id',p_id,'deleted',true);
    end if;
  end if;
  candidate.resource_id:=(p_data->>'resource_id')::uuid;
  candidate.day:=(p_data->>'day')::date;
  candidate.start_min:=(p_data->>'start_min')::integer;
  candidate.end_min:=(p_data->>'end_min')::integer;
  candidate.area_mask:=(p_data->>'area_mask')::integer;
  candidate.title:=btrim(p_data->>'title');
  candidate.note:=coalesce(btrim(p_data->>'note'),'');
  candidate.group_id:=nullif(p_data->>'group_id','')::uuid;
  candidate.saved_course_id:=nullif(p_data->>'saved_course_id','')::uuid;
  if (select count(*) from public.club_planning_sessions where club_id=p_club and day=candidate.day and id<>p_id)>=200 then
    raise exception 'Klubben kan ha högst 200 pass per dag.' using errcode='22023';
  end if;
  if p_action='create_session' then
    if previous.id is not null then
      if previous.created_by=actor and previous.resource_id=candidate.resource_id
        and previous.day=candidate.day and previous.start_min=candidate.start_min and previous.end_min=candidate.end_min
        and previous.area_mask=candidate.area_mask and previous.title=candidate.title and previous.note=candidate.note
        and previous.group_id is not distinct from candidate.group_id
        and previous.saved_course_id is not distinct from candidate.saved_course_id then
        return jsonb_build_object('id',previous.id,'revision',previous.revision);
      end if;
      raise exception 'Passet finns redan. Hämta veckan igen.' using errcode='40001';
    end if;
    insert into public.club_planning_sessions(id,club_id,resource_id,day,start_min,end_min,area_mask,title,note,group_id,saved_course_id,created_by)
      values(p_id,p_club,candidate.resource_id,candidate.day,candidate.start_min,candidate.end_min,
        candidate.area_mask,candidate.title,candidate.note,candidate.group_id,candidate.saved_course_id,actor)
      returning * into candidate;
  else
    update public.club_planning_sessions set resource_id=candidate.resource_id,day=candidate.day,
      start_min=candidate.start_min,end_min=candidate.end_min,area_mask=candidate.area_mask,
      title=candidate.title,note=candidate.note,group_id=candidate.group_id,saved_course_id=candidate.saved_course_id
      where id=p_id returning * into candidate;
  end if;
  result:=candidate.id;
  return jsonb_build_object('id',result,'revision',candidate.revision);
end $$;

-- Personal data export remains available to the author after club membership
-- ends. It never includes another member's reservations or private course data.
create function club_planning_private.export_own(p_after uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Logga in först.' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(s)-'created_by' order by s.id) from
    (select * from public.club_planning_sessions where created_by=auth.uid()
      and (p_after is null or id>p_after) order by id limit 200) s),'[]'::jsonb);
end $$;

revoke all on all functions in schema club_planning_private from public,anon,authenticated;
grant execute on function club_planning_private.clubs(),club_planning_private.week(uuid,date),
  club_planning_private.course(uuid,uuid),club_planning_private.command(uuid,text,uuid,integer,jsonb),
  club_planning_private.export_own(uuid) to authenticated;

create function public.club_planning_clubs() returns jsonb
language sql volatile security invoker set search_path='' as $$ select club_planning_private.clubs() $$;
create function public.club_planning_week(p_club uuid,p_monday date) returns jsonb
language sql volatile security invoker set search_path='' as $$ select club_planning_private.week(p_club,p_monday) $$;
create function public.club_planning_course(p_club uuid,p_course uuid) returns jsonb
language sql volatile security invoker set search_path='' as $$ select club_planning_private.course(p_club,p_course) $$;
create function public.club_planning_command(p_club uuid,p_action text,p_id uuid,p_revision integer default null,p_data jsonb default '{}') returns jsonb
language sql volatile security invoker set search_path='' as $$ select club_planning_private.command(p_club,p_action,p_id,p_revision,p_data) $$;
create function public.club_planning_export(p_after uuid default null) returns jsonb
language sql volatile security invoker set search_path='' as $$ select club_planning_private.export_own(p_after) $$;
revoke all on function public.club_planning_clubs(),public.club_planning_week(uuid,date),
  public.club_planning_course(uuid,uuid),public.club_planning_command(uuid,text,uuid,integer,jsonb),
  public.club_planning_export(uuid) from public,anon;
grant execute on function public.club_planning_clubs(),public.club_planning_week(uuid,date),
  public.club_planning_course(uuid,uuid),public.club_planning_command(uuid,text,uuid,integer,jsonb),
  public.club_planning_export(uuid) to authenticated;
