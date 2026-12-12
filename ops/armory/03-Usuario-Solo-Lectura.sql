-- Ejecutar UNA VEZ, después de 06-Ambas-Bases-Juntas.sql.
-- Usuario exclusivo de Armería; no reutiliza la conexión de votos ni la del juego.
-- Guardar la contraseña generada en ARMORY_DB_PASSWORD de Vercel.
-- NO pegar la contraseña en el chat ni subirla a GitHub.
-- Se exige TLS; la web verificará el certificado y el nombre del servidor.
CREATE USER 'blackout_armory_web'@'%' IDENTIFIED BY RANDOM PASSWORD
  REQUIRE SSL WITH MAX_USER_CONNECTIONS 6;
GRANT SELECT ON blackout_armory.characters_public TO 'blackout_armory_web'@'%';
GRANT SELECT ON blackout_armory.totals_public TO 'blackout_armory_web'@'%';
GRANT SELECT ON blackout_armory.stats_public TO 'blackout_armory_web'@'%';
GRANT SELECT ON blackout_armory.equipment_public TO 'blackout_armory_web'@'%';
SHOW GRANTS FOR 'blackout_armory_web'@'%';
