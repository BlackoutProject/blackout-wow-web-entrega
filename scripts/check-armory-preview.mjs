import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { profileVisuals } from "../src/lib/armory/profile-visuals.ts";
import { readPreviewAsset, hasPreviewAsset, hasEquipmentTextures, warmBodyPack } from "../src/lib/armory/preview-assets.ts";
import { includeFeet, repairEyeGlow } from "../src/lib/armory/model-parts.ts";
import { parseM2, parseSkin, AssetManager, GameData, ITEM_TEXTURE_SLOTS } from "@roboto_/wotlk-viewer-core";

const character = { source: "new", guid: 3, name: "Pewpewpain", race: 10, gender: 0, class_id: 6 };
const gear = [{ slot: 0, entry: 420988, inventory_type: 1 }];

test("the wardrobe and both character directories are from the same realm export", () => {
  const load = name => JSON.parse(readFileSync("src/data/" + name + ".json", "utf8"));
  const outfits = load("armory-visuals");
  const showroom = load("showroom-matches");
  const first = load("rankings/first-characters");
  assert.ok(Number.isFinite(Date.parse(outfits.date)));
  assert.equal(showroom.codes.length, Object.keys(outfits.profiles).length);
  assert.ok(first.codes.length > 0 && first.codes.length <= showroom.codes.length);
  for (const directory of [showroom, first]) {
    assert.equal(directory.date, outfits.date);
    assert.equal(new Set(directory.codes).size, directory.codes.length);
    assert.deepEqual(directory.codes, [...directory.codes].sort());
    assert.ok(directory.codes.every(code => /^[a-f0-9]{64}$/.test(code)));
  }
});

test("saved appearance requires an exact identity and cosmetics require a matching slot and entry", () => {
  const visual = profileVisuals(character, gear, undefined, null, "es");
  assert.equal(visual.appearance.preview.savedAt, JSON.parse(readFileSync("src/data/armory-visuals.json")).date);
  assert.equal(visual.appearance.items[0].itemEntry, gear[0].entry);
  assert.equal(visual.transmogs.length, 1);
  assert.equal(visual.transmogs[0].appearanceEntry, 32235);
  assert.notEqual(visual.appearance.items[0].displayId, visual.transmogs[0].displayId);
  assert.ok(!("display_id" in gear[0]));
  for (const change of [{name:"New"}, {gender:1}, {race:1}, {class_id:1}, {guid:999999}]) {
    const other = profileVisuals({...character, ...change}, gear, undefined, null, "es");
    assert.equal(other.appearance.preview.base, true);
    assert.equal(other.appearance.preview.savedAt, undefined);
    assert.equal(other.transmogs, null);
  }
  assert.equal(profileVisuals({...character,gender:null},gear,undefined,null,"en").appearance,null);
  assert.deepEqual(profileVisuals(character, [{...gear[0],entry:421068}], undefined, null, "en").transmogs, []);
});

test("live visuals and an explicitly empty transmog list take precedence", () => {
  const body = { race:10, gender:0, classId:6, skin:1, face:3, hairStyle:0, hairColor:1, facialStyle:0, showHelm:false, showCloak:true };
  const live = profileVisuals(character, [{...gear[0],display_id:33,enchant_id:0}], body, [], "pt");
  assert.equal(live.appearance.face, 3);
  assert.equal(live.appearance.items[0].displayId, 33);
  assert.equal(live.appearance.preview, undefined);
  assert.deepEqual(live.transmogs, []);
});

test("every indexed range resolves to an intact pack and web textures are WebP", () => {
  const index = JSON.parse(readFileSync("public/armory-v1/index.json"));
  const hashes = new Map();
  let separateFeet = 0;
  for (const [file,[id,offset,size]] of Object.entries(index)) {
    assert.match(id, /^[a-f0-9]{20}$/);
    if (!hashes.has(id)) {
      const gzip = readFileSync("public/armory-v1/" + id + ".pack");
      assert.equal(createHash("sha256").update(gzip).digest("hex").slice(0,20),id);
      hashes.set(id,gunzipSync(gzip));
    }
    const pack = hashes.get(id);
    assert.ok(offset>=0 && size>0 && offset+size<=pack.length,file);
    if (file.endsWith(".blp")) assert.equal(pack.toString("ascii",offset+8,offset+12),"WEBP", file);
    if (file.endsWith(".dbc")) assert.equal(pack.toString("ascii",offset,offset+4),"WDBC",file);
    if (file.startsWith("character/") && file.endsWith(".skin")) {
      const skin = parseSkin(pack.buffer.slice(pack.byteOffset + offset, pack.byteOffset + offset + size));
      // The old human and orc files parse successfully but lose the face
      // with Blackout's HD texture layout. Validate the matching client pair.
      if (/^character\/(human|orc)\/male\//.test(file)) {
        const model = file.replace(/00\.skin$/, ".m2");
        assert.equal(index[model][0], id);
        assert.ok(index[file.replace(/[^/]+$/, "deathknighteyeglow.blp")]);
        const body = skin.submeshes.filter(part => part.id === 0);
        assert.ok(body.length >= 4 && body.reduce((n,part)=>n+part.vertexCount,0) > 2500, file);
      }
      const materials = skin.batches.map(() => ({ visible: false }));
      includeFeet({ model: { skin }, materials });
      if (materials.some(material => material.visible)) separateFeet++;
      for (const [i, batch] of skin.batches.entries()) {
        const part = skin.submeshes[batch.submeshIndex];
        if (part.id >= 2000) assert.equal(materials[i].visible, part.center[2] < 0.1, file);
        else assert.equal(materials[i].visible, false, file);
      }
    }
  }
  assert.equal(Object.keys(index).filter(k=>/^character\/.+\.m2$/.test(k)).length,20);
  assert.equal(separateFeet,9);
});

