import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { prerequisites,membershipMigration,id } from './fixtures/club-planning-db.mjs';
const db=new PGlite(); let checks=0;
const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
const denied=async(fn)=>{await assert.rejects(fn,e=>e.code==='42501');checks++};
const actor=async(n)=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[n?id(n):'']);await db.exec(n?'set role authenticated':'set role anon');};
try {
 await db.exec(prerequisites);
 // Reproduce the permissive existing policy shape, not an already-safe fixture.
 await db.exec(`
 create function public.is_club_admin(_user_id uuid,_club_id uuid) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from club_members where user_id=_user_id and club_id=_club_id and role='admin' and status='accepted') $$;
 alter table club_members enable row level security;
 grant select,insert,update,delete on club_members,clubs to authenticated;
 create policy members_read on club_members for select to authenticated using(true);
 create policy members_apply on club_members for insert to authenticated with check(auth.uid()=user_id);
 create policy members_update on club_members for update to authenticated using(auth.uid()=user_id or is_club_admin(auth.uid(),club_id));
 create policy members_delete on club_members for delete to authenticated using(auth.uid()=user_id or is_club_admin(auth.uid(),club_id));
 `);
 // Confirm the regression would be caught: these policies alone permit it.
 await actor(4);
 await db.query("update club_members set status='accepted',role='admin' where user_id=$1",[id(4)]);
 eq((await db.query('select is_club_admin($1,$2) ok',[id(4),id(11)])).rows[0].ok,true);
 await db.exec('reset role');
 await db.query("update club_members set status='pending',role='member' where user_id=$1",[id(4)]);
 await db.exec(membershipMigration);
 await actor(4);
 await denied(()=>db.query("update club_members set status='accepted' where user_id=$1",[id(4)]));
 await denied(()=>db.query("update club_members set role='admin' where user_id=$1",[id(4)]));
 await denied(()=>db.query("update club_members set club_id=$1 where user_id=$2",[id(12),id(4)]));
 await denied(()=>db.query("update club_members set joined_at=now()+interval '1 day' where user_id=$1",[id(4)]));
 await denied(()=>db.query("insert into club_members(id,club_id,user_id,status,role) values($1,$2,$3,'accepted','admin')",[id(108),id(12),id(4)]));
 await db.query('insert into club_members(id,club_id,user_id) values($1,$2,$3)',[id(108),id(12),id(4)]);
 eq((await db.query('select status,role from club_members where id=$1',[id(108)])).rows[0],{status:'pending',role:'member'});
 await db.query('delete from club_members where id=$1',[id(108)]);checks++;
 // A creator may join their own newly-created club as its first admin.
 await db.query('insert into clubs(id,name,created_by) values($1,$2,$3)',[id(13),'Ny testklubb',id(4)]);
 await db.query("insert into club_members(id,club_id,user_id,status,role) values($1,$2,$3,'accepted','admin')",[id(109),id(13),id(4)]);checks++;
 await denied(()=>db.query('insert into clubs(id,name,created_by) values($1,$2,$3)',[id(14),'Förfalskad skapare',id(1)]));
 await denied(()=>db.query('update clubs set created_by=$1 where id=$2',[id(4),id(11)]));
 await denied(()=>db.query('update clubs set id=$1 where id=$2',[id(19),id(11)]));
 await denied(()=>db.query("update clubs set created_at=now()+interval '1 day' where id=$1",[id(11)]));
 // The existing owner can approve/delegate. The approved admin can then
 // perform normal administration, but cannot take ownership of the club.
 await actor(1);
 await db.query("update club_members set status='accepted',role='admin' where user_id=$1 and club_id=$2",[id(2),id(11)]);checks++;
 await actor(2);
 await db.query("update club_members set status='accepted' where user_id=$1 and club_id=$2",[id(4),id(11)]);checks++;
 await denied(()=>db.query('update clubs set created_by=$1 where id=$2',[id(2),id(11)]));
 await actor(4);
 await denied(()=>db.query("update club_members set role='admin' where user_id=$1 and club_id=$2",[id(4),id(11)]));
 await actor(2);
 await db.query("update club_members set role='member' where user_id=$1 and club_id=$2",[id(2),id(11)]);checks++;
 await denied(()=>db.query("update club_members set role='admin' where user_id=$1 and club_id=$2",[id(2),id(11)]));
 await db.exec('reset role; create role supabase_auth_admin bypassrls; grant usage on schema public to supabase_auth_admin; grant select,update on club_members to supabase_auth_admin');
 await db.query("select set_config('request.jwt.claim.sub','',false)");
 await db.exec('set role supabase_auth_admin');
 await db.query("update club_members set status='rejected' where user_id=$1 and club_id=$2",[id(4),id(11)]);checks++;
 await actor(null);
 await denied(()=>db.query('select club_membership_private.maintenance()'));
 console.log(`Club membership guard: ${checks} assertions passed, including a reproduced pre-fix escalation and legitimate delegated administration.`);
} finally { await db.close(); }
