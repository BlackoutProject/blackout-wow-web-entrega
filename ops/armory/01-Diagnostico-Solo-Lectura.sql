-- BLACKOUT: diagnóstico de Armería. Solo lectura; no modifica datos ni permisos.
-- Ejecutar las tres consultas y compartir las pestañas de resultados.
-- No devuelve contraseñas, correos, direcciones IP ni nombres de cuentas.

SELECT TABLE_SCHEMA AS base_de_datos, TABLE_NAME AS tabla,
       COLUMN_NAME AS columna, COLUMN_TYPE AS tipo
FROM information_schema.COLUMNS
WHERE (TABLE_SCHEMA IN ('acore_characters', 'acore_characters_new')
       AND TABLE_NAME IN ('characters', 'character_stats', 'character_inventory',
                          'item_instance', 'guild', 'guild_member'))
   OR (TABLE_SCHEMA = 'acore_world_new'
       AND TABLE_NAME IN ('item_template', 'item_template_locale'))
   OR (TABLE_SCHEMA = 'acore_auth'
       AND TABLE_NAME IN ('account', 'account_access'))
ORDER BY TABLE_SCHEMA, TABLE_NAME, ORDINAL_POSITION;

SELECT 'acore_characters' AS base_de_datos,
       COUNT(*) AS personajes_conservados,
       SUM(CASE WHEN deleteDate IS NULL OR deleteDate = 0 THEN 1 ELSE 0 END) AS personajes_no_eliminados,
       FROM_UNIXTIME(MAX(logout_time)) AS ultima_salida
FROM acore_characters.characters
UNION ALL
SELECT 'acore_characters_new', COUNT(*),
       SUM(CASE WHEN deleteDate IS NULL OR deleteDate = 0 THEN 1 ELSE 0 END),
       FROM_UNIXTIME(MAX(logout_time))
FROM acore_characters_new.characters;

SELECT (SELECT COUNT(*) FROM acore_auth.account) AS cuentas_registradas,
       (SELECT COUNT(*) FROM acore_characters.character_stats) AS stats_acore_characters,
       (SELECT COUNT(*) FROM acore_characters_new.character_stats) AS stats_acore_characters_new;