test("the viewer shares the table download and avoids remote probes for missing assets", async context => {
  const mock = context.mock.method(globalThis, "fetch", async url => new Response(readFileSync("public" + url)));
  const [left,right] = await Promise.all(["DBFilesClient\\ChrRaces.dbc","dbfilesclient/itemdisplayinfo.dbc"].map(p=>readPreviewAsset(p)));
  for (const table of [left,right]) assert.equal(Buffer.from(table).toString("ascii",0,4),"WDBC");
  assert.equal(await hasPreviewAsset("missing.blp"),false);
  assert.equal(await readPreviewAsset("missing.blp"),null);
  assert.equal(mock.mock.callCount(),2);
  assert.equal(mock.mock.calls[0].arguments[1].cache, "no-cache");
  assert.equal(mock.mock.calls[1].arguments[1].cache, "default");
  const tabard = "item/texturecomponents/torsouppertexture/tabard_a_52argentcrusade_chest_tu_";
  assert.equal(await hasPreviewAsset(tabard + "f.blp"),false);
  assert.equal(await hasPreviewAsset(tabard + "u.blp"),true);
  assert.deepEqual(await readPreviewAsset(tabard + "u.blp"),await readPreviewAsset(tabard + "m.blp"));
  assert.equal(await hasPreviewAsset(tabard + "missing_u.blp"),false);
});

test("the selected body shares its pack with the viewer and survives an outfit of small packs", async context => {
  const mock = context.mock.method(globalThis, "fetch", async url => new Response(readFileSync("public" + url)));
  const index = JSON.parse(readFileSync("public/armory-v1/index.json", "utf8"));
  const model = "character/nightelf/male/nightelfmale.m2";
  const bodyPack = index[model][0];
  await Promise.all([warmBodyPack(4, 0), warmBodyPack(4, 0)]);
  assert.equal(mock.mock.calls.filter(c=>c.arguments[0].includes(bodyPack)).length, 1);
  const icons = new Map();
  for (const [file, [id]] of Object.entries(index)) {
    if (file.startsWith("interface/icons/")) icons.set(id, file);
    if (icons.size === 24) break;
  }
  assert.equal(icons.size,24);
  for (const file of icons.values()) assert.ok(await readPreviewAsset(file));
  assert.ok(await readPreviewAsset(model));
  assert.equal(mock.mock.calls.filter(c=>c.arguments[0].includes(bodyPack)).length, 1);
  const requests = mock.mock.callCount();
  await warmBodyPack(9, 0);
  await assert.rejects(warmBodyPack(1, 0, AbortSignal.abort()), {name:"AbortError"});
  assert.equal(mock.mock.callCount(), requests);
});

test("the viewer resolves a weapon reflection followed by a TXAC chunk", async context => {
  context.mock.method(globalThis, "fetch", async url => new Response(readFileSync("public" + url)));
  const file = "Item\\ObjectComponents\\Weapon\\FresnelReflect3.blp";
  const reflection = await readPreviewAsset(file);
  assert.ok(reflection);
  assert.deepEqual(await readPreviewAsset(file + "\u00ffTXAC\n"), reflection);
  assert.equal(await readPreviewAsset(file + ".other"), null);
});

test("HD texture fallbacks retain both halves of a face and prefer exact colours", async context => {
  context.mock.method(globalThis, "fetch", async url => new Response(readFileSync("public" + url)));
  const pairs = [
    ["draenei/male/facial*hair02", "15", "03"],
    ["draenei/male/facial*hair02", "18", "01"],
    ["draenei/male/facial*hair04", "17", "08"],
    ["bloodelf/male/bloodelfmaleface*18", "47", "33"],
    ["bloodelf/male/bloodelfmaleface*18", "45", "33"],
    ["bloodelf/female/bloodelffemaleface*17", "50", "22"],
    ["orc/female/orcfemaleface*16", "30", "19"],
    ["scourge/female/scourgefemalenakedpelvisskin00", "24", "21"],
  ];
  const index = JSON.parse(readFileSync("public/armory-v1/index.json"));
  for (const [style, color, alternate] of pairs) {
    for (const half of style.includes("*") ? ["upper", "lower"] : [""]) {
      const base = "character/" + style.replace("*", half) + "_";
      const requested = base + color + ".blp";
      const expected = Object.hasOwn(index, requested) ? requested : base + alternate + ".blp";
      let substituted = false;
      const data = await readPreviewAsset(requested, undefined, () => { substituted = true; });
      assert.ok(data, requested);
      assert.equal(substituted, requested !== expected);
      assert.deepEqual(data, await readPreviewAsset(expected, undefined, () => assert.fail(expected)));
    }
  }
  assert.equal(await readPreviewAsset("character/human/male/bloodelfmalefaceupper18_47.blp"), null);
});

