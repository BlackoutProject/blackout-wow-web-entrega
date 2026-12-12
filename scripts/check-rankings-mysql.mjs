// Isolated database fixture only: never load .env.local or connect to a remote host.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import mysql from 'mysql2/promise';
import {readMonthlyRanking} from '../src/lib/rankings/service.ts';
const db=await mysql.createPool({host:'127.0.0.1',port:43317,user:'root',password:'',timezone:'Z',multipleStatements:true,serverPublicKey:await readFile('.qa/mysql-vote-coins-validation/public_key.pem','utf8')});
try {
  const [[server]]=await db.query('SELECT @@datadir AS path');
  assert.match(server.path.replaceAll('\\','/'),/\/blackout-wow-web\/\.qa\/mysql-vote-coins-validation\/$/i);
  await db.query(`CREATE DATABASE IF NOT EXISTS acore_characters_new; CREATE DATABASE IF NOT EXISTS blackout_armory;
    CREATE TABLE IF NOT EXISTS acore_characters_new.characters(guid int unsigned PRIMARY KEY,account int unsigned,name varchar(12),class tinyint,deleteDate int);
    CREATE TABLE IF NOT EXISTS acore_characters_new.log_encounter(time datetime,map int,difficulty int,creditType int,creditEntry int,playersInfo text);
    CREATE OR REPLACE VIEW blackout_armory.characters_public AS SELECT 'new' AS source,guid,name,class AS class_id FROM acore_characters_new.characters WHERE deleteDate=0;
    CREATE USER IF NOT EXISTS 'blackout_vote_web'@'%' ACCOUNT LOCK;
    CREATE USER IF NOT EXISTS 'blackout_armory_web'@'%' ACCOUNT LOCK;`);
  await db.query(await readFile('ops/rankings/03-Preparar-Votos-y-Clasificaciones.sql','utf8'));
  await db.query('USE blackout_armory');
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
  const dec=await readMonthlyRanking('playtime','2026-12',db,now),nov=await readMonthlyRanking('playtime','2026-11',db,now);
  assert.equal(dec.entries.length,10); assert.equal(dec.entries[0].guid,'12'); assert.equal(nov.entries[0].guid,'1'); assert.equal(dec.entries[0].score,String(3600000*12));
  assert.equal((await readMonthlyRanking('pvp','2026-12',db,now)).entries[0].guid,'1');
  assert.equal((await readMonthlyRanking('creatures','2026-12',db,now)).entries[0].guid,'1');
  assert.equal((await readMonthlyRanking('pvp','2026-10',db,now)).state,'before_tracking');
  const line='Fixture (Player, Low: 1, acc: 123, ip: PRIVATE), xyz: (0)';
  await db.query("INSERT INTO acore_characters_new.log_encounter VALUES('2026-11-30 15:59:59',1,0,0,9,?),('2026-11-30 16:00:00',1,0,0,9,?),('2026-12-01 10:00:00',1,0,1,9,?)",[line,`${line}\n${line}\nOther \\" (Player, Low: 2, acc: 456, ip: PRIVATE)\n`,line]);
  const bosses=await readMonthlyRanking('bosses','2026-12',db,now);
  assert.equal(bosses.entries.length,2); assert.equal(bosses.entries[0].score,'1'); assert.equal((await readMonthlyRanking('bosses','2026-11',db,now)).entries.length,1);
  assert.ok(!JSON.stringify(bosses).includes('PRIVATE'));
  await db.query("INSERT INTO acore_auth.blackout_vote_click(portal_user_id,provider_key,request_id,points,created_at) VALUES(1,'fixture','rank-1',1,'2026-12-01'),(1,'fixture','rank-2',1,'2026-12-02'),(1,'fixture','rank-old',1,'2026-11-30')");
  const votes=await readMonthlyRanking('votes','2026-12',db,now);
  assert.equal(votes.entries.length,1); assert.equal(votes.entries[0].score,'2'); assert.equal(votes.entries[0].guid,'1'); assert.ok(!JSON.stringify(votes).includes('account_sort'));
  const report={passed:true,checks:['top 10','UTC month isolation','deterministic ties','playtime monthly not lifetime','tracking states','boss DST boundaries','duplicate player dedup','spell credit excluded','account votes without character multiplication','private fields excluded'],database:'isolated local MySQL 8.0.45',at:new Date().toISOString()};
  await writeFile('design/rankings-database-validation-2026-12-12.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
} finally { await db.end(); }
