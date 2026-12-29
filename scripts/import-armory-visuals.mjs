// node scripts/import-armory-visuals.mjs <SQLyog JSON> <expected number of public characters> [client Item.dbc]
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const target = new URL("../src/data/armory-visuals.json", import.meta.url);
const previous = JSON.parse(readFileSync(target, "utf8"));
const input = JSON.parse(readFileSync(process.argv[2], "utf8").replace(/^\uFEFF/, ""));
const profiles = {}, displays = {};
const codes = new Set();
const firstCodes = new Set();
const withRoster = Object.hasOwn(input[0] ?? {}, "first_code");
let stamp, equipped = 0, overrides = 0;
const uint = (value, min = 0, max = 4294967295) =>
  Number.isSafeInteger(value) && value >= min && value <= max;

assert.ok(Array.isArray(input) && input.length && input.length === Number(process.argv[3]), "Incomplete roster");
for (const record of input) {
  const hex = record.visual_hex;
  assert.ok(typeof hex === "string" && /^[a-f0-9]+$/i.test(hex) && hex.length % 2 === 0);
  const rows = JSON.parse(new TextDecoder("utf8", {fatal:true}).decode(Buffer.from(hex, "hex")));
  assert.ok(Array.isArray(rows) && rows.length > 0 && rows.length <= 19);
  const [time,guid,name,level,race,gender,classId,skin,face,hairStyle,hairColor,facialStyle,showHelm,showCloak] = rows[0];
  assert.equal(Object.hasOwn(record, "first_code"), withRoster, "Inconsistent roster export");
  if (withRoster && record.first_code !== null) {
    assert.match(record.first_code, /^[0-9a-f]{64}$/);
    assert.ok(!firstCodes.has(record.first_code), "Duplicate first character");
    firstCodes.add(record.first_code);
  }
  if ("match_code" in record) {
    assert.ok(Number(record.total) === input.length && Number(record.hero) === guid);
    assert.match(record.match_code, /^[0-9a-f]{64}$/);
    codes.add(record.match_code);
  }
  stamp ??= time;
  assert.ok(uint(time,1) && time === stamp && uint(guid,1) && !profiles[guid] && uint(level,1,255));
  assert.ok(typeof name === "string" && name.length && name.length <= 12);
  assert.ok(uint(race,1,255) && uint(gender,0,1) && uint(classId,1,255));
  assert.ok([skin,face,hairStyle,hairColor,facialStyle].every(n => uint(n,0,255)));
  assert.ok(typeof showHelm === "boolean" && typeof showCloak === "boolean");
  const body = {race,gender,classId,skin,face,hairStyle,hairColor,facialStyle,showHelm,showCloak};
  const enchants = [], transmogs = [], slots = new Set();
  for (const row of rows.sort((a,b) => a[14]-b[14])) {
    assert.ok(Array.isArray(row) && row.length === 24);
    assert.deepEqual(row.slice(0,14), rows[0].slice(0,14));
    const [slot,entry,display,enchant,appearance_entry,display_id,inventory_type,title,name_es,name_pt] = row.slice(14);
    if (entry === null) {
      assert.ok(row.slice(15).every(value => value === null));
      continue;
    }
    assert.ok(uint(slot,0,18) && !slots.has(slot) && uint(entry,1) && uint(display,1) && uint(enchant));
    slots.add(slot);
    assert.ok(!displays[entry] || displays[entry] === display);
    displays[entry] = display;
    equipped++;
    if (enchant) enchants.push([slot,entry,enchant]);
    if (appearance_entry === null) continue;
    assert.ok(uint(appearance_entry,1) && uint(display_id,1) && uint(inventory_type,1,28));
    assert.ok([title,name_es,name_pt].every(value => value === null || typeof value === "string"));
    transmogs.push({slot,entry,appearance_entry,display_id,inventory_type,name:title,name_es,name_pt});
    overrides++;
  }
  if ("looks" in record) assert.equal(Number(record.looks), transmogs.length, "Incomplete transmogs");
  profiles[guid] = {name,body,enchants,transmogs};
}
const date = new Date(stamp * 1000).toISOString().replace(".000Z","Z");
assert.ok(Date.parse(date) >= Date.parse(previous.date) && equipped > 0);
// Support equipment changes between exports, only for models already present in the web client.
// The server's template always wins over a mapping from the local client.
const catalogue = {};
if (process.argv[4]) {
  const root = new URL("../public/armory-v1/", import.meta.url);
  const index = JSON.parse(readFileSync(new URL("index.json", root), "utf8"));
  const [hash,offset,size] = index["dbfilesclient/itemdisplayinfo.dbc"];
  const table = gunzipSync(readFileSync(new URL(hash+".pack",root))).subarray(offset,offset+size);
  const items = readFileSync(process.argv[4]);
  function records(bytes, min) {
    const count = bytes.readUInt32LE(4), stride = bytes.readUInt32LE(12);
    assert.ok(bytes.toString("ascii",0,4) === "WDBC" && stride >= min && 20+stride*count <= bytes.length);
    return Array.from({length:count}, (_,i) => 20+i*stride);
  }
  const available = new Set(records(table,4).map(pos => table.readUInt32LE(pos)));
  for (const pos of records(items,28)) {
    const id = items.readUInt32LE(pos), display = items.readUInt32LE(pos+20), type = items.readUInt32LE(pos+24);
    if (id && type && type <= 28 && available.has(display)) catalogue[id] = display;
  }
}
const output = {date,profiles,displays:{...catalogue,...previous.displays,...displays}};
if (codes.size || withRoster) assert.equal(codes.size, input.length);
if (withRoster) {
  assert.ok(firstCodes.size, "No first characters");
  writeFileSync(new URL("../src/data/rankings/first-characters.json", import.meta.url),
    JSON.stringify({date,codes:[...firstCodes].sort()})+"\n");
}
if (codes.size) {
  // Do not preserve the mapping of code to character or the order of the query.
  writeFileSync(new URL("../src/data/showroom-matches.json", import.meta.url),
    JSON.stringify({date,codes:[...codes].sort()})+"\n");
}
writeFileSync(target, JSON.stringify(output)+"\n");
console.log({date, profiles:input.length, equipped, overrides, displays:Object.keys(displays).length, firstCharacters:firstCodes.size});
