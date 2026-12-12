-- Vista opcional para actualizar el total de horas sin depender de un corte manual.
-- Mantiene los filtros del seguimiento mensual y no concede acceso a las cuentas.
-- La vista no interviene en el cálculo de ganadores.
CREATE OR REPLACE SQL SECURITY DEFINER VIEW blackout_armory.ranking_lifetime_public AS
SELECT c.guid, c.name, c.class AS class_id, c.totaltime AS played_seconds
FROM acore_characters_new.characters c
WHERE c.account > 0 AND c.name <> '' AND COALESCE(c.deleteDate, 0) = 0
  AND UNIX_TIMESTAMP(c.creation_date) BETWEEN 1 AND UNIX_TIMESTAMP()
  AND CAST(c.totaltime AS SIGNED) BETWEEN 0 AND
    CAST(UNIX_TIMESTAMP() AS SIGNED) - CAST(UNIX_TIMESTAMP(c.creation_date) AS SIGNED)
  AND NOT EXISTS (
    SELECT 1 FROM acore_auth.account_access a WHERE a.id = c.account AND a.gmlevel > 0
  );

GRANT SELECT ON blackout_armory.ranking_lifetime_public TO 'blackout_armory_web'@'%';

SELECT COUNT(*) AS personajes, MAX(played_seconds) AS maximo_segundos
FROM blackout_armory.ranking_lifetime_public;
