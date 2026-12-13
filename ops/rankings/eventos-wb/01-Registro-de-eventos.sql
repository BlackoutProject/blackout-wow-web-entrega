-- SOLO PARA COPIA DE PRUEBAS del reino con seguimiento SQL de horas y criaturas.
-- Alternativa al paso 07 y al módulo general. No combinar las dos instalaciones.
-- Ejecutar por pasos y detenerse ante cualquier error. No reemplaza vistas existentes.
-- Sin datos de personajes de prueba. La armería no recibe permisos de escritura.
CREATE TABLE acore_characters_new.blackout_wb_credit (
  guid INT UNSIGNED NOT NULL,
  npc_entry INT UNSIGNED NOT NULL,
  spawn_guid BIGINT UNSIGNED NOT NULL,
  occurred_at DATETIME(6) NOT NULL,
  month_start DATE GENERATED ALWAYS AS
    (DATE_SUB(DATE(occurred_at), INTERVAL (DAYOFMONTH(occurred_at)-1) DAY)) STORED,
  PRIMARY KEY (guid,npc_entry,spawn_guid,occurred_at),
  KEY wb_month (month_start,npc_entry,guid),
  CONSTRAINT blackout_wb_player CHECK (guid>0 AND spawn_guid>0),
  CONSTRAINT blackout_wb_catalog CHECK (npc_entry IN (
    50800, 50801, 50802, 50803, 50804, 50805,
    50806, 50807, 50821, 50969, 2000000, 2000003,
    2000004, 2000005, 2000006, 2000007, 2000008, 2000009,
    2000010, 2000011, 2000012, 2000013, 2000014, 2000015,
    2000016, 2000017, 2000018, 2000019, 2000020, 2000021,
    2000022, 2000023, 2000024, 2000025, 2000026, 2000027,
    2000104, 2000105, 2000106, 2000107, 2000108, 2000109,
    2000110, 2000111, 2000112, 2000113
  ))
) ENGINE=InnoDB;

CREATE TABLE acore_characters_new.blackout_wb_status (
  id TINYINT UNSIGNED PRIMARY KEY,
  started_at DATETIME(6) NOT NULL,
  last_seen_at DATETIME(6) NOT NULL,
  CONSTRAINT blackout_wb_one_tracker CHECK (id=1)
) ENGINE=InnoDB;

CREATE SQL SECURITY DEFINER VIEW blackout_armory.ranking_world_boss_status_public AS
SELECT started_at,last_seen_at FROM acore_characters_new.blackout_wb_status WHERE id=1;

-- Solo personajes activos. La fecha de creación evita atribuir bajas a GUID reutilizados.
-- El servidor almacena creation_date en hora local. UNIX_TIMESTAMP se aplica a la fecha local
-- y se compara con el instante UTC del evento sin usar las tablas de zonas horarias.
CREATE SQL SECURITY DEFINER VIEW blackout_armory.ranking_world_boss_public AS
SELECT b.guid,b.month_start,b.npc_entry,COUNT(*) AS kills
FROM acore_characters_new.blackout_wb_credit b
JOIN acore_characters_new.characters c ON c.guid=b.guid
WHERE b.occurred_at <= UTC_TIMESTAMP(6)
  AND c.account>0 AND c.name<>'' AND COALESCE(c.deleteDate,0)=0
  AND UNIX_TIMESTAMP(c.creation_date)<=TIMESTAMPDIFF(SECOND,'1970-01-01 00:00:00',b.occurred_at)
  AND NOT EXISTS (SELECT 1 FROM acore_auth.account_access a WHERE a.id=c.account AND a.gmlevel>0)
GROUP BY b.guid,b.month_start,b.npc_entry;

GRANT SELECT ON blackout_armory.ranking_world_boss_status_public TO 'blackout_armory_web'@'%';
GRANT SELECT ON blackout_armory.ranking_world_boss_public TO 'blackout_armory_web'@'%';
