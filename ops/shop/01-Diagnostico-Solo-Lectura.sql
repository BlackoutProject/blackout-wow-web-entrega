-- BLACKOUT: diagnostico de la tienda existente y del sistema VIP.
-- Ejecutar en SQLyog. SOLO SELECT: no modifica cuentas, objetos ni permisos.
-- Devuelve estructura, NO contrasenas, pedidos, pagos ni datos de jugadores.
-- Copiar los DOS resultados.

SELECT t.TABLE_SCHEMA AS base_de_datos,
       t.TABLE_NAME AS tabla,
       t.TABLE_TYPE AS tipo
FROM information_schema.TABLES AS t
WHERE t.TABLE_SCHEMA IN (
  'acore_auth', 'acore_characters', 'acore_characters_new',
  'acore_world_new', 'acore_world_respaldo'
)
AND (
  t.TABLE_NAME IN (
    'blackout_shop_product', 'blackout_shop_order',
    'blackout_reward_product', 'blackout_reward_redemption',
    'blackout_wallet', 'blackout_wallet_ledger', 'account_access'
  )
  OR LOWER(t.TABLE_NAME) REGEXP '(^|_)(vip|premium|donor|donation|donate|fulfillment|delivery)(_|$)'
)
ORDER BY t.TABLE_SCHEMA, t.TABLE_NAME;

SELECT c.TABLE_SCHEMA AS base_de_datos,
       c.TABLE_NAME AS tabla,
       c.COLUMN_NAME AS columna,
       c.COLUMN_TYPE AS tipo,
       c.IS_NULLABLE AS permite_null,
       c.COLUMN_KEY AS indice
FROM information_schema.COLUMNS AS c
WHERE c.TABLE_SCHEMA IN (
  'acore_auth', 'acore_characters', 'acore_characters_new',
  'acore_world_new', 'acore_world_respaldo'
)
AND (
  c.TABLE_NAME IN (
    'blackout_shop_product', 'blackout_shop_order',
    'blackout_reward_product', 'blackout_reward_redemption',
    'blackout_wallet', 'blackout_wallet_ledger', 'account_access'
  )
  OR LOWER(c.TABLE_NAME) REGEXP '(^|_)(vip|premium|donor|donation|donate|fulfillment|delivery)(_|$)'
)
ORDER BY c.TABLE_SCHEMA, c.TABLE_NAME, c.ORDINAL_POSITION;
