// Isolated local MySQL fixture only. Never accepts a remote host or production database.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {randomUUID,randomBytes} from 'node:crypto';
import mysql from 'mysql2/promise';
import {clickSummary,creditClick} from '../src/lib/voting/clicks.ts';
import {voteDirectory} from '../src/lib/voting/directory.ts';
import {nextVoteTime} from '../src/lib/voting/cooldowns.ts';

const options={host:'127.0.0.1',port:43317,user:'root',password:'',timezone:'Z',multipleStatements:true,serverPublicKey:await readFile('.qa/mysql-vote-coins-validation/public_key.pem','utf8')};
const admin=await mysql.createConnection(options);
const [[server]]=await admin.query('SELECT @@datadir AS data_path');
assert.match(server.data_path.replaceAll('\\','/'),/\/blackout-wow-web\/\.qa\/mysql-vote-coins-validation\/$/i);
let db;
try {
  await admin.query('CREATE DATABASE IF NOT EXISTS acore_auth; USE acore_auth; CREATE TABLE IF NOT EXISTS blackout_portal_user (id bigint PRIMARY KEY, account_id int, username varchar(32)); INSERT IGNORE INTO blackout_portal_user VALUES (1,101,\'FixtureA\'),(2,102,\'FixtureB\')');
  await admin.query(await readFile('ops/voting/06-Vote-Coins-Por-Clic.sql','utf8'));
  await admin.query('DELETE FROM blackout_vote_click');
  const password=randomBytes(24).toString('hex');
  await admin.query("CREATE USER IF NOT EXISTS 'coin_fixture'@'localhost' IDENTIFIED BY ?",[password]);
  await admin.query("ALTER USER 'coin_fixture'@'localhost' IDENTIFIED BY ?",[password]);
  await admin.query("GRANT SELECT,INSERT ON acore_auth.blackout_vote_click TO 'coin_fixture'@'localhost'");
  db=mysql.createPool({...options,user:'coin_fixture',password,database:'acore_auth',multipleStatements:false,connectionLimit:8});
  const original={provider:'gtop100',requestId:randomUUID()};
  const duplicates=await Promise.all(Array.from({length:20},()=>creditClick(db,'1',original)));
  assert.equal(duplicates.filter(result=>result.credited).length,1);
  assert.equal((await clickSummary(db,'1')).balance,'1');
  const concurrent=await Promise.all(Array.from({length:30},()=>creditClick(db,'1',{provider:'topg',requestId:randomUUID()})));
  assert.equal(concurrent.filter(result=>result.credited).length,1);
  assert.equal(concurrent.filter(result=>result.code==='cooldown').length,29);
  assert.equal((await clickSummary(db,'1')).balance,'2');
  const originalDeadline=duplicates[0].providers.find(p=>p.key==='gtop100').nextVoteAt;
  assert.equal(duplicates.at(-1).providers.find(p=>p.key==='gtop100').nextVoteAt,originalDeadline);
  assert.equal((await clickSummary(db,'2')).balance,'0');
  await creditClick(db,'2',original);
  assert.equal((await clickSummary(db,'2')).balance,'1');
  await assert.rejects(creditClick(db,'1',{...original,provider:'gametop'}),error=>error.code==='conflicting_click');
  await assert.rejects(creditClick(db,'1',{...original,points:100}));
  for(const site of voteDirectory.filter(site=>!['topg','gtop100'].includes(site.key))) {
    const result=await creditClick(db,'1',{provider:site.key,requestId:randomUUID()});
    assert.equal(result.credited,true);
    const latest=result.history.find(row=>row.provider===site.name).at;
    assert.equal(result.providers.find(p=>p.key===site.key).nextVoteAt,nextVoteTime(site.key,new Date(latest)).toISOString());
  }
  assert.equal((await clickSummary(db,'1')).balance,String(voteDirectory.length));
  // Only the isolated fixture administrator advances stored timestamps for these tests.
  await admin.query("UPDATE blackout_vote_click SET created_at=DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 7 HOUR) WHERE portal_user_id=1 AND provider_key IN ('topg','gtop100')");
  const deadlines=await clickSummary(db,'1');
  assert.equal(deadlines.providers.find(p=>p.key==='topg').nextVoteAt,null);
  assert.ok(deadlines.providers.find(p=>p.key==='gtop100').nextVoteAt);
  const afterExpiry=await Promise.all(Array.from({length:12},()=>creditClick(db,'1',{provider:'topg',requestId:randomUUID()})));
  assert.equal(afterExpiry.filter(r=>r.credited).length,1);
  assert.equal((await creditClick(db,'1',{provider:'gtop100',requestId:randomUUID()})).code,'cooldown');
  // An old UUID must not earn again or extend the new countdown, even after expiry.
  assert.equal((await creditClick(db,'1',original)).credited,false);
  await assert.rejects(creditClick(db,'1',{provider:'privateserverhub',requestId:randomUUID()}),{code:'invalid_request'});
  await admin.execute("INSERT INTO blackout_vote_click (portal_user_id,provider_key,request_id,points) VALUES (1,'privateserverhub',?,1)",[randomUUID()]);
  const historic=await clickSummary(db,'1');
  assert.ok(historic.history.some(row=>row.provider==='PrivateServerHub'));
  assert.ok(!historic.providers.some(row=>row.key==='privateserverhub'));
  await assert.rejects(creditClick(db,'999',{provider:'topg',requestId:randomUUID()}),error=>['ER_NO_REFERENCED_ROW','ER_NO_REFERENCED_ROW_2'].includes(error.code));
  await assert.rejects(db.execute('INSERT INTO blackout_vote_click (portal_user_id,provider_key,request_id,points) VALUES (1,\'topg\',?,2)',[randomUUID()]),error=>error.code==='ER_CHECK_CONSTRAINT_VIOLATED');
  await assert.rejects(db.execute('UPDATE blackout_vote_click SET points=1'),error=>error.code==='ER_TABLEACCESS_DENIED_ERROR');
  await assert.rejects(db.execute('DELETE FROM blackout_vote_click'),error=>error.code==='ER_TABLEACCESS_DENIED_ERROR');
  for(let i=0;i<15;i++)await admin.execute("INSERT INTO blackout_vote_click (portal_user_id,provider_key,request_id,points,created_at) VALUES (1,'topg',?,1,DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 2 MONTH))",[randomUUID()]);
  await db.end();
  db=mysql.createPool({...options,user:'coin_fixture',password,database:'acore_auth',multipleStatements:false});
  assert.equal((await clickSummary(db,'1')).balance,String(voteDirectory.length + 17));
  assert.equal((await clickSummary(db,'1')).history.length,20);
  assert.equal((await clickSummary(db,'2')).balance,'1');
  const report={checkedAt:new Date().toISOString(),fixture:'isolated local MySQL on 127.0.0.1:43317',checks:['20 concurrent retries = 1 coin','30 distinct concurrent same-site clicks = 1 coin, 29 cooldowns','independent cooldowns for all sites','retry keeps original deadline','6h and 24h sites expire independently','concurrent clicks after expiry = 1 new coin','retired links keep their receipts and cannot award new coins','expired UUID never earns twice','account isolation','same request ID isolated per account','conflicting retry rejected','client-supplied amount rejected','unknown account rejected by foreign key','database enforces 1 coin','UPDATE denied','DELETE denied','balance persists after reconnection','history limited to 20'],balances:{fixtureA:voteDirectory.length + 17,fixtureB:1},remoteDatabaseModified:false};
  await writeFile('.qa/vote-coins-validation.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
} finally {
  try { if(db)await db.end(); } finally { await admin.query('SHUTDOWN'); await admin.end(); }
}
