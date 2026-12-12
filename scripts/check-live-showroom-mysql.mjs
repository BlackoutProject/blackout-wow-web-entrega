// Dedicated loopback fixture; never reads environment files or connects to the game.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import mysql from 'mysql2/promise';
import {readLiveProfile} from '../src/lib/armory/live-profile.ts';
import {readLiveDonorCatalog} from '../src/lib/donor/service.ts';
const db=await mysql.createPool({host:'127.0.0.1',port:43316,user:'root',password:'',database:'blackout_armory',multipleStatements:true,serverPublicKey:await readFile('.qa/mysql-armory-export-validation/public_key.pem','utf8')});
try {
  const [[server]]=await db.query('SELECT @@datadir AS path');
  assert.match(server.path.replaceAll('\\','/'),/blackout-wow-web\/\.qa\/mysql-armory-export-validation\/$/i);
  await db.query("CREATE USER IF NOT EXISTS 'blackout_armory_web'@'%' ACCOUNT LOCK");
  const [columns]=await db.query("SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA='acore_world_new' AND TABLE_NAME='item_template'");
  const additional=['class','subclass','AllowableClass','AllowableRace','ContainerSlots',...Array.from({length:5},(_,i)=>[`spellid_${i+1}`,`spelltrigger_${i+1}`]).flat()];
  for(const name of additional)if(!columns.some(c=>c.COLUMN_NAME===name))await db.query(`ALTER TABLE acore_world_new.item_template ADD COLUMN \`${name}\` INT NOT NULL DEFAULT 0`);
  await db.query("UPDATE acore_world_new.item_template SET name='Fixture Donor Staff',class=2,subclass=10,AllowableClass=-1,AllowableRace=-1 WHERE entry=100");
  await db.query("INSERT INTO acore_world_new.item_template (entry,name,displayid,InventoryType) VALUES(101,'Fixture appearance',52634,17) ON DUPLICATE KEY UPDATE displayid=52634");
  await db.query('CREATE TABLE IF NOT EXISTS acore_characters_new.custom_transmogrification (GUID int PRIMARY KEY,Owner int,FakeEntry int)');
  await db.query('INSERT INTO acore_characters_new.custom_transmogrification VALUES(10,1,101),(11,1,101),(20,1,101) ON DUPLICATE KEY UPDATE Owner=VALUES(Owner),FakeEntry=VALUES(FakeEntry)');
  const itemFields=['entry AS template_entry','name','description','Quality AS quality','ItemLevel AS item_level','RequiredLevel AS required_level','armor','delay','dmg_min1','dmg_max1','StatsCount AS stats_count',...Array.from({length:10},(_,i)=>[`stat_type${i+1}`,`stat_value${i+1}`]).flat()].map(s=>'t.'+s).join(',');
  await db.query(`CREATE OR REPLACE VIEW blackout_armory.equipment_public AS SELECT 'new' AS source,i.guid,i.slot,ii.itemEntry AS entry,${itemFields},es.Name AS name_es,NULL AS name_pt,es.Description AS description_es,NULL AS description_pt
    FROM acore_characters_new.character_inventory i JOIN acore_characters_new.item_instance ii ON ii.guid=i.item AND ii.owner_guid=i.guid
    JOIN blackout_armory.characters_public c ON c.source='new' AND c.guid=i.guid
    LEFT JOIN acore_world_new.item_template t ON t.entry=ii.itemEntry
    LEFT JOIN acore_world_new.item_template_locale es ON es.ID=t.entry AND es.locale='esES' WHERE i.bag=0 AND i.slot BETWEEN 0 AND 18`);
  const sql=await readFile('ops/armory/13-Conexion-Apariencias-y-Donor.sql','utf8');
  for(let i=0;i<2;i++)await db.query(sql);
  const profile=await readLiveProfile('new',1,'es',db);
  assert.equal(profile.character.id,1);assert.equal(profile.appearance.skin,1);assert.equal(profile.stats.maxhealth,123);
  assert.equal(profile.equipment.length,1);assert.equal(profile.equipment[0].displayId,64342);assert.equal(profile.equipment[0].stats[0].value,181440);
  assert.equal(profile.appearance.items[0].enchant,5);assert.equal(profile.transmogs.length,1);assert.equal(profile.transmogs[0].displayId,52634);
  assert.ok(!JSON.stringify(profile).includes('owner_guid'));assert.ok(!JSON.stringify(profile).includes('account'));
  const missing=await readLiveProfile('new',2,'en',db);
  assert.equal(missing.equipment[0].name,null);assert.equal(missing.appearance.showHelm,false);assert.equal(missing.appearance.showCloak,false);assert.equal(missing.transmogs.length,0);
  assert.equal(await readLiveProfile('new',3,'es',db),null);assert.equal(await readLiveProfile('new',4,'es',db),null);
  assert.equal(await readLiveProfile('original',1,'es',db),null);
  const catalog=await readLiveDonorCatalog(db);assert.equal(catalog.items.length,1);assert.equal(catalog.items[0].entry,100);assert.equal(catalog.items[0].category,'weapons');
  await db.query('UPDATE acore_world_new.item_template SET stat_value1=181441 WHERE entry=100');
  assert.equal((await readLiveDonorCatalog(db)).items[0].stats[0].value,181441);
  await db.query('UPDATE acore_world_new.item_template SET stat_value1=181440 WHERE entry=100');
  const report={passed:true,fixture:'isolated local MySQL 8.0.45',remoteModified:false,checks:['repeatable public views','live appearance and enchantment','original gear stats preserved with transmog','bags and wrong transmog owners excluded','missing templates remain unknown','deleted and old profiles excluded','catalog reflects actual database changes','private fields excluded']};
  await writeFile('design/live-showroom-validation-2026-12-12.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await db.end();}
