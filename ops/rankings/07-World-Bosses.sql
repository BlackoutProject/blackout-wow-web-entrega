-- Para el módulo de juego actualizado, después del paso 03.
-- Ejecutar solo en una copia de pruebas antes de instalar en el reino.
-- No importa encuentros de banda, no escribe en las tablas de personajes.
CREATE TABLE IF NOT EXISTS acore_characters_new.blackout_world_boss_session (
  session_key CHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  guid INT UNSIGNED NOT NULL,
  month_start DATE NOT NULL,
  npc_entry INT UNSIGNED NOT NULL,
  kills BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (session_key, guid, month_start, npc_entry),
  KEY world_boss_month_entry (month_start, npc_entry, guid),
  CONSTRAINT world_boss_valid_month CHECK (DAYOFMONTH(month_start) = 1),
  CONSTRAINT world_boss_positive CHECK (kills > 0)
) ENGINE=InnoDB;

CREATE OR REPLACE SQL SECURITY DEFINER VIEW blackout_armory.ranking_world_boss_public AS
SELECT guid, month_start, npc_entry, kills
FROM acore_characters_new.blackout_world_boss_session;

GRANT SELECT ON blackout_armory.ranking_world_boss_public TO 'blackout_armory_web'@'%';
