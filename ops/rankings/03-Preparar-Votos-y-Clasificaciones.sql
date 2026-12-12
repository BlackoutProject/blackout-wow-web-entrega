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
