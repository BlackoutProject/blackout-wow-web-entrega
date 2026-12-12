-- Solo lectura. Un resultado. Nunca exporta playersInfo (contiene IP/cuenta).
-- GUID se extrae del formato ObjectGuid de AzerothCore; se informa de filas
-- no reconocidas para no presentar un ranking incompleto como completo.
SELECT JSON_OBJECT(
  'version', 1,
  'utc', UTC_TIMESTAMP(),
  'hora_servidor', NOW(),
  'zona_horaria', @@global.time_zone,
  'zona_sistema', @@system_time_zone,
  'mysql', JSON_OBJECT('datadir', @@datadir, 'ssl_ca', @@ssl_ca,
    'ssl_cert', @@ssl_cert, 'ssl_key', @@ssl_key),
  'conexion_cifrada', (SELECT VARIABLE_VALUE FROM performance_schema.session_status WHERE VARIABLE_NAME='Ssl_cipher'),
  'usuarios_web', COALESCE((SELECT JSON_ARRAYAGG(JSON_OBJECT(
    'usuario', User, 'origen', Host, 'tls', ssl_type, 'bloqueado', account_locked
  )) FROM mysql.user WHERE User IN ('blackout_armory_web', 'blackout_vote_web')), JSON_ARRAY()),
  'jefes', COALESCE((SELECT JSON_ARRAYAGG(JSON_OBJECT(
    'mes', x.mes, 'registros', x.registros, 'con_guid_reconocido', x.con_guid
  )) FROM (
    SELECT DATE_FORMAT(time, '%Y-%m') AS mes, COUNT(*) AS registros,
      SUM(playersInfo REGEXP 'Low: [0-9]+') AS con_guid
    FROM acore_characters_new.log_encounter WHERE creditType=0
    GROUP BY DATE_FORMAT(time, '%Y-%m')
  ) x), JSON_ARRAY()),
  'formato_guid', COALESCE((SELECT JSON_ARRAYAGG(JSON_OBJECT(
    'guid_reconocido', x.guid_texto
  )) FROM (
    SELECT DISTINCT REGEXP_SUBSTR(playersInfo, 'Low: [0-9]+') AS guid_texto
    FROM acore_characters_new.log_encounter WHERE creditType=0 LIMIT 5
  ) x), JSON_ARRAY())
) AS conexion_y_jefes_json;
