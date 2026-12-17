-- Panel privado de actividad de Blackout. MySQL 8. Ejecución única en SQLyog.
-- No modifica registros de cuentas, personajes, permisos de jugadores ni votos.
-- Solo se conservan totales por día. No se guardan IP, rutas ni identificadores.
CREATE TABLE IF NOT EXISTS blackout_armory.daily_web_visits (
  day_utc DATE PRIMARY KEY,
  browsers BIGINT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE PROCEDURE IF NOT EXISTS blackout_armory.record_daily_visit()
SQL SECURITY DEFINER MODIFIES SQL DATA
INSERT INTO blackout_armory.daily_web_visits(day_utc, browsers)
VALUES (UTC_DATE(), 1) ON DUPLICATE KEY UPDATE browsers = browsers + 1;

-- Las pestañas antiguas siguen llamando a record_daily_visit. Las nuevas
-- suman la página y, si corresponde, el navegador en una sola operación.
CREATE TABLE IF NOT EXISTS blackout_armory.daily_page_views (
  day_utc DATE PRIMARY KEY,
  browsers BIGINT UNSIGNED NOT NULL DEFAULT 0,
  page_views BIGINT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE PROCEDURE IF NOT EXISTS blackout_armory.record_page_view(IN first_today TINYINT)
SQL SECURITY DEFINER MODIFIES SQL DATA
INSERT INTO blackout_armory.daily_page_views(day_utc, browsers, page_views)
VALUES (UTC_DATE(), IF(first_today=1,1,0), 1)
ON DUPLICATE KEY UPDATE browsers = browsers + IF(first_today=1,1,0), page_views = page_views + 1;

-- Solo devuelve recuentos diarios. La cuenta debe seguir vinculada de forma única.
-- created_at es UTC. joindate solo tiene día. creation_date es TIMESTAMP.
CREATE PROCEDURE IF NOT EXISTS blackout_armory.read_owner_activity_v2(
  IN game_id BIGINT UNSIGNED, IN game_name VARCHAR(32))
SQL SECURITY DEFINER READS SQL DATA
WITH owner_link AS (
  SELECT a.id
  FROM acore_auth.account a JOIN acore_auth.blackout_portal_user p ON p.account_id=a.id
  WHERE a.id=game_id
    AND SHA2(CONCAT(a.id,':',UPPER(TRIM(a.username))),256)='dd78590fe96b225e0740ea5fa227b7d00693787e9fe37adab17ba021b049f2ab'
    AND CAST(UPPER(TRIM(a.username)) AS BINARY)=CAST(UPPER(game_name) AS BINARY)
    AND CAST(UPPER(TRIM(p.username)) AS BINARY)=CAST(UPPER(game_name) AS BINARY)
    AND NOT EXISTS(SELECT 1 FROM acore_auth.blackout_portal_user p2 WHERE p2.account_id=a.id AND p2.id<>p.id)
), activity AS (
  SELECT DATE(created_at) AS dt, 'web' AS metric, COUNT(*) AS n
    FROM acore_auth.blackout_portal_user WHERE created_at IS NOT NULL GROUP BY 1
  UNION ALL SELECT joindate, 'game', COUNT(*) FROM acore_auth.account WHERE joindate IS NOT NULL GROUP BY 1
  UNION ALL SELECT DATE(TIMESTAMPADD(SECOND,UNIX_TIMESTAMP(creation_date),'1970-01-01')), 'characters', COUNT(*)
    FROM acore_characters_new.characters WHERE creation_date IS NOT NULL GROUP BY 1
  UNION ALL SELECT day_utc, 'visitors', browsers FROM blackout_armory.daily_web_visits
  UNION ALL SELECT day_utc, 'visitors', browsers FROM blackout_armory.daily_page_views
  UNION ALL SELECT day_utc, 'views', page_views FROM blackout_armory.daily_page_views
)
SELECT DATE_FORMAT(dt,'%Y-%m-%d') AS day_key, metric, SUM(n) AS n FROM activity
WHERE dt BETWEEN '2000-01-01' AND UTC_DATE() AND EXISTS (SELECT 1 FROM owner_link)
GROUP BY dt,metric;

GRANT EXECUTE ON PROCEDURE blackout_armory.record_daily_visit TO 'blackout_armory_web'@'%';
GRANT EXECUTE ON PROCEDURE blackout_armory.record_page_view TO 'blackout_armory_web'@'%';
GRANT EXECUTE ON PROCEDURE blackout_armory.read_owner_activity_v2 TO 'blackout_armory_web'@'%';
