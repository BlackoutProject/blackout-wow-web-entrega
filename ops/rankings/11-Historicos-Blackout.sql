-- Opcional. Solo instalar con autorización del administrador de la base de datos.
-- Una única lectura de los tres récords del reino Blackout (máximo 30 filas).
-- El histórico incluye a todos los personajes públicos y no decide premios.
CREATE SQL SECURITY DEFINER VIEW blackout_armory.ranking_records_public AS
WITH roster AS (
  SELECT c.guid, c.totalKills AS honor_kills, CAST(c.totaltime AS UNSIGNED) * 1000 AS played_ms,
         COALESCE(p.counter,0) AS creature_kills
  FROM acore_characters_new.characters c
  JOIN blackout_armory.characters_public b ON b.source='new' AND b.guid=c.guid AND b.name=c.name
  LEFT JOIN acore_characters_new.character_achievement_progress p ON p.guid=c.guid AND p.criteria=4944
  WHERE c.account>0 AND c.name<>'' AND COALESCE(c.deleteDate,0)=0
), scores AS (
  SELECT guid,'pvp' AS metric,honor_kills AS score FROM roster
  UNION ALL
  SELECT guid,'playtime',played_ms FROM roster
  UNION ALL
  SELECT guid,'creatures',creature_kills FROM roster
), placed AS (
  SELECT guid,metric,score,ROW_NUMBER() OVER (PARTITION BY metric ORDER BY score DESC,guid ASC) AS place_in_realm
  FROM scores WHERE score>0
)
SELECT guid,metric,score FROM placed WHERE place_in_realm<=10;

GRANT SELECT ON blackout_armory.ranking_records_public TO 'blackout_armory_web'@'%';
