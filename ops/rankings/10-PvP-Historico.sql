-- Opcional. Ejecutar en MySQL solo al autorizar la vista de lectura en el servidor.
-- Contador de bajas de honor de toda la vida del personaje del reino actual.
-- Evita exponer más jugadores o campos que los necesarios para el Top 10.
CREATE OR REPLACE SQL SECURITY DEFINER VIEW blackout_armory.ranking_pvp_lifetime_public AS
SELECT c.guid, c.name, c.class AS class_id, c.totalKills AS honor_kills
FROM acore_characters_new.characters c
WHERE c.account > 0 AND c.name <> '' AND COALESCE(c.deleteDate, 0) = 0 AND c.totalKills > 0
  AND NOT EXISTS (
    SELECT 1 FROM acore_auth.account_access a WHERE a.id = c.account AND a.gmlevel > 0
  )
ORDER BY c.totalKills DESC, c.guid ASC LIMIT 10;

GRANT SELECT ON blackout_armory.ranking_pvp_lifetime_public TO 'blackout_armory_web'@'%';

SELECT guid, name, class_id, honor_kills FROM blackout_armory.ranking_pvp_lifetime_public
ORDER BY honor_kills DESC, guid ASC;
