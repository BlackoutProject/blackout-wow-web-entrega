// Dedicated disposable MySQL fixture only. Do not load any application environment.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import mysql from "mysql2/promise";
import { readMonthlyRanking } from "../src/lib/rankings/service.ts";

const dir = resolve(".qa/mysql-world-boss-validation");
const db = await mysql.createConnection({host:"127.0.0.1", port:43371, user:"root", timezone:"Z",
  serverPublicKey:await readFile(dir+"/public_key.pem","utf8"), multipleStatements:true});
const run = sql => db.query(sql);
try {
  const [[instance]] = await run("SELECT @@datadir path, @@event_scheduler scheduler");
  assert.equal(resolve(instance.path), dir);
  assert.equal(instance.scheduler, "OFF");
  const cols = Array.from({length:78}, (_,i)=>({
    1:"guid INT PRIMARY KEY",2:"account INT",3:"name varchar(12)",5:"class INT",
    28:"totaltime INT UNSIGNED",50:"totalKills INT UNSIGNED",75:"creation_date TIMESTAMP",78:"deleteDate INT DEFAULT 0"
  }[i+1] || "f"+(i+1)+" INT DEFAULT 0")).join(",");
  const install = await readFile("ops/rankings/05-Seguimiento-Mensual.sql","utf8");
  const sample = install.split("\nDO\n")[1]?.split(";")[0] ?? install.split("\r\nDO\r\n")[1].split(";")[0];
  const clock = async iso => run("SET TIMESTAMP="+Date.parse(iso+"Z")/1000);
  await run("USE blackout_armory; SET time_zone='+00:00'; DROP EVENT IF EXISTS blackout_sample_activity; DROP TABLE IF EXISTS blackout_monthly_counters;");
  await run("CREATE TABLE IF NOT EXISTS acore_auth.account_access(id INT,gmlevel INT); DELETE FROM acore_auth.account_access; INSERT INTO acore_auth.account_access VALUES(713,3);");
  await run("DROP PROCEDURE IF EXISTS blackout_armory.read_ranking_exclusions");
  await run(`CREATE PROCEDURE blackout_armory.read_ranking_exclusions()
    SELECT LEFT(SHA2(CONCAT('blackout-omit-v1:',@@server_uuid,':check'),256),24) AS code
    UNION ALL SELECT LEFT(SHA2(CONCAT('blackout-omit-v1:',@@server_uuid,':player:713'),256),24)`);
  await run("DELETE FROM acore_characters_new.blackout_ranking_status; RENAME TABLE acore_characters_new.characters TO acore_characters_new.saved_fixture_chars;");
  try {
    await run("CREATE TABLE acore_characters_new.characters("+cols+"); CREATE TABLE IF NOT EXISTS acore_characters_new.character_achievement_progress(guid INT,criteria INT,counter INT, date INT, PRIMARY KEY(guid,criteria)); DELETE FROM acore_characters_new.character_achievement_progress;");
    await run(install);
    await run(install);
    const [[event]]=await run("SELECT TIME_ZONE tz,INTERVAL_VALUE amount,INTERVAL_FIELD unit FROM information_schema.EVENTS WHERE EVENT_NAME='blackout_sample_activity'");
    assert.deepEqual([event.tz,Number(event.amount),event.unit],["+00:00",5,"MINUTE"]);
    await clock("2026-11-28T15:00:00");
    await run("INSERT INTO acore_characters_new.characters(guid,account,name,class,totaltime,totalKills,creation_date) VALUES(711,711,'Veteran',1,2000,81,'2026-11-01'),(713,713,'Staff',1,5000,300,'2026-11-01'); INSERT INTO acore_characters_new.character_achievement_progress VALUES(711,4944,7000,1),(711,1234,999999,1);");
    await clock("2026-12-01T00:00:00");
    await run(sample);
    const scores=async()=> (await run("SELECT guid,DATE_FORMAT(month_start,'%Y-%m') m,played_ms,pvp_kills,creature_kills FROM ranking_samples_public ORDER BY month_start,guid"))[0].map(r=>[r.guid,r.m,Number(r.played_ms),Number(r.pvp_kills),Number(r.creature_kills)]);
    assert.deepEqual(await scores(),[[711,"2026-12",0,0,0]]);
    await clock("2026-12-31T23:55:00");
    await run("UPDATE acore_characters_new.characters SET totaltime=2100,totalKills=83 WHERE guid=711; UPDATE acore_characters_new.character_achievement_progress SET counter=7003 WHERE guid=711 AND criteria=4944; INSERT INTO acore_characters_new.characters(guid,account,name,class,totaltime,totalKills,creation_date) VALUES(712,712,'Newplayer',1,600,1,'2026-12-15');");
    await run(sample);
    await run(sample);
    assert.deepEqual(await scores(),[[711,"2026-12",100000,2,3],[712,"2026-12",600000,1,0]]);
    await clock("2026-12-31T23:59:59");
    await run("UPDATE acore_characters_new.characters SET totaltime=2200,totalKills=84 WHERE guid=711; UPDATE acore_characters_new.character_achievement_progress SET counter=7004 WHERE guid=711 AND criteria=4944");
    await clock("2027-01-01T00:00:00");
    await run(sample);
    await run(sample);
    const dec=[[711,"2026-12",200000,3,4],[712,"2026-12",600000,1,0]];
    assert.deepEqual(await scores(),[...dec,[711,"2027-01",0,0,0],[712,"2027-01",0,0,0]]);
    await clock("2027-01-01T00:05:00");
    await run("UPDATE acore_characters_new.characters SET totaltime=2300,totalKills=86 WHERE guid=711; UPDATE acore_characters_new.character_achievement_progress SET counter=7011 WHERE guid=711 AND criteria=4944");
    await run(sample);
    assert.deepEqual(await scores(),[...dec,[711,"2027-01",100000,2,7],[712,"2027-01",0,0,0]]);
    await run(`CREATE OR REPLACE VIEW ranking_account_hours_public AS
      SELECT DATE_FORMAT(s.month_start,'%Y-%m') period_key,MIN(c.guid) guid,SUM(s.played_ms) played_ms,
        MIN(s.first_seen) first_seen,MAX(s.last_seen) last_seen,0 incomplete
      FROM acore_characters_new.characters c JOIN ranking_samples_public s USING(guid)
      GROUP BY s.month_start,c.account`);
    for (const [metric,decScore,janScore] of [["pvp","3","2"],["playtime","600000","100000"],["creatures","4","7"]]) {
      for (const [month,expected] of [["2026-12",decScore],["2027-01",janScore]]) {
        const board=await readMonthlyRanking(metric,month,db,new Date("2027-01-01T00:06Z"));
        assert.equal(board.entries[0].score,expected);
        assert.equal(board.coverage,metric==="playtime"?"account_hours":"counter_samples");
        assert.deepEqual(board.months,["2027-01","2026-12","2026-11"]);
      }
    }
    console.log("OK · UTC midnight, final five minutes, archive, duplicate reads, staff, veteran, new player, January and December through API service");
  } finally {
    await run("SET TIMESTAMP=0; DROP EVENT IF EXISTS blackout_sample_activity; DROP VIEW IF EXISTS ranking_account_hours_public; DROP VIEW IF EXISTS ranking_samples_public; DROP TABLE IF EXISTS blackout_monthly_counters; DROP TABLE IF EXISTS acore_characters_new.characters; RENAME TABLE acore_characters_new.saved_fixture_chars TO acore_characters_new.characters;");
  }
} finally { await db.end(); }
