-- SOLO LECTURA. Una sola tabla de resultados, para evitar pestañas separadas.
SELECT
  (SELECT COUNT(*) FROM acore_auth.account) AS cuentas_juego,
  (SELECT COUNT(*) FROM acore_auth.blackout_portal_user) AS cuentas_web,
  (SELECT COUNT(*) FROM acore_auth.blackout_portal_user p
   JOIN acore_auth.account a ON a.id=p.account_id) AS cuentas_web_vinculadas,
  (SELECT COUNT(*) FROM acore_characters.characters
   WHERE deleteDate IS NULL OR deleteDate=0) AS personajes_base_anterior,
  (SELECT COUNT(*) FROM acore_characters_new.characters
   WHERE deleteDate IS NULL OR deleteDate=0) AS personajes_base_nueva,
  (SELECT COUNT(*) FROM acore_characters.characters a
   JOIN acore_characters_new.characters b
     ON a.guid=b.guid AND a.account=b.account AND a.name=b.name
   WHERE (a.deleteDate IS NULL OR a.deleteDate=0)
     AND (b.deleteDate IS NULL OR b.deleteDate=0)) AS personajes_coincidentes,
  (SELECT COUNT(*) FROM blackout_armory.equipment_public) AS piezas_equipo_publicas,
  (SELECT COUNT(*) FROM blackout_armory.stats_public) AS personajes_con_stats,
  (SELECT GROUP_CONCAT(DISTINCT class ORDER BY class)
   FROM acore_characters_new.characters
   WHERE deleteDate IS NULL OR deleteDate=0) AS clases_en_base_nueva;
