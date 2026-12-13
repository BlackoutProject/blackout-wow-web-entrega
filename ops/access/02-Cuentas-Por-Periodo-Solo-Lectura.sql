-- MySQL 8. Fechas de alta y acceso según el reloj del juego.
-- Solo devuelve recuentos. La coincidencia de nombre nunca acredita titularidad.
WITH juego AS (
  SELECT a.id, CASE WHEN a.joindate IS NULL THEN 'Sin fecha'
                    WHEN a.joindate < '2026-11-01' THEN 'Anterior a noviembre'
                    ELSE DATE_FORMAT(a.joindate, '%Y-%m') END AS periodo,
         COUNT(p.id) AS enlaces,
         MAX(CAST(UPPER(TRIM(p.username)) AS BINARY) = CAST(UPPER(TRIM(a.username)) AS BINARY)) AS coincide,
         MAX(OCTET_LENGTH(p.username) > OCTET_LENGTH(RTRIM(p.username))) AS espacio,
         MAX(a.last_login >= '2026-12-01' AND a.last_login < '2027-01-01') AS acceso_dic,
         MAX(EXISTS(SELECT 1 FROM acore_characters_new.characters c
                    WHERE c.account = a.id AND COALESCE(c.deleteDate, 0) = 0)) AS tiene_personaje,
         MAX(EXISTS(SELECT 1 FROM acore_auth.blackout_portal_user otro
                    WHERE TRIM(otro.username) = CONVERT(TRIM(a.username) USING utf8mb4) COLLATE utf8mb4_0900_ai_ci)) AS nombre_web
  FROM acore_auth.account a
  LEFT JOIN acore_auth.blackout_portal_user p ON p.account_id = a.id
  GROUP BY a.id
)
SELECT COALESCE(periodo,'TOTAL') AS alta, COUNT(*) AS cuentas,
       SUM(enlaces = 1) AS un_vinculo, SUM(enlaces = 0) AS sin_vinculo, SUM(enlaces > 1) AS varios,
       SUM(enlaces = 1 AND coincide = 0) AS otro_nombre, SUM(enlaces = 1 AND espacio = 1) AS espacio_final,
       SUM(enlaces = 0 AND nombre_web = 1) AS sin_vinculo_nombre_ocupado,
       SUM(enlaces = 0 AND COALESCE(acceso_dic, 0) = 1) AS sin_vinculo_ultimo_acceso_dic,
       SUM(enlaces = 0 AND tiene_personaje = 1) AS sin_vinculo_con_personaje
FROM juego GROUP BY periodo WITH ROLLUP;
