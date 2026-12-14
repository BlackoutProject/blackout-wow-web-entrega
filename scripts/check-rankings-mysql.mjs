// Isolated database fixture only: never load .env.local or connect to a remote host.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import mysql from 'mysql2/promise';
import {readMonthlyRanking} from '../src/lib/rankings/service.ts';
import {readWorldBosses,worldBossEntries} from '../src/lib/rankings/world-bosses.ts';
const standalone=process.argv.includes('--standalone');
const fixture=standalone?'mysql-world-boss-validation':'mysql-vote-coins-validation';
const db=await mysql.createConnection({host:'127.0.0.1',port:standalone?43371:43317,user:'root',password:'',timezone:'Z',multipleStatements:true,serverPublicKey:await readFile('.qa/'+fixture+'/public_key.pem','utf8')});
try {
  const [[server]]=await db.query('SELECT @@datadir AS path');
  assert.ok(server.path.replaceAll('\\','/').toLowerCase().endsWith('/blackout-wow-web/.qa/'+fixture+'/'));
  if(standalone) await db.query('CREATE DATABASE IF NOT EXISTS acore_auth; CREATE TABLE IF NOT EXISTS acore_auth.blackout_portal_user(id BIGINT PRIMARY KEY,account_id INT); INSERT IGNORE INTO acore_auth.blackout_portal_user VALUES (1,101);');
  await db.query(`CREATE DATABASE IF NOT EXISTS acore_characters_new; CREATE DATABASE IF NOT EXISTS blackout_armory;
    CREATE TABLE IF NOT EXISTS acore_characters_new.characters(guid int unsigned PRIMARY KEY,account int unsigned,name varchar(12),class tinyint,deleteDate int);
    CREATE TABLE IF NOT EXISTS acore_characters_new.log_encounter(time datetime,map int,difficulty int,creditType int,creditEntry int,playersInfo text);
    CREATE OR REPLACE VIEW blackout_armory.characters_public AS SELECT 'new' AS source,guid,name,class AS class_id FROM acore_characters_new.characters WHERE deleteDate=0;
    CREATE USER IF NOT EXISTS 'blackout_vote_web'@'%' ACCOUNT LOCK;
    CREATE USER IF NOT EXISTS 'blackout_armory_web'@'%' ACCOUNT LOCK;`);
  await db.query(await readFile('ops/rankings/03-Preparar-Votos-y-Clasificaciones.sql','utf8'));
  await db.query('USE blackout_armory');
  // This disposable database uses only synthetic eligibility codes.
  await db.query(`DROP PROCEDURE IF EXISTS blackout_armory.read_ranking_exclusions;
    CREATE PROCEDURE blackout_armory.read_ranking_exclusions()
    SELECT LEFT(SHA2(CONCAT('blackout-omit-v1:',@@server_uuid,':check'),256),24) AS code
    UNION ALL SELECT LEFT(SHA2(CONCAT('blackout-omit-v1:',@@server_uuid,':portal:',id),256),24)
      FROM (SELECT 1 id UNION ALL SELECT 3) mock_accounts WHERE @omit_fixture_staff=1`);
  await db.query('SET @omit_fixture_staff=0');
  await db.query(`DELETE FROM acore_characters_new.characters; DELETE FROM acore_characters_new.log_encounter;
    DELETE FROM acore_characters_new.blackout_ranking_session; DELETE FROM acore_characters_new.blackout_ranking_status;
    DELETE FROM acore_auth.blackout_vote_click;`);
  const now=new Date('2026-12-12T13:00:00Z');
  assert.equal((await readMonthlyRanking('playtime','2026-12',db,now)).state,'tracking_pending');
  await db.query("INSERT INTO acore_characters_new.blackout_ranking_status VALUES(1,'2026-11-15','2026-12-12 12:59:00')");
  for(let guid=1;guid<=12;guid++) {
    await db.query('INSERT INTO acore_characters_new.characters VALUES(?,?,?,?,0)',[guid,guid===2?101:100+guid,`Fixture${guid}`,1]);
    await db.query("INSERT INTO acore_characters_new.blackout_ranking_session VALUES(?,?,'2026-12-01',?,?,?,'2026-12-12')",[String(guid).padStart(32,'0'),guid,100,1000-guid,3600000*guid]);
    await db.query("INSERT INTO acore_characters_new.blackout_ranking_session VALUES(?,?,'2026-11-01',?,?,?,'2026-11-30')",[String(guid).padStart(32,'0'),guid,200+guid,300+guid,7200000*(13-guid)]);
  }
  // The account board reads only grouped rows, even when simulating the game module.
  await db.query(`CREATE OR REPLACE VIEW ranking_account_hours_public AS
    SELECT DATE_FORMAT(s.month_start,'%Y-%m') period_key,MIN(c.guid) guid,SUM(s.played_ms) played_ms,
      MIN(t.started_at) first_seen,MAX(t.last_seen_at) last_seen,0 incomplete
    FROM acore_characters_new.characters c JOIN ranking_activity_public s USING(guid)
    CROSS JOIN ranking_status_public t GROUP BY s.month_start,c.account`);
  const dec=await readMonthlyRanking('playtime','2026-12',db,now),nov=await readMonthlyRanking('playtime','2026-11',db,now);
  assert.equal(dec.state,'ready'); assert.equal(nov.state,'partial');
  assert.equal(nov.lastRecordedAt,'2026-12-01T00:00:00.000Z');
  assert.equal(dec.trackingSince,'2026-12-01T00:00:00.000Z');
  assert.equal(dec.entries.length,10); assert.equal(dec.entries[0].guid,'12'); assert.equal(nov.entries[0].guid,'1'); assert.equal(dec.entries[0].score,String(3600000*12));
  assert.equal(nov.entries[0].score,String(7200000*(12+11)));
  assert.ok(nov.entries.every(r=>r.guid!=='2'));
  await db.query("DROP VIEW ranking_account_hours_public");
  assert.equal((await readMonthlyRanking('pvp','2026-12',db,now)).entries[0].guid,'1');
  assert.equal((await readMonthlyRanking('creatures','2026-12',db,now)).entries[0].guid,'1');
  assert.equal((await readMonthlyRanking('pvp','2026-10',db,now)).state,'before_tracking');
  const line='Fixture (Player, Low: 1, acc: 123, ip: PRIVATE), xyz: (0)';
  // The module is not installed yet. Ordinary encounters must never fill this ranking.
  await db.query("DELETE FROM acore_characters_new.blackout_ranking_status");
  const excluded=[15928,36597,50808,50820,50968,2000001,2000002,2000028,2000103,2000114];
  for (const id of excluded) await db.query("INSERT INTO acore_characters_new.log_encounter VALUES('2026-12-02',1,0,0,?,?)",[id,line]);
  const missing=await readWorldBosses('2026-12',db,now);
  assert.equal(missing.state,'tracking_pending'); assert.deepEqual(missing.entries,[]);
  await db.query("INSERT INTO acore_characters_new.log_encounter VALUES('2026-11-30 15:59:59',1,0,0,50800,?),('2026-11-30 16:00:00',1,0,0,2000113,?),('2026-12-01 10:00:00',1,0,1,50801,?)",[line,[line,line,'Other (Player, Low: 2, acc: 456, ip: PRIVATE)'].join('\n'),line]);
  const bosses=await readWorldBosses('2026-12',db,now);
  assert.equal(bosses.entries.length,2); assert.equal(bosses.entries[0].score,'1'); assert.equal((await readWorldBosses('2026-11',db,now)).entries.length,1);
  assert.ok(!JSON.stringify(bosses).includes('PRIVATE'));
  await db.query(await readFile('ops/rankings/07-World-Bosses.sql','utf8'));
  await db.query('DELETE FROM acore_characters_new.blackout_world_boss_session');
  for (const id of worldBossEntries) await db.query("INSERT INTO acore_characters_new.log_encounter VALUES('2026-12-03',1,0,0,?,?)",[id,line]);
  assert.equal((await readWorldBosses('2026-12',db,now)).entries[0].score,'47');
  await db.query("INSERT INTO acore_characters_new.blackout_ranking_status VALUES(1,'2026-12-10','2026-12-12 12:59:00')");
  const save="INSERT INTO acore_characters_new.blackout_world_boss_session VALUES('test',?,'2026-12-01',?,?) ON DUPLICATE KEY UPDATE kills=GREATEST(kills,VALUES(kills))";
  for(const id of [...worldBossEntries,...excluded]) await db.query(save,[1,id,1]);
  for(const guid of [2,3,4,5,6,7,8,9,10,11,12]) await db.query(save,[guid,50800,1]);
  for(const kills of [3,3,2]) await db.query(save,[2,50800,kills]);
  const active=await readWorldBosses('2026-12',db,now);
  assert.equal(active.entries.length,10);
  assert.deepEqual(active.entries[0].bossKills,worldBossEntries.map(entry=>({entry,kills:'1'})));
  assert.deepEqual(active.entries[1].bossKills,[{entry:50800,kills:'3'}]);
  assert.equal(active.state,'partial'); assert.equal(active.coverage,'tracked_activity');
  assert.deepEqual(active.entries.map(e=>e.score),['46','3','1','1','1','1','1','1','1','1']);
  assert.equal(active.entries.at(-1).guid,'10');
  assert.equal((await readWorldBosses('2026-11',db,now)).entries[0].score,'1');
  assert.equal((await readMonthlyRanking('creatures','2026-12',db,now)).entries[0].score,'999');
  await db.query("INSERT INTO acore_auth.blackout_vote_click(portal_user_id,provider_key,request_id,points,created_at) VALUES(1,'fixture','rank-1',1,'2026-12-01'),(1,'fixture','rank-2',1,'2026-12-02'),(1,'fixture','rank-old',1,'2026-11-30')");
  const votes=await readMonthlyRanking('votes','2026-12',db,now);
  assert.equal(votes.entries.length,1); assert.equal(votes.entries[0].score,'2'); assert.equal(votes.entries[0].guid,'1'); assert.ok(!JSON.stringify(votes).includes('account_sort'));
  const report={passed:true,checks:['top 10','UTC month isolation','deterministic ties','playtime monthly not lifetime','tracking states','boss DST boundaries','46 world bosses only','ordinary bosses and gaps excluded','live and legacy source isolation','creature total counted once','duplicate player dedup','spell credit excluded','account votes without character multiplication','private fields excluded'],database:'isolated local MySQL 8.0.45',at:new Date().toISOString()};
  if(standalone) {
    await db.query('INSERT IGNORE INTO acore_auth.blackout_portal_user VALUES (2,103),(3,104)');
    for (const [id,count] of [[2,9],[3,12]]) for(let i=0;i<count;i++)
      await db.query("INSERT INTO acore_auth.blackout_vote_click(portal_user_id,provider_key,request_id,points,created_at) VALUES(?,'fixture',?,1,'2026-12-01')",[id,`rank-${id}-${i}`]);
    const sorted=await readMonthlyRanking('votes','2026-12',db,now);
    assert.deepEqual(sorted.entries.map(e=>e.score),['12','9','2']);
    await db.query('SET @omit_fixture_staff=1');
    const filtered=await readMonthlyRanking('votes','2026-12',db,now);
    assert.deepEqual(filtered.entries.map(e=>e.score),['9']);
    assert.equal(filtered.entries[0].rank,1);
    await db.query('SET @omit_fixture_staff=0');
    report.checks.push('excluded test voters leave no gaps');
    report.checks.push('numeric account scores across digit boundaries');
  } else await writeFile('design/rankings-database-validation-2026-12-12.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
} finally { await db.end(); }
