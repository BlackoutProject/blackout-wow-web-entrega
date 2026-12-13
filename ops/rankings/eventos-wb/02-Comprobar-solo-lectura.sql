-- Después del paso 01 y de activar el módulo en pruebas. Una fila por jefe en el mes UTC.
-- Si no hay créditos, muestra el estado del módulo sin asignar un cero a los jugadores.
WITH periodo AS (
  SELECT CAST(DATE_FORMAT(UTC_TIMESTAMP(),'%Y-%m-01') AS DATE) AS mes
), resumen AS (
  SELECT w.npc_entry,COUNT(DISTINCT w.guid) AS personajes,SUM(w.kills) AS creditos
  FROM blackout_armory.ranking_world_boss_public w
  JOIN periodo p ON w.month_start=p.mes
  JOIN blackout_armory.characters_public c ON c.source='new' AND c.guid=w.guid
  GROUP BY w.npc_entry
)
SELECT p.mes,s.started_at AS inicio_utc,s.last_seen_at AS ultima_senal_utc,
  CASE WHEN s.last_seen_at IS NULL THEN 'pendiente de activar'
    WHEN s.last_seen_at < UTC_TIMESTAMP(6) - INTERVAL 180 SECOND THEN 'revisar señal'
    ELSE 'activo' END AS estado,
  r.npc_entry, r.personajes, r.creditos
FROM periodo p LEFT JOIN blackout_armory.ranking_world_boss_status_public s ON TRUE
LEFT JOIN resumen r ON TRUE ORDER BY r.npc_entry;
