-- BLACKOUT: un unico resultado para preparar el catalogo y revisar integridad.
-- SOLO LECTURA. No modifica saldos, VIP, pedidos, personajes ni permisos.
-- No muestra titulares de cuentas, pagos personales ni contrasenas.
-- NO activa automaticamente los productos encontrados.
SELECT JSON_PRETTY(JSON_OBJECT(
  'paquetes_total', (SELECT COUNT(*) FROM acore_auth.blackout_shop_product),
  'paquetes_muestra_max_100', COALESCE((
    SELECT JSON_ARRAYAGG(JSON_OBJECT(
      'id', p.id, 'sku', p.sku, 'nombre', p.name,
      'activo', p.active + 0, 'categoria', p.category,
      'precio_usd', p.price_usd, 'puntos', p.donation_points
    ))
    FROM (
      SELECT id, sku, name, active, category, price_usd, donation_points
      FROM acore_auth.blackout_shop_product ORDER BY id LIMIT 100
    ) AS p
  ), JSON_ARRAY()),
  'recompensas_total', (SELECT COUNT(*) FROM acore_auth.blackout_reward_product),
  'recompensas_muestra_max_300', COALESCE((
    SELECT JSON_ARRAYAGG(JSON_OBJECT(
      'id', r.id, 'sku', r.sku, 'nombre', r.name,
      'activo', r.active + 0, 'categoria', r.category,
      'coste_puntos', r.cost_points, 'tipo_entrega', r.delivery_type,
      'item_id', r.item_entry, 'cantidad', r.item_quantity,
      'tiene_comando', IF(COALESCE(TRIM(r.command_template), '') = '', 0, 1)
    ))
    FROM (
      SELECT id, sku, name, active, category, cost_points, delivery_type,
             item_entry, item_quantity, command_template
      FROM acore_auth.blackout_reward_product ORDER BY id LIMIT 300
    ) AS r
  ), JSON_ARRAY()),
  'niveles_vip_existentes', COALESCE((
    SELECT JSON_ARRAYAGG(JSON_OBJECT('nivel', v.vip_level, 'cuentas', v.total))
    FROM (
      SELECT vip_level, COUNT(*) AS total
      FROM acore_world_new.account_vip GROUP BY vip_level
    ) AS v
  ), JSON_ARRAY()),
  'indices_pedidos_canjes_saldos', COALESCE((
    SELECT JSON_ARRAYAGG(JSON_OBJECT(
      'tabla', s.TABLE_NAME, 'indice', s.INDEX_NAME,
      'unico', IF(s.NON_UNIQUE = 0, 1, 0),
      'posicion', s.SEQ_IN_INDEX, 'columna', s.COLUMN_NAME
    ))
    FROM information_schema.STATISTICS AS s
    WHERE s.TABLE_SCHEMA = 'acore_auth'
      AND s.TABLE_NAME IN (
        'blackout_shop_order', 'blackout_reward_redemption',
        'blackout_wallet', 'blackout_wallet_ledger'
      )
  ), JSON_ARRAY())
)) AS diagnostico_tienda;
