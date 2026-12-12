-- BLACKOUT: una sola consulta, un solo resultado. Solo lectura.
-- Ejecutar TODO el archivo y copiar la celda diagnostico_mensual_json completa.
-- No muestra contrasenas, correos, direcciones IP ni nombres de cuentas.
SELECT JSON_OBJECT(
  'version', 1,
  'mysql', VERSION(),
  'utc', UTC_TIMESTAMP(),
  'columnas', COALESCE((
    SELECT JSON_ARRAYAGG(JSON_OBJECT(
      'db', TABLE_SCHEMA, 'tabla', TABLE_NAME,
      'columna', COLUMN_NAME, 'tipo', COLUMN_TYPE
    ))
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA IN ('acore_characters_new', 'acore_characters',
                           'acore_auth', 'blackout_armory')
      AND (
        TABLE_NAME REGEXP '(kill|pvp|pve|boss|statistic|ranking|leaderboard|achievement|vote|log)'
        OR (TABLE_NAME = 'characters'
            AND COLUMN_NAME REGEXP '(guid|name|class|account|kill|honor|delete)')
      )
  ), JSON_ARRAY()),
  'tablas', COALESCE((
    SELECT JSON_ARRAYAGG(JSON_OBJECT(
      'db', TABLE_SCHEMA, 'tabla', TABLE_NAME,
      'tipo', TABLE_TYPE, 'filas_estimadas', TABLE_ROWS
    ))
    FROM information_schema.TABLES
    WHERE (TABLE_SCHEMA IN ('acore_characters_new', 'acore_characters', 'blackout_armory')
           AND TABLE_NAME REGEXP '(kill|pvp|pve|boss|statistic|ranking|leaderboard|achievement|log)')
       OR (TABLE_SCHEMA = 'acore_auth'
           AND TABLE_NAME IN ('blackout_portal_user', 'blackout_vote_click'))
  ), JSON_ARRAY())
) AS diagnostico_mensual_json;
