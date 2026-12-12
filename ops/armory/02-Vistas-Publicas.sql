-- BLACKOUT: vistas públicas para la Armería / MySQL 8.4.
-- Ejecutar como administrador. No altera personajes, objetos ni cuentas.
-- Usa acore_characters_new (actividad comprobada el 07/12/2026).
-- Comprobar que CharacterDatabaseInfo del worldserver apunta a esa base.
-- Las vistas no publican cuentas individuales, correos, IP, contraseñas ni notas.
CREATE DATABASE IF NOT EXISTS blackout_armory
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

CREATE OR REPLACE SQL SECURITY DEFINER VIEW blackout_armory.characters_public AS
SELECT c.guid, c.name, c.race, c.class AS class_id, c.gender, c.level,
       g.name AS guild_name
FROM acore_characters_new.characters c
LEFT JOIN acore_characters_new.guild_member gm ON gm.guid = c.guid
LEFT JOIN acore_characters_new.guild g ON g.guildid = gm.guildid
WHERE (c.deleteDate IS NULL OR c.deleteDate = 0) AND c.account > 0;

CREATE OR REPLACE SQL SECURITY DEFINER VIEW blackout_armory.totals_public AS
SELECT (SELECT COUNT(*) FROM acore_auth.account) AS accounts,
       (SELECT COUNT(*) FROM blackout_armory.characters_public) AS characters;

CREATE OR REPLACE SQL SECURITY DEFINER VIEW blackout_armory.stats_public AS
SELECT s.guid, s.maxhealth, s.strength, s.agility, s.stamina, s.intellect, s.spirit, s.armor, s.attackPower, s.rangedAttackPower, s.spellPower, s.resilience, s.blockPct, s.dodgePct, s.parryPct, s.critPct, s.rangedCritPct, s.spellCritPct
FROM acore_characters_new.character_stats s
JOIN blackout_armory.characters_public c ON c.guid = s.guid;

CREATE OR REPLACE SQL SECURITY DEFINER VIEW blackout_armory.equipment_public AS
SELECT i.guid, i.slot, ii.itemEntry AS entry,
       t.entry AS template_entry, t.name,
       es.Name AS name_es, pt.Name AS name_pt,
       t.description, es.Description AS description_es, pt.Description AS description_pt,
       t.Quality AS quality, t.ItemLevel AS item_level,
       t.RequiredLevel AS required_level, t.InventoryType AS inventory_type,
       t.armor, t.delay, t.dmg_min1, t.dmg_max1, t.dmg_min2, t.dmg_max2,
       t.StatsCount AS stats_count,
       t.stat_type1, t.stat_value1,
       t.stat_type2, t.stat_value2,
       t.stat_type3, t.stat_value3,
       t.stat_type4, t.stat_value4,
       t.stat_type5, t.stat_value5,
       t.stat_type6, t.stat_value6,
       t.stat_type7, t.stat_value7,
       t.stat_type8, t.stat_value8,
       t.stat_type9, t.stat_value9,
       t.stat_type10, t.stat_value10
FROM acore_characters_new.character_inventory i
JOIN blackout_armory.characters_public c ON c.guid = i.guid
JOIN acore_characters_new.item_instance ii ON ii.guid = i.item AND ii.owner_guid = i.guid
LEFT JOIN acore_world_new.item_template t ON t.entry = ii.itemEntry
LEFT JOIN acore_world_new.item_template_locale es ON es.ID = t.entry AND es.locale = 'esES'
LEFT JOIN acore_world_new.item_template_locale pt ON pt.ID = t.entry AND pt.locale = 'ptBR'
WHERE i.bag = 0 AND i.slot BETWEEN 0 AND 18;

-- Resultados de comprobación: copiar estas dos tablas, no credenciales.
SELECT * FROM blackout_armory.totals_public;
SELECT (SELECT COUNT(*) FROM blackout_armory.equipment_public) AS piezas_equipadas,
       (SELECT COUNT(*) FROM blackout_armory.stats_public) AS personajes_con_stats;
