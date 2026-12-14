import assert from 'node:assert/strict';
import pg from 'pg';
import { prerequisites, membershipMigration, migration, id } from './fixtures/club-planning-db.mjs';

// Refuse network databases and non-test names. This script creates fixtures and
// must only run in a fresh disposable local PostgreSQL database.
const raw = process.env.CLUB_PLANNING_TEST_DB_URL;
if (!raw) throw new Error('Set CLUB_PLANNING_TEST_DB_URL to a fresh local club_planning_test_* database.');
const url = new URL(raw);
if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || !/^\/club_planning_test_[a-z0-9_]+$/.test(url.pathname)) throw new Error('Only a local, explicitly named test database is allowed.');
const connect = async () => { const client = new pg.Client({ connectionString: raw, statement_timeout: 10000 }); await client.connect(); return client; };
const admin = await connect(), a = await connect(), b = await connect();
const actor = async (client,n) => { await client.query('reset role'); await client.query("select set_config('request.jwt.claim.sub',$1,false)",[id(n)]); await client.query('set role authenticated'); };
const command = (client,action,n,data={},revision=null,club=11) => client.query('select club_planning_command($1,$2,$3,$4,$5)',[id(club),action,id(n),revision,data]);
const pass = {resource_id:id(51),day:'2026-12-15',start_min:1080,end_min:1140,area_mask:1,title:'Samtidigt pass',note:''};
let checks = 0;
// Observe an actual lock wait, not a timing guess. The first transaction remains
// open until PostgreSQL confirms the second connection is blocked on its lock.
async function waitForLock(client) {
  const pid=(await client.query('select pg_backend_pid()')).rows[0].pg_backend_pid;
  return async () => {
    const until=Date.now()+5000;
    while(Date.now()<until) {
      const {rows}=await admin.query('select wait_event_type from pg_stat_activity where pid=$1',[pid]);
      if(rows[0]?.wait_event_type==='Lock') { checks++; return; }
      await new Promise(resolve=>setTimeout(resolve,20));
    }
    throw new Error('Second connection never waited for the schedule lock.');
  };
}
try {
 await admin.query(prerequisites); await admin.query(membershipMigration); await admin.query(migration);
 await actor(a,1); await actor(b,2);
 await command(a,'create_resource',51,{name:'Hall',kind:'hall',zones:2});
 let observe=await waitForLock(b);
 await a.query('begin');
 await command(a,'create_session',61,pass);
 let pending=command(b,'create_session',62,pass).then(()=>({ok:true}),error=>({ok:false,code:error.code}));
 await observe(); await a.query('commit');
 assert.deepEqual(await pending,{ok:false,code:'23P01'}); checks++;
 assert.equal((await admin.query('select count(*)::int from club_planning_sessions')).rows[0].count,1); checks++;
 // A waiting edit must see the revision committed by the first connection.
 observe=await waitForLock(b);
 await a.query('begin');
 await command(a,'update_session',61,{...pass,title:'Ny revision'},1);
 pending=command(b,'create_session',63,{...pass,start_min:1140,end_min:1200}).then(()=>({ok:true}),error=>({ok:false,code:error.code}));
 await observe(); await a.query('commit');
 assert.deepEqual(await pending,{ok:true}); checks++;
 await actor(b,1);
 observe=await waitForLock(b);
 await a.query('begin');
 await command(a,'update_session',61,{...pass,title:'Tredje revision'},2);
 pending=command(b,'update_session',61,{...pass,title:'Gammal klient'},2).then(()=>({ok:true}),error=>({ok:false,code:error.code}));
 await observe(); await a.query('commit');
 assert.deepEqual(await pending,{ok:false,code:'40001'}); checks++;
 // Disjoint areas succeed after waiting. Same time in a separate club does
 // not wait on club A and must succeed while A's transaction remains open.
 observe=await waitForLock(b);
 await a.query('begin');
 await command(a,'create_session',64,{...pass,day:'2026-12-16'});
 pending=command(b,'create_session',65,{...pass,day:'2026-12-16',area_mask:2}).then(()=>({ok:true}),error=>({ok:false,code:error.code}));
 await observe(); await a.query('commit');
 assert.deepEqual(await pending,{ok:true}); checks++;
 await actor(b,3);
 await command(b,'create_resource',52,{name:'Hall B',kind:'hall',zones:1},null,12);
 await a.query('begin');
 await command(a,'create_session',66,{...pass,day:'2026-12-17'});
 await b.query("set statement_timeout='2s'");
 await command(b,'create_session',67,{...pass,resource_id:id(52)},null,12); checks++;
 await a.query('commit');
 // A concurrent membership revocation commits first: a waiting booking must
 // then fail its membership check and cannot be inserted.
 await actor(b,2);
 observe=await waitForLock(b);
 await admin.query('begin');
 await admin.query("update club_members set status='rejected' where user_id=$1",[id(2)]);
 pending=command(b,'create_session',68,{...pass,day:'2026-12-18'}).then(()=>({ok:true}),error=>({ok:false,code:error.code}));
 await observe(); await admin.query('commit');
 assert.deepEqual(await pending,{ok:false,code:'42501'}); checks++;
 // A delegated admin whose role is being revoked cannot approve another
 // member using a stale privilege snapshot while it waits on that role row.
 await admin.query('grant select,update on club_members to authenticated');
 await actor(a,1); await actor(b,2);
 await a.query("update club_members set status='accepted',role='admin' where user_id=$1",[id(2)]);
 observe=await waitForLock(b);
 await a.query('begin');
 await a.query("update club_members set status='rejected' where user_id=$1",[id(2)]);
 pending=b.query("update club_members set status='accepted' where user_id=$1",[id(4)]).then(()=>({ok:true}),error=>({ok:false,code:error.code}));
 await observe(); await a.query('commit');
 assert.deepEqual(await pending,{ok:false,code:'42501'}); checks++;
 assert.equal((await admin.query('select status from club_members where user_id=$1',[id(4)])).rows[0].status,'pending'); checks++;
 console.log(`Native PostgreSQL concurrency: ${checks} assertions passed; competing slot, adjacent slot, stale revision, disjoint areas, two clubs and membership revocation.`);
} finally {
 await Promise.allSettled([a.query('rollback'),b.query('rollback'),admin.query('rollback')]);
 await Promise.allSettled([a.end(),b.end(),admin.end()]);
}
