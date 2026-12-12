-- BLACKOUT: ejecutar COMPLETO en SQLyog despues de verificar la conexion TLS.
-- Conserva datos existentes. No cambia contrasenas, personajes ni saldos.
-- Requiere los usuarios web ya creados y permisos para vistas y GRANT.
-- BLACKOUT | PREPARAR VOTE COINS Y CLASIFICACIONES | 12-12-2026
-- Ejecutar TODO el archivo en SQLyog con la cuenta administradora.
-- Requiere las bases y los usuarios web ya creados en los pasos anteriores.
-- Crea tablas si faltan, actualiza vistas de lectura y concede permisos limitados.
-- No modifica personajes, no cambia contrasenas y no asigna puntos.
-- Puede ejecutarse de nuevo: conserva todos los registros existentes.
-- Al terminar devuelve UNA celda: preparacion_web_json.
-- Las tablas mensuales no reconstruyen meses antiguos: requieren el modulo del juego.

USE `acore_auth`;

CREATE TABLE IF NOT EXISTS `blackout_vote_click` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `portal_user_id` bigint NOT NULL,
  `provider_key` varchar(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `request_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `points` tinyint unsigned NOT NULL DEFAULT 1,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_bvc_account_click` (`portal_user_id`, `request_id`),
  KEY `idx_bvc_balance` (`portal_user_id`, `points`),
  KEY `idx_bvc_history` (`portal_user_id`, `created_at`, `id`),
  CONSTRAINT `fk_bvc_account` FOREIGN KEY (`portal_user_id`)
    REFERENCES `blackout_portal_user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `chk_bvc_one_coin` CHECK (`points` = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

GRANT SELECT, INSERT ON `acore_auth`.`blackout_vote_click`
  TO 'blackout_vote_web'@'%';

USE `acore_characters_new`;

CREATE TABLE IF NOT EXISTS `blackout_ranking_session` (
  `session_key` char(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `guid` int unsigned NOT NULL,
  `month_start` date NOT NULL,
  `pvp_kills` bigint unsigned NOT NULL DEFAULT 0,
  `creature_kills` bigint unsigned NOT NULL DEFAULT 0,
  `played_ms` bigint unsigned NOT NULL DEFAULT 0,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`session_key`, `guid`, `month_start`),
  KEY `ranking_month_character` (`month_start`, `guid`),
  CONSTRAINT `ranking_first_day` CHECK (DAYOFMONTH(`month_start`) = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `blackout_ranking_status` (
  `id` tinyint unsigned NOT NULL,
  `started_at` datetime(6) NOT NULL,
  `last_seen_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `ranking_single_status` CHECK (`id` = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Solo columnas necesarias para las clasificaciones, sin tokens de sesion.
CREATE OR REPLACE SQL SECURITY DEFINER VIEW `blackout_armory`.`ranking_activity_public` AS
SELECT guid, month_start, pvp_kills, creature_kills, played_ms
FROM `acore_characters_new`.`blackout_ranking_session`;

CREATE OR REPLACE SQL SECURITY DEFINER VIEW `blackout_armory`.`ranking_status_public` AS
SELECT started_at, last_seen_at
FROM `acore_characters_new`.`blackout_ranking_status`
WHERE id = 1;

-- Extrae solo GUID. No publica playersInfo, cuentas ni IP de jugadores.
-- Las fechas de estos registros conservan la hora local del servidor.
CREATE OR REPLACE SQL SECURITY DEFINER VIEW `blackout_armory`.`ranking_encounters_public` AS
SELECT DISTINCT e.time AS occurred_local, e.map, e.difficulty, e.creditEntry,
  CAST(SUBSTRING(REGEXP_SUBSTR(j.player_line, 'Low: [0-9]+'), 6) AS UNSIGNED) AS guid
FROM `acore_characters_new`.`log_encounter` e
JOIN JSON_TABLE(
  CONCAT('[', REPLACE(JSON_QUOTE(e.playersInfo), CHAR(92,110), CHAR(34,44,34)), ']'),
  '$[*]' COLUMNS (player_line TEXT PATH '$')
) AS j
WHERE e.creditType = 0 AND j.player_line REGEXP 'Low: [0-9]+';

-- Un puesto por cuenta web. Un personaje representativo evita multiplicar votos.
-- La API no devuelve account_sort ni nombres de acceso.
CREATE OR REPLACE SQL SECURITY DEFINER VIEW `blackout_armory`.`ranking_votes_public` AS
SELECT DATE_FORMAT(v.created_at, '%Y-%m-01') AS month_start,
  v.portal_user_id AS account_sort, c.guid, c.name, c.class AS class_id,
  SUM(v.points) AS score
FROM `acore_auth`.`blackout_vote_click` v
JOIN `acore_auth`.`blackout_portal_user` u ON u.id = v.portal_user_id
LEFT JOIN `acore_characters_new`.`characters` c
  ON c.account = u.account_id
  AND c.guid = (
    SELECT MIN(c2.guid)
    FROM `acore_characters_new`.`characters` c2
    WHERE c2.account = u.account_id
      AND (c2.deleteDate IS NULL OR c2.deleteDate = 0)
      AND c2.name <> ''
  )
GROUP BY DATE_FORMAT(v.created_at, '%Y-%m-01'), v.portal_user_id,
  c.guid, c.name, c.class;

GRANT SELECT ON `blackout_armory`.`ranking_activity_public` TO 'blackout_armory_web'@'%';
GRANT SELECT ON `blackout_armory`.`ranking_status_public` TO 'blackout_armory_web'@'%';
GRANT SELECT ON `blackout_armory`.`ranking_encounters_public` TO 'blackout_armory_web'@'%';
GRANT SELECT ON `blackout_armory`.`ranking_votes_public` TO 'blackout_armory_web'@'%';

-- Copia esta unica celda al chat. No contiene contrasenas ni IP de jugadores.
SELECT JSON_OBJECT(
  'version', 1,
  'utc', UTC_TIMESTAMP(6),
  'mysql', VERSION(),
  'tabla_clics', (SELECT COUNT(*) FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = 'acore_auth' AND TABLE_NAME = 'blackout_vote_click'),
  'tablas_mensuales', (SELECT COUNT(*) FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = 'acore_characters_new'
      AND TABLE_NAME IN ('blackout_ranking_session', 'blackout_ranking_status')),
  'vistas_mensuales', (SELECT COUNT(*) FROM information_schema.VIEWS
    WHERE TABLE_SCHEMA = 'blackout_armory'
      AND TABLE_NAME IN ('ranking_activity_public', 'ranking_status_public',
        'ranking_encounters_public', 'ranking_votes_public')),
  'clics_guardados', (SELECT COUNT(*) FROM `acore_auth`.`blackout_vote_click`),
  'seguimiento_iniciado', (SELECT COUNT(*) FROM `acore_characters_new`.`blackout_ranking_status` WHERE id = 1),
  'registros_mensuales', (SELECT COUNT(*) FROM `acore_characters_new`.`blackout_ranking_session`),
  'jefes_registrados', (SELECT COUNT(*) FROM `acore_characters_new`.`log_encounter` WHERE creditType = 0),
  'participaciones_jefes', (SELECT COUNT(*) FROM `blackout_armory`.`ranking_encounters_public`),
  'personajes_actuales', (SELECT COUNT(*) FROM `acore_characters_new`.`characters`
    WHERE account > 0 AND name <> '' AND (deleteDate IS NULL OR deleteDate = 0))
) AS preparacion_web_json;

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

GRANT SELECT (`id`, `account_id`, `username`) ON `acore_auth`.`blackout_portal_user` TO 'blackout_vote_web'@'%';
