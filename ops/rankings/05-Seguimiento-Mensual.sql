-- BLACKOUT | Seguimiento mensual por contadores guardados en el juego | MySQL 8
-- Alternativa al modulo de sesiones. No activar los dos a la vez.
-- Requiere el paso 03, event_scheduler=ON y permiso EVENT sobre blackout_armory.
-- Solo se escribe en la tabla de clasificaciones. No modifica el juego ni las cuentas.
-- La primera lectura se programa para el siguiente multiplo de 5 minutos.
-- Para pausarlo: ALTER EVENT blackout_armory.blackout_sample_activity DISABLE;

CREATE TABLE IF NOT EXISTS blackout_armory.blackout_monthly_counters (
  month_start DATE NOT NULL,
  guid INT UNSIGNED NOT NULL,
  born BIGINT UNSIGNED NOT NULL,
  first_seen DATETIME NOT NULL,
  last_seen DATETIME NOT NULL,
  last_seconds BIGINT UNSIGNED NOT NULL,
  last_honor BIGINT UNSIGNED NOT NULL,
  last_npcs BIGINT UNSIGNED NOT NULL,
  played_seconds BIGINT UNSIGNED NOT NULL,
  honor_count BIGINT UNSIGNED NOT NULL,
  npc_count BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (month_start, guid, born)
) ENGINE=InnoDB;

-- Solo se publican las diferencias del mes. Oculta personajes borrados y GUID reutilizados.
CREATE OR REPLACE SQL SECURITY DEFINER VIEW blackout_armory.ranking_samples_public AS
SELECT s.month_start, s.guid, s.first_seen, s.last_seen, s.played_seconds * 1000 AS played_ms,
       s.honor_count AS pvp_kills, s.npc_count AS creature_kills
FROM blackout_armory.blackout_monthly_counters s
JOIN acore_characters_new.characters c ON c.guid=s.guid AND UNIX_TIMESTAMP(c.creation_date)=s.born
WHERE c.account>0 AND c.name<>'' AND COALESCE(c.deleteDate,0)=0
  AND NOT EXISTS (SELECT 1 FROM acore_auth.account_access a WHERE a.id=c.account AND a.gmlevel>0);

GRANT SELECT ON blackout_armory.ranking_samples_public TO 'blackout_armory_web'@'%';

-- Una misma lectura de medianoche cierra el mes anterior y abre el siguiente
-- con cero para los veteranos. Un personaje nacido ese mes parte de su creación.
-- El cierre solo actualiza filas existentes, nunca crea un histórico ficticio.
-- 4944 = bajas de criaturas. totalKills = bajas de honor. totaltime = segundos.
-- Si el juego reinicia un contador, se retoma desde su nuevo valor sin restar puntos.
SET @blackout_prior_zone = @@session.time_zone;
SET SESSION time_zone = '+00:00';
CREATE EVENT IF NOT EXISTS blackout_armory.blackout_sample_activity
ON SCHEDULE EVERY 5 MINUTE
STARTS CURRENT_TIMESTAMP + INTERVAL (300 - MOD(UNIX_TIMESTAMP(),300)) SECOND
ON COMPLETION PRESERVE ENABLE
DO
INSERT INTO blackout_armory.blackout_monthly_counters
  (month_start, guid, born, first_seen, last_seen, last_seconds, last_honor, last_npcs,
   played_seconds, honor_count, npc_count)
SELECT month_utc, character_id, created, sampled_at, sampled_at, seconds_now, honor_now, npcs_now,
       IF(new_this_month,seconds_now,0), IF(new_this_month,honor_now,0), IF(new_this_month,npcs_now,0)
FROM (
  SELECT CAST(DATE_FORMAT(UTC_TIMESTAMP(),'%Y-%m-01') AS DATE) - INTERVAL cut.closing MONTH AS month_utc,
         c.guid AS character_id, UNIX_TIMESTAMP(c.creation_date) AS created, UTC_TIMESTAMP() AS sampled_at,
         CAST(c.totaltime AS SIGNED) AS seconds_now, CAST(c.totalKills AS SIGNED) AS honor_now,
         CAST(COALESCE(p.counter,0) AS SIGNED) AS npcs_now,
         UNIX_TIMESTAMP(c.creation_date) >= UNIX_TIMESTAMP() - (DAYOFMONTH(UTC_DATE())-1)*86400 - TIME_TO_SEC(UTC_TIME()) AS new_this_month
  FROM acore_characters_new.characters c
  CROSS JOIN (SELECT 0 AS closing UNION ALL SELECT 1) cut
  LEFT JOIN blackout_armory.blackout_monthly_counters prev
    ON cut.closing=1 AND prev.guid=c.guid AND prev.born=UNIX_TIMESTAMP(c.creation_date)
   AND prev.month_start=CAST(DATE_FORMAT(UTC_TIMESTAMP(),'%Y-%m-01') AS DATE) - INTERVAL 1 MONTH
  LEFT JOIN acore_characters_new.character_achievement_progress p ON p.guid=c.guid AND p.criteria=4944
  WHERE c.account>0 AND c.name<>'' AND COALESCE(c.deleteDate,0)=0
    AND (cut.closing=0 OR (DAYOFMONTH(UTC_DATE())=1 AND TIME_TO_SEC(UTC_TIME())<60
         AND prev.guid IS NOT NULL AND prev.last_seen<UTC_DATE()))
    AND UNIX_TIMESTAMP(c.creation_date) BETWEEN 1 AND UNIX_TIMESTAMP()
    AND c.totaltime <= UNIX_TIMESTAMP() - UNIX_TIMESTAMP(c.creation_date)
    AND NOT EXISTS (SELECT 1 FROM acore_auth.account_access a WHERE a.id=c.account AND a.gmlevel>0)
    AND NOT EXISTS (SELECT 1 FROM acore_characters_new.blackout_ranking_status WHERE id=1)
) AS samples
WHERE TRUE
ON DUPLICATE KEY UPDATE
  played_seconds=played_seconds + GREATEST(0,seconds_now-CAST(last_seconds AS SIGNED)),
  honor_count=honor_count + GREATEST(0,honor_now-CAST(last_honor AS SIGNED)),
  npc_count=npc_count + GREATEST(0,npcs_now-CAST(last_npcs AS SIGNED)),
  last_seconds=seconds_now, last_honor=honor_now, last_npcs=npcs_now, last_seen=sampled_at;

SET SESSION time_zone = @blackout_prior_zone;

SELECT @@event_scheduler AS programador, STATUS AS estado, STARTS AS inicio_local, LAST_EXECUTED AS ultima_lectura_local
FROM information_schema.EVENTS WHERE EVENT_SCHEMA='blackout_armory' AND EVENT_NAME='blackout_sample_activity';