test("shirts, gloves and bracers retain the original piece when cosmetic layers are absent", async context => {
  context.mock.method(globalThis, "fetch", async url => new Response(readFileSync("public" + url)));
  const data = new GameData(new AssetManager({readFile:readPreviewAsset}));
  const displays = await data.itemDisplayInfo();
  for(const gender of [0,1]){
    const available = (slot, id) => hasEquipmentTextures(slot, displays.get(id).textures, gender, ITEM_TEXTURE_SLOTS);
    assert.equal(await available(3,3291),false);
    assert.equal(await available(3,21842),true);
    assert.equal(await hasEquipmentTextures(3,[],gender,ITEM_TEXTURE_SLOTS),true);
    assert.equal(await available(8,182712),false);
    assert.equal(await available(8,65296),true);
    assert.equal(await available(9,181512),false);
    assert.equal(await available(9,179199),false);
    assert.equal(await available(9,64694),true);
    assert.equal(await hasEquipmentTextures(8,["","", "unrelated_hand_texture"],gender,ITEM_TEXTURE_SLOTS),true);
  }
});

test("the fitting room has client display records for each of the 12 reported Blood Elf cosmetics", async context => {
  context.mock.method(globalThis, "fetch", async url => new Response(readFileSync("public" + url)));
  const data = new GameData(new AssetManager({readFile:readPreviewAsset}));
  const displays = await data.itemDisplayInfo();
  for (const id of [52634,185037,52962,167449,162446,136462,162447,132059,137049,152435,152435,171580]) {
    assert.ok(displays.has(id), "missing appearance " + id);
  }
});

test("both equipped hands resolve with the Blackout client catalog even without live display IDs", async context => {
  context.mock.method(globalThis, "fetch", async url => new Response(readFileSync("public" + url)));
  const {appearance} = profileVisuals({...character, guid: 999999, race: 2, class_id: 1}, [
    {slot: 15, entry: 421350, inventory_type: 17},
    {slot: 16, entry: 307510, inventory_type: 17},
  ], undefined, null, "es");
  assert.deepEqual(appearance.items.map(item => [item.slot,item.displayId]), [[15,49356],[16,40900]]);
  assert.equal(appearance.preview.incomplete,false);
  const data = new GameData(new AssetManager({readFile:readPreviewAsset}));
  const displays = await data.itemDisplayInfo();
  for (const {displayId} of appearance.items) assert.ok(displays.has(displayId));
  const prefix = "item/objectcomponents/weapon/axe_2h_northrend_c_01";
  for (const suffix of [".m2","00.skin","black.blp"]) assert.ok(await hasPreviewAsset(prefix+suffix));
});

test("only broken death knight eye layers use the shared glow across all character models", async context => {
  context.mock.method(globalThis, "fetch", async url => new Response(readFileSync("public" + url)));
  const index = JSON.parse(readFileSync("public/armory-v1/index.json", "utf8"));
  const models = Object.keys(index).filter(file => /^character\/.+\.m2$/.test(file));
  assert.equal(models.length, 20);
  for (const file of models) {
    const m2 = parseM2(await readPreviewAsset(file));
    const skin = parseSkin(await readPreviewAsset(file.replace(/\.m2$/, "00.skin")));
    const glow = {}, whiteTexture = {};
    const materials = skin.batches.map(() => ({
      visible: true,
      setTexture(layer, value) { assert.equal(layer, 0); this.applied = value; },
    }));
    const body = { model: { m2, skin }, materials };
    const elf = /^character\/(bloodelf|nightelf)\//.test(file);
    let requests = 0;
    await repairEyeGlow(body, { whiteTexture, async loadTexture(path) {
      requests++;
      assert.ok(await readPreviewAsset(path));
      return glow;
    } });
    assert.equal(requests, elf ? 1 : 0, file);
    const changed = materials.flatMap((material, i) =>
      material.applied === glow ? [skin.submeshes[skin.batches[i].submeshIndex].id] : []);
    assert.deepEqual(changed, elf ? [1703, 1703] : [], file);
    await repairEyeGlow(body, { whiteTexture, loadTexture: async () => whiteTexture });
    assert.deepEqual(materials.filter(m => !m.visible), materials.filter(m => m.applied === glow), file);
  }
});
