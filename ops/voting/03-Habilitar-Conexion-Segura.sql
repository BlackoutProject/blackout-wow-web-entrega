-- BLACKOUT-WOW | HABILITAR SOLO LA CUENTA TECNICA DE VOTOS
-- Ejecutar cuando la conexion TLS y la identidad del servidor esten verificadas
-- y las credenciales se hayan guardado privadamente en Vercel.
-- No habilita los directorios ni concede puntos.

ALTER USER 'blackout_vote_web'@'%' ACCOUNT UNLOCK;

-- En una conexion nueva hecha CON ese usuario, comprobar:
SHOW SESSION STATUS WHERE Variable_name IN ('Ssl_cipher', 'Ssl_version');

-- Para detener el acceso de esta cuenta en caso de necesitar revertirlo:
-- ALTER USER 'blackout_vote_web'@'%' ACCOUNT LOCK;
