-- BLACKOUT | VOTE COINS POR CUENTA WEB | 08-12-2026
-- Cada clic ELEGIBLE suma 1 punto; no requiere confirmar el voto externo.
-- Desde 12/12/2026 el servidor web aplica la espera propia de cada directorio.
-- Las fechas existentes permiten calcular la espera sin cambiar esta tabla.
-- Ejecutar COMPLETO en la base acore_auth. Crea una sola tabla nueva.
-- No cambia personajes, cuentas, puntos Donor ni votos confirmados anteriores.
-- Ejecutarlo NO concede puntos. La web debe tener configurada la conexion privada.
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

SELECT TABLE_NAME AS tabla_preparada
FROM information_schema.TABLES
WHERE TABLE_SCHEMA='acore_auth' AND TABLE_NAME='blackout_vote_click';
