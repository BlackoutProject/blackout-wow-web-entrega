-- MySQL 8. Solo recuentos, sin devolver identificadores, usuarios, correos ni claves.
-- Una cuenta sin vínculo puede ser válida en el juego. El servicio de acceso
-- debe verificar al titular antes de crear o cambiar cualquier vínculo.
WITH por_cuenta AS (
  SELECT a.id, COUNT(p.id) AS enlaces,
         SUM(CASE WHEN UPPER(TRIM(CONVERT(p.username USING utf8mb4))) COLLATE utf8mb4_bin =
                       UPPER(TRIM(CONVERT(a.username USING utf8mb4))) COLLATE utf8mb4_bin
             THEN 1 ELSE 0 END) AS coincide
  FROM acore_auth.account a
  LEFT JOIN acore_auth.blackout_portal_user p ON p.account_id = a.id
  GROUP BY a.id
)
SELECT JSON_OBJECT(
  'fecha_utc', UTC_TIMESTAMP(),
  'cuentas_juego', COUNT(*),
  'juego_con_un_vinculo', COUNT(CASE WHEN enlaces = 1 THEN 1 END),
  'juego_sin_vinculo', COUNT(CASE WHEN enlaces = 0 THEN 1 END),
  'juego_con_varios_vinculos', COUNT(CASE WHEN enlaces > 1 THEN 1 END),
  'vinculo_unico_nombre_distinto', COUNT(CASE WHEN enlaces = 1 AND coincide = 0 THEN 1 END),
  'cuentas_web', (SELECT COUNT(*) FROM acore_auth.blackout_portal_user),
  'web_sin_cuenta_de_juego', (SELECT COUNT(*) FROM acore_auth.blackout_portal_user p
    LEFT JOIN acore_auth.account a ON a.id = p.account_id WHERE a.id IS NULL)
) AS auditoria_acceso_json
FROM por_cuenta;
