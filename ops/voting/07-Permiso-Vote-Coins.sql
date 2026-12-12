-- Ejecutar despues de crear la cuenta limitada del archivo 02 y la tabla del 06.
-- Usar la conexion local del VPS o una conexion TLS verificada.
-- No cambia contrasenas, no desbloquea usuarios y no concede UPDATE o DELETE.
GRANT SELECT, INSERT ON `acore_auth`.`blackout_vote_click` TO 'blackout_vote_web'@'%';
SHOW GRANTS FOR 'blackout_vote_web'@'%';
