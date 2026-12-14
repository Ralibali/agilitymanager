import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

export const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
// Minimal prerequisite schema from the existing generated Database types. All
// objects/data live in this disposable database; never connect this to Supabase.
export const prerequisites = `
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema public,auth to anon,authenticated,service_role;
create table public.clubs(id uuid primary key,name text not null,created_by uuid references auth.users,created_at timestamptz not null default now());
create table public.club_members(id uuid primary key,club_id uuid references clubs,user_id uuid references auth.users,status text not null default 'pending' check(status in ('pending','accepted','rejected')),role text not null default 'member' check(role in ('admin','member')),joined_at timestamptz not null default now());
create table public.club_groups(id uuid primary key,club_id uuid references clubs,name text);
create table public.saved_courses(id uuid primary key,user_id uuid references auth.users,name text,course_data jsonb);
create table public.course_club_shares(id uuid primary key,course_id uuid references saved_courses on delete cascade,club_id uuid references clubs);
insert into auth.users values('${id(1)}'),('${id(2)}'),('${id(3)}'),('${id(4)}');
insert into clubs values('${id(11)}','Testklubb A','${id(1)}'),('${id(12)}','Testklubb B','${id(3)}');
insert into club_members values
 ('${id(101)}','${id(11)}','${id(1)}','accepted','admin'),
 ('${id(102)}','${id(11)}','${id(2)}','accepted','member'),
 ('${id(103)}','${id(12)}','${id(3)}','accepted','admin'),
 ('${id(104)}','${id(11)}','${id(4)}','pending','member');
insert into club_groups values('${id(21)}','${id(11)}','Tisdagsgruppen'),('${id(22)}','${id(12)}','Grupp B');
insert into saved_courses values
 ('${id(31)}','${id(1)}','Delad testbana','{"version":2,"name":"Delad testbana","sport":"agility","arenaWidthM":30,"arenaHeightM":20,"sizeClass":"L","obstacles":[{"id":"hop","type":"jump","x":5,"y":5,"rotation":0}]}'),
 ('${id(32)}','${id(3)}','Privat bana','{}');
insert into course_club_shares values('${id(41)}','${id(31)}','${id(11)}');
`;
export const membershipMigration = readFileSync(new URL('../../supabase/migrations/20261214211000_guard_club_membership.sql', import.meta.url), 'utf8');
export const migration = readFileSync(new URL('../../supabase/migrations/20261214212000_club_resource_planning.sql', import.meta.url), 'utf8');
export async function makeDatabase() {
  const db = new PGlite();
  await db.exec(prerequisites);
  await db.exec(membershipMigration);
  await db.exec(migration);
  const actor = async (n) => {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[n ? id(n) : '']);
    await db.exec(n ? 'set role authenticated' : 'set role anon');
  };
  const value = async (sql,args=[]) => Object.values((await db.query(sql,args)).rows[0])[0];
  const command = (action, n, data={}, revision=null, club=11) => value('select public.club_planning_command($1,$2,$3,$4,$5)',[id(club),action,id(n),revision,data]);
  const week = (club=11) => value("select public.club_planning_week($1,'2026-12-14')",[id(club)]);
  return {db,actor,value,command,week};
}
