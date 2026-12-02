-- BLACKOUT-WOW | PUNTOS DE VOTACION | PREPARACION DE LA BASE DE DATOS
-- Destino: MySQL 8.4, base acore_auth.
-- Ejecutar este archivo completo en SQLyog.
-- Crea SOLO tres tablas nuevas. No altera usuarios, personajes ni saldos existentes.
-- Los puntos se acumularan por cuenta WEB (blackout_portal_user.id).
-- No permite canjearlos en la tienda anterior ni concede puntos al ejecutarlo.
-- El SQL no valida votos externos por si solo: falta conectar el servicio web
-- y configurar la confirmacion de cada directorio antes de activar la votacion.

USE `acore_auth`;

CREATE TABLE IF NOT EXISTS `blackout_vote_provider` (
  `provider_key` varchar(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `display_name` varchar(80) NOT NULL,
  `listing_url` varchar(2048) NOT NULL,
  `points_enabled` tinyint unsigned NOT NULL DEFAULT 0,
  `cooldown_seconds` int unsigned DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`provider_key`),
  CONSTRAINT `chk_bvp_enabled` CHECK (`points_enabled` IN (0, 1)),
  CONSTRAINT `chk_bvp_ready` CHECK (
    `points_enabled` = 0 OR
    (`cooldown_seconds` IS NOT NULL AND `cooldown_seconds` > 0)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Un intento vincula el enlace de votacion a una cuenta autenticada.
-- token_hash: SHA-256 de un identificador aleatorio generado por el servidor.
-- Abrir el enlace solo crea un intento; NO suma puntos.
CREATE TABLE IF NOT EXISTS `blackout_vote_intent` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `portal_user_id` bigint NOT NULL,
  `provider_key` varchar(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `token_hash` binary(32) NOT NULL,
  `voter_fingerprint` binary(32) DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `expires_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_bvi_token` (`token_hash`),
  UNIQUE KEY `uq_bvi_owner_provider` (`id`, `portal_user_id`, `provider_key`),
  KEY `idx_bvi_owner_provider` (`portal_user_id`, `provider_key`, `created_at`),
  KEY `idx_bvi_provider` (`provider_key`),
  KEY `idx_bvi_expires` (`expires_at`),
  CONSTRAINT `fk_bvi_portal_user` FOREIGN KEY (`portal_user_id`)
    REFERENCES `blackout_portal_user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_bvi_provider` FOREIGN KEY (`provider_key`)
    REFERENCES `blackout_vote_provider` (`provider_key`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `chk_bvi_expiry` CHECK (`expires_at` > `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Solo el servicio web debe insertar aqui, DESPUES de verificar el voto real.
-- Un evento del proveedor y un intento solo pueden recibir un punto una vez.
-- El saldo de votos sera SUM(points), filtrado por la cuenta autenticada.
-- No hay una segunda copia del saldo que pueda desincronizarse.
CREATE TABLE IF NOT EXISTS `blackout_vote_ledger` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `portal_user_id` bigint NOT NULL,
  `provider_key` varchar(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `intent_id` bigint NOT NULL,
  `provider_event_hash` binary(32) NOT NULL,
  `points` tinyint unsigned NOT NULL DEFAULT 1,
  `provider_voted_at` datetime(6) DEFAULT NULL,
  `verified_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_bvl_event` (`provider_key`, `provider_event_hash`),
  UNIQUE KEY `uq_bvl_intent` (`intent_id`),
  KEY `idx_bvl_intent_owner` (`intent_id`, `portal_user_id`, `provider_key`),
  KEY `idx_bvl_balance` (`portal_user_id`, `points`),
  KEY `idx_bvl_history` (`portal_user_id`, `verified_at`, `id`),
  KEY `idx_bvl_provider_history` (`portal_user_id`, `provider_key`, `verified_at`),
  CONSTRAINT `fk_bvl_intent_owner` FOREIGN KEY (`intent_id`, `portal_user_id`, `provider_key`)
    REFERENCES `blackout_vote_intent` (`id`, `portal_user_id`, `provider_key`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `chk_bvl_one_point` CHECK (`points` = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Directorios localizados. Todos quedan DESACTIVADOS para puntos.
-- listing_url identifica la ficha; no sustituye al enlace de voto con seguimiento.
-- No se incluyen claves, contrasenas, URLs inventadas ni XtremeTop100 sin su ID.
-- Una segunda ejecucion conserva cualquier configuracion ya existente.
INSERT INTO `blackout_vote_provider` (`provider_key`, `display_name`, `listing_url`)
SELECT seeds.provider_key, seeds.display_name, seeds.listing_url
FROM (
  SELECT 'topg' AS provider_key, 'TopG' AS display_name,
    'https://www.topg.org/wow-private-servers/server-686666' AS listing_url
  UNION ALL SELECT 'gtop100', 'GTop100',
    'https://gtop100.com/World-of-Warcraft/server-106096'
  UNION ALL SELECT 'gametop', 'GameTop.gg',
    'https://gametop.gg/servers/world-of-warcraft/blackout-wow'
  UNION ALL SELECT 'ggserverlist', 'GGServerList',
    'https://ggserverlist.com/wow/server/blackout-wow-custom'
  UNION ALL SELECT 'gamestop200', 'GamesTop200',
    'https://www.gamestop200.com/details/937'
  UNION ALL SELECT 'gamingtop100', 'GamingTop100',
    'https://www.gamingtop100.net/server/70494/blackout-wow-255'
  UNION ALL SELECT 'epictop100', 'EpicTop100',
    'https://epictop100.com/vote/133'
  UNION ALL SELECT 'x100top', 'X100Top',
    'https://x100top.com/server/blackout-wow-custom/'
  UNION ALL SELECT 'topserver', 'TopServer.live',
    'https://topserver.live/blackout-wow-custom-wotlk-335'
  UNION ALL SELECT 'privateserverindex', 'PrivateServerIndex',
    'https://privateserverindex.com/server/blackout-wow'
  UNION ALL SELECT 'privateserverhub', 'PrivateServerHub',
    'https://www.privateserverhub.com/servers/blackout-wow'
) AS seeds
WHERE NOT EXISTS (
  SELECT 1 FROM `blackout_vote_provider` AS existing
  WHERE existing.provider_key = seeds.provider_key
);

-- Comprobacion final: deben aparecer tres tablas y once directorios desactivados
-- en la primera instalacion. No debe existir ningun voto de prueba en produccion.
SELECT TABLE_NAME AS tabla_preparada
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'acore_auth'
  AND TABLE_NAME IN (
    'blackout_vote_provider', 'blackout_vote_intent', 'blackout_vote_ledger'
  )
ORDER BY TABLE_NAME;

SELECT
  COUNT(*) AS directorios_preparados,
  COALESCE(SUM(points_enabled), 0) AS directorios_activados
FROM `blackout_vote_provider`;
