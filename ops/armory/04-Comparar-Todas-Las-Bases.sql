-- SOLO LECTURA. Busca tablas de cuentas y personajes en TODAS las bases visibles.
-- No devuelve nombres de cuentas, correos, IP, contraseñas ni datos de acceso.

SELECT t.TABLE_SCHEMA AS base_de_datos, t.TABLE_NAME AS tabla
FROM information_schema.TABLES t
WHERE t.TABLE_TYPE = 'BASE TABLE'
  AND t.TABLE_SCHEMA NOT IN ('mysql','sys','performance_schema','information_schema')
  AND (
    t.TABLE_NAME IN ('account','characters','blackout_portal_user')
    OR (SELECT COUNT(DISTINCT c.COLUMN_NAME) FROM information_schema.COLUMNS c
        WHERE c.TABLE_SCHEMA=t.TABLE_SCHEMA AND c.TABLE_NAME=t.TABLE_NAME
          AND c.COLUMN_NAME IN ('guid','account','name','race','class')) = 5
    OR (SELECT COUNT(DISTINCT c.COLUMN_NAME) FROM information_schema.COLUMNS c
        WHERE c.TABLE_SCHEMA=t.TABLE_SCHEMA AND c.TABLE_NAME=t.TABLE_NAME
          AND c.COLUMN_NAME IN ('id','username','salt','verifier')) = 4
  )
ORDER BY t.TABLE_SCHEMA,t.TABLE_NAME;

-- Recuento EXACTO de cada tabla encontrada; no usa estimaciones de MySQL.
SET SESSION group_concat_max_len = 65535;
SELECT GROUP_CONCAT(CONCAT(
  'SELECT ', QUOTE(t.TABLE_SCHEMA), ' AS base_de_datos, ',
  QUOTE(t.TABLE_NAME), ' AS tabla, COUNT(*) AS registros FROM `',
  REPLACE(t.TABLE_SCHEMA,'`','``'), '`.`', REPLACE(t.TABLE_NAME,'`','``'), '`'
) SEPARATOR ' UNION ALL ') INTO @blackout_armory_counts_sql
FROM information_schema.TABLES t
WHERE t.TABLE_TYPE = 'BASE TABLE'
  AND t.TABLE_SCHEMA NOT IN ('mysql','sys','performance_schema','information_schema')
  AND (
    t.TABLE_NAME IN ('account','characters','blackout_portal_user')
    OR (SELECT COUNT(DISTINCT c.COLUMN_NAME) FROM information_schema.COLUMNS c
        WHERE c.TABLE_SCHEMA=t.TABLE_SCHEMA AND c.TABLE_NAME=t.TABLE_NAME
          AND c.COLUMN_NAME IN ('guid','account','name','race','class')) = 5
    OR (SELECT COUNT(DISTINCT c.COLUMN_NAME) FROM information_schema.COLUMNS c
        WHERE c.TABLE_SCHEMA=t.TABLE_SCHEMA AND c.TABLE_NAME=t.TABLE_NAME
          AND c.COLUMN_NAME IN ('id','username','salt','verifier')) = 4
  );
SET @blackout_armory_counts_sql = COALESCE(@blackout_armory_counts_sql,
  'SELECT ''No se encontraron tablas'' AS resultado');
PREPARE blackout_armory_counts FROM @blackout_armory_counts_sql;
EXECUTE blackout_armory_counts;
DEALLOCATE PREPARE blackout_armory_counts;

-- Coincidencias entre las DOS bases de personajes ya confirmadas.
-- Estas coincidencias son indicios; no prueban por sí solas que sean copias.
SELECT COUNT(*) AS coinciden_guid_cuenta_y_nombre
FROM acore_characters.characters a
JOIN acore_characters_new.characters b
  ON a.guid=b.guid AND a.account=b.account AND a.name=b.name
WHERE (a.deleteDate IS NULL OR a.deleteDate=0)
  AND (b.deleteDate IS NULL OR b.deleteDate=0);

-- Cuentas del portal: vinculadas al juego y sin vinculación.
-- Las vinculadas NO son cuentas de juego adicionales.
SELECT COUNT(*) AS cuentas_portal,
       COALESCE(SUM(a.id IS NOT NULL),0) AS vinculadas_al_juego,
       COALESCE(SUM(a.id IS NULL),0) AS sin_vinculo_vigente
FROM acore_auth.blackout_portal_user p
LEFT JOIN acore_auth.account a ON a.id=p.account_id;
