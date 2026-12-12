-- SQLyog: ejecutar completo. Vistas de lectura para datos actuales del showroom.
-- No modifica personajes, equipo, puntos, ni el catalogo del juego.
-- No concede escritura a la web y no publica cuentas ni direcciones IP.
CREATE OR REPLACE SQL SECURITY DEFINER VIEW blackout_armory.appearance_public AS
SELECT 'new' AS source, c.guid, c.race, c.gender, c.class AS classId,
  c.skin, c.face, c.hairStyle, c.hairColor, c.facialStyle,
  (c.playerFlags & 1024) = 0 AS showHelm,
  (c.playerFlags & 2048) = 0 AS showCloak
FROM acore_characters_new.characters c
WHERE (c.deleteDate IS NULL OR c.deleteDate=0) AND c.account>0;

CREATE OR REPLACE SQL SECURITY DEFINER VIEW blackout_armory.equipment_visuals_public AS
SELECT 'new' AS source, i.guid, i.slot, ii.itemEntry AS entry,
  t.displayid AS display_id, t.InventoryType AS inventory_type,
  CAST(SUBSTRING_INDEX(ii.enchantments, ' ', 1) AS UNSIGNED) AS enchant_id
FROM acore_characters_new.character_inventory i
JOIN acore_characters_new.characters c ON c.guid=i.guid
JOIN acore_characters_new.item_instance ii ON ii.guid=i.item AND ii.owner_guid=i.guid
LEFT JOIN acore_world_new.item_template t ON t.entry=ii.itemEntry
WHERE i.bag=0 AND i.slot BETWEEN 0 AND 18
  AND (c.deleteDate IS NULL OR c.deleteDate=0) AND c.account>0;

CREATE OR REPLACE SQL SECURITY DEFINER VIEW blackout_armory.transmogs_public AS
SELECT 'new' AS source, i.guid, i.slot, ii.itemEntry AS entry,
  tm.FakeEntry AS appearance_entry, t.entry AS template_entry,
  t.displayid AS display_id, t.InventoryType AS inventory_type,
  t.name, es.Name AS name_es, pt.Name AS name_pt
FROM acore_characters_new.character_inventory i
JOIN acore_characters_new.characters c ON c.guid=i.guid
JOIN acore_characters_new.item_instance ii ON ii.guid=i.item AND ii.owner_guid=i.guid
JOIN acore_characters_new.custom_transmogrification tm ON tm.GUID=ii.guid AND tm.Owner=i.guid
LEFT JOIN acore_world_new.item_template t ON t.entry=tm.FakeEntry
LEFT JOIN acore_world_new.item_template_locale es ON es.ID=t.entry AND es.locale='esES'
LEFT JOIN acore_world_new.item_template_locale pt ON pt.ID=t.entry AND pt.locale='ptBR'
WHERE i.bag=0 AND i.slot BETWEEN 0 AND 18 AND tm.FakeEntry>0
  AND (c.deleteDate IS NULL OR c.deleteDate=0) AND c.account>0;

-- Mismos candidatos que el showroom actual: Donor y token 70099.
CREATE OR REPLACE SQL SECURITY DEFINER VIEW blackout_armory.donor_catalog_public AS
SELECT t.entry, t.entry AS template_entry, t.name, t.description,
  t.Quality AS quality, t.displayid AS display_id, t.InventoryType AS inventory_type,
  t.class AS item_class, t.subclass AS item_subclass,
  t.AllowableClass AS allowable_class, t.AllowableRace AS allowable_race,
  t.ItemLevel AS item_level, t.RequiredLevel AS required_level,
  t.armor, t.delay, t.dmg_min1, t.dmg_max1,
  t.ContainerSlots AS container_slots, t.StatsCount AS stats_count,
  t.stat_type1,t.stat_value1,t.stat_type2,t.stat_value2,
  t.stat_type3,t.stat_value3,t.stat_type4,t.stat_value4,
  t.stat_type5,t.stat_value5,t.stat_type6,t.stat_value6,
  t.stat_type7,t.stat_value7,t.stat_type8,t.stat_value8,
  t.stat_type9,t.stat_value9,t.stat_type10,t.stat_value10,
  t.spellid_1,t.spelltrigger_1,t.spellid_2,t.spelltrigger_2,
  t.spellid_3,t.spelltrigger_3,t.spellid_4,t.spelltrigger_4,
  t.spellid_5,t.spelltrigger_5
FROM acore_world_new.item_template t
WHERE LOWER(t.name) LIKE '%donor%' OR t.entry=70099;

GRANT SELECT ON blackout_armory.appearance_public TO 'blackout_armory_web'@'%';
GRANT SELECT ON blackout_armory.equipment_visuals_public TO 'blackout_armory_web'@'%';
GRANT SELECT ON blackout_armory.transmogs_public TO 'blackout_armory_web'@'%';
GRANT SELECT ON blackout_armory.donor_catalog_public TO 'blackout_armory_web'@'%';

-- Un solo resultado, con recuentos actuales; no exporta informacion privada.
SELECT JSON_OBJECT(
  'version',1,'utc',UTC_TIMESTAMP(6),
  'cuentas_juego',(SELECT accounts FROM blackout_armory.totals_public),
  'personajes_totales',(SELECT COUNT(*) FROM blackout_armory.characters_public),
  'personajes_actuales',(SELECT COUNT(*) FROM blackout_armory.characters_public WHERE source='new'),
  'personajes_anteriores',(SELECT COUNT(*) FROM blackout_armory.characters_public WHERE source='original'),
  'censo',COALESCE((SELECT JSON_ARRAYAGG(JSON_OBJECT(
    'origen',d.source,'raza',d.race,'clase',d.class_id,'personajes',d.amount
  )) FROM (SELECT source,race,class_id,COUNT(*) AS amount
    FROM blackout_armory.characters_public GROUP BY source,race,class_id) d),JSON_ARRAY()),
  'personajes_con_apariencia',(SELECT COUNT(*) FROM blackout_armory.appearance_public),
  'personajes_actuales_con_stats',(SELECT COUNT(*) FROM blackout_armory.stats_public WHERE source='new'),
  'equipo_actual',(SELECT COUNT(*) FROM blackout_armory.equipment_public WHERE source='new'),
  'equipo_sin_catalogo',(SELECT COUNT(*) FROM blackout_armory.equipment_public WHERE source='new' AND template_entry IS NULL),
  'transmogs',(SELECT COUNT(*) FROM blackout_armory.transmogs_public),
  'transmogs_sin_modelo',(SELECT COUNT(*) FROM blackout_armory.transmogs_public WHERE display_id IS NULL OR display_id=0),
  'objetos_showroom',(SELECT COUNT(*) FROM blackout_armory.donor_catalog_public)
) AS datos_actuales_web_json;
