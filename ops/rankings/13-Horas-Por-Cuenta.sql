-- Blackout, horas por cuenta. Instalar una vez, solo con autorización.
-- No sustituye objetos existentes ni permite leer la tabla de cortes desde la web.
-- Se guardan lecturas del juego al cambio de mes UTC. Una captura tardía
-- se marca parcial. Para diciembre de 2026 se importa aparte el corte del día 12.
CREATE TABLE blackout_armory.blackout_hour_cuts (
  month_start DATE NOT NULL,
  observed_utc DATETIME NOT NULL,
  guid INT UNSIGNED NOT NULL,
  born BIGINT UNSIGNED NOT NULL,
  seconds_played BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY(month_start,guid,born),
  CHECK (DAYOFMONTH(month_start)=1)
) ENGINE=InnoDB;

SET @hours_prev_tz = @@session.time_zone;
SET SESSION time_zone = '+00:00';
CREATE EVENT blackout_armory.capture_account_hours
ON SCHEDULE EVERY 1 MONTH STARTS '2027-01-01 00:00:00'
ON COMPLETION PRESERVE ENABLE
DO
INSERT INTO blackout_armory.blackout_hour_cuts (month_start,observed_utc,guid,born,seconds_played)
SELECT UTC_DATE(),UTC_TIMESTAMP(),c.guid,UNIX_TIMESTAMP(c.creation_date),c.totaltime
FROM acore_characters_new.characters c
WHERE c.account>0 AND c.name<>'' AND COALESCE(c.deleteDate,0)=0
  AND UNIX_TIMESTAMP(c.creation_date) BETWEEN 1 AND UNIX_TIMESTAMP()
  AND DAYOFMONTH(UTC_DATE())=1
  AND NOT EXISTS (SELECT 1 FROM acore_auth.account_access staff
    WHERE staff.id=c.account AND staff.RealmID IN (-1,1) AND staff.gmlevel>0);
SET SESSION time_zone = @hours_prev_tz;

-- La web solo recibe los diez primeros de cada periodo con el GUID
-- del primer personaje activo, nunca el identificador de cuenta ni sus otros PJ.
CREATE SQL SECURITY DEFINER VIEW blackout_armory.ranking_account_hours_public AS
WITH roster AS (
  SELECT c.guid,c.account,UNIX_TIMESTAMP(c.creation_date) AS born,c.totaltime AS secs
  FROM acore_characters_new.characters c
  WHERE c.account>0 AND c.name<>'' AND COALESCE(c.deleteDate,0)=0
    AND NOT EXISTS (SELECT 1 FROM acore_auth.account_access staff
      WHERE staff.id=c.account AND staff.RealmID IN (-1,1) AND staff.gmlevel>0)
), periods AS (
  SELECT month_start,MAX(observed_utc) AS started
  FROM blackout_armory.blackout_hour_cuts GROUP BY month_start
), endings AS (
  SELECT p.month_start,p.started,r.guid,r.account,r.born,r.secs,UTC_TIMESTAMP() AS last_seen,0 AS late
  FROM periods p CROSS JOIN roster r
  WHERE p.month_start=CAST(DATE_FORMAT(UTC_DATE(),'%Y-%m-01') AS DATE)
  UNION ALL
  SELECT p.month_start,p.started,r.guid,r.account,r.born,f.seconds_played,f.observed_utc,
    f.observed_utc<>CAST(f.month_start AS DATETIME) AS late
  FROM periods p JOIN blackout_armory.blackout_hour_cuts f ON f.month_start=p.month_start + INTERVAL 1 MONTH
  JOIN roster r ON r.guid=f.guid AND r.born=f.born
  WHERE r.born<TIMESTAMPDIFF(SECOND,'1970-01-01',f.month_start)
), differences AS (
  SELECT e.*,CASE
    WHEN e.born>=TIMESTAMPDIFF(SECOND,'1970-01-01',e.month_start) THEN e.secs
    WHEN e.secs>=b.seconds_played THEN CAST(e.secs AS SIGNED)-CAST(b.seconds_played AS SIGNED)
    ELSE NULL END AS elapsed
  FROM endings e LEFT JOIN blackout_armory.blackout_hour_cuts b
    ON b.month_start=e.month_start AND b.guid=e.guid AND b.born=e.born
), accounts AS (
  SELECT DATE_FORMAT(month_start,'%Y-%m') AS period_key,MIN(guid) AS guid,
    SUM(COALESCE(elapsed,0))*1000 AS played_ms,MAX(started) AS first_seen,MAX(last_seen) AS last_seen,
    MAX(elapsed IS NULL OR late OR started<>CAST(month_start AS DATETIME)) AS incomplete
  FROM differences GROUP BY month_start,account
  UNION ALL
  SELECT 'total',MIN(guid),SUM(secs)*1000,NULL,UTC_TIMESTAMP(),0 FROM roster GROUP BY account
), placed AS (
  SELECT period_key,guid,played_ms,first_seen,last_seen,
    MAX(incomplete) OVER (PARTITION BY period_key) AS incomplete,
    ROW_NUMBER() OVER (PARTITION BY period_key ORDER BY played_ms DESC,guid ASC) AS place_in_realm
  FROM accounts
)
SELECT period_key,guid,played_ms,first_seen,last_seen,incomplete FROM placed WHERE place_in_realm<=10;

GRANT SELECT ON blackout_armory.ranking_account_hours_public TO 'blackout_armory_web'@'%';
