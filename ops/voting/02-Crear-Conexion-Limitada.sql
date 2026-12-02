-- BLACKOUT-WOW | USUARIO EXCLUSIVO PARA LOS VOTOS
-- Ejecutar UNA VEZ desde MySQL LOCAL en el VPS o una conexion TLS verificada.
-- No ejecutar por la conexion remota sin cifrar de SQLyog.
-- La primera sentencia devuelve una contrasena aleatoria. Guardarla en privado
-- para VOTE_DB_PASSWORD en Vercel; no enviarla por chat ni subirla a GitHub.
-- Si CREATE USER falla porque ya existe, detenerse: no cambia su contrasena.
-- La nueva cuenta queda bloqueada hasta completar la configuracion segura.
-- No cambia ninguna cuenta del juego ni activa directorios.

CREATE USER 'blackout_vote_web'@'%'
  IDENTIFIED BY RANDOM PASSWORD
  REQUIRE SSL
  WITH MAX_USER_CONNECTIONS 15
  ACCOUNT LOCK;

GRANT SELECT (`id`, `account_id`, `username`)
  ON `acore_auth`.`blackout_portal_user`
  TO 'blackout_vote_web'@'%';

GRANT SELECT
  ON `acore_auth`.`blackout_vote_provider`
  TO 'blackout_vote_web'@'%';

GRANT SELECT, INSERT
  ON `acore_auth`.`blackout_vote_intent`
  TO 'blackout_vote_web'@'%';

GRANT SELECT, INSERT
  ON `acore_auth`.`blackout_vote_ledger`
  TO 'blackout_vote_web'@'%';

SHOW GRANTS FOR 'blackout_vote_web'@'%';

SELECT
  @@datadir AS carpeta_mysql,
  @@ssl_ca AS archivo_CA_publico,
  @@ssl_cert AS archivo_certificado_servidor_publico;

-- '%' permite origen variable (Vercel); no abre puertos ni cambia el firewall.
-- La cuenta no tiene acceso a contrasenas, correos, personajes, tienda o saldos
-- antiguos, ni permisos UPDATE, DELETE, CREATE, ALTER, FILE o GRANT OPTION.
