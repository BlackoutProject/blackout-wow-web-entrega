-- BLACKOUT: resultado que falta del diagnostico de tienda.
-- Una sola consulta y un solo resultado. NO modifica nada.
-- Lee nombres de columnas y tipos; no lee pedidos ni cuentas de jugadores.
SELECT TABLE_SCHEMA AS base_de_datos,
       TABLE_NAME AS tabla,
       COLUMN_NAME AS columna,
       COLUMN_TYPE AS tipo,
       IS_NULLABLE AS permite_null,
       COLUMN_KEY AS indice
FROM information_schema.COLUMNS
WHERE (
  TABLE_SCHEMA = 'acore_auth'
  AND TABLE_NAME IN (
    'blackout_shop_product', 'blackout_shop_order',
    'blackout_reward_product', 'blackout_reward_redemption',
    'blackout_wallet', 'blackout_wallet_ledger'
  )
) OR (
  TABLE_SCHEMA = 'acore_world_new' AND TABLE_NAME = 'account_vip'
)
ORDER BY TABLE_SCHEMA, TABLE_NAME, ORDINAL_POSITION;
