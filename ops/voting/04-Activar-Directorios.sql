-- BLACKOUT-WOW | ACTIVACION GRADUAL
-- NO ejecutar antes de configurar y verificar la confirmacion del directorio.
-- Elegir SOLO la sentencia del proveedor que se esta probando.
-- Primero probar en una vista previa restringida con una cuenta del propietario.
-- Un callback de prueba debe responder correctamente y no conceder puntos.
-- El voto real debe sumar 1; reenviar su confirmacion no debe sumar otro.
-- Publicar la seccion solo despues de comprobar todo el flujo.

-- GameTop.gg: 12 horas entre votos confirmados.
-- UPDATE acore_auth.blackout_vote_provider
-- SET cooldown_seconds = 43200, points_enabled = 1
-- WHERE provider_key = 'gametop';

-- TopG: 6 horas entre votos confirmados.
-- UPDATE acore_auth.blackout_vote_provider
-- SET cooldown_seconds = 21600, points_enabled = 1
-- WHERE provider_key = 'topg';

-- Desactivar un proveedor conserva los puntos que ya se han ganado:
-- UPDATE acore_auth.blackout_vote_provider
-- SET points_enabled = 0 WHERE provider_key = 'IDENTIFICADOR';

SELECT provider_key, display_name, points_enabled, cooldown_seconds
FROM acore_auth.blackout_vote_provider ORDER BY display_name;
