# Confirmación de votos por sitio

El estado inicial es el de la web anterior. VTOP100 comprueba la respuesta externa. Los otros 43 enlaces conservan su moneda por clic y el plazo de cada sitio. No hay migración de saldos, tablas nuevas ni cambios en la clasificación.

## Prueba privada

1. Guardar en el proyecto de producción las variables privadas `BLACKOUT_VOTE_INTENT_KEY` (32 bytes aleatorios en hexadecimal), `BLACKOUT_VOTE_PILOT_ACCOUNT` (ID de juego del propietario) y `BLACKOUT_VOTE_KEYS` (objeto JSON con nombres de sitio en minúsculas y claves independientes). Cada clave debe tener al menos 24 caracteres, 32 en RULOCUS. Mantener `BLACKOUT_VOTE_LIVE` sin configurar.
2. Desplegar la web. Configurar en cada ficha accesible la dirección `https://blackout-wow.com/api/voting/callback/` seguida del identificador de la tabla. No sustituir claves existentes. Usar solo los campos de confirmación de votos.
3. En la cuenta de prueba, abrir el sitio desde la web cuando termine su plazo y votar normalmente. En los sitios de consulta, regresar a la pestaña de Blackout. Buscar en los registros de la aplicación `Vote pilot confirmed` y el identificador de sitio. La confirmación de prueba acredita cero monedas adicionales. Comprobar saldo e historial tras recargar. Un HTTP 200 sin confirmación puede ser un aviso de prueba o un voto descartado.
4. Si el directorio falla, revisar la ficha y su formato. Mantener el modo actual. El enlace de prueba caduca en una hora. En los sitios que envían claves en la dirección, restringir el acceso a los registros de solicitudes y comprobar su ocultación antes de configurarlos.

| Identificador de la ruta | Ficha y modo |
| --- | --- |
| gtop100 | 106096, Pingback Key y JSON activado |
| rulocus | Callback Secret |
| gametop | 381, Shared Secret |
| mmotop100 | 46, Postback Secret |
| topprivateservers | 241, Secret Key |
| mmtop200 | 5437, Postback Password |
| gametoor | 3313, IVN Key |
| elitetop100x | 2325, Postback Secret |
| rankmu | Secret Key y aviso de recompensa |
| dangertop100 | 116, Postback Secret |
| voterank | Firma del aviso de voto |
| rankserveur | Firma del evento vote.created |
| privateserverws | Ficha de Blackout, secret y userid |
| gtopservers | Requiere confirmar que conserva un parámetro secreto en la URL de destino |

BestServers, Top Of MMOs y TopRealms usan consultas de estado con las claves `bestservers`, `topofmmos` y `toprealms`. No necesitan URL de retorno. TopG conserva su configuración independiente en `BLACKOUT_VERIFIED_PROVIDERS_JSON`. No activar sitios que solo permiten comprobar una IP o que carecen de acceso de propietario.

## Activación y vuelta atrás

La clave por sí sola no cambia la recompensa. Solo tras validar la ficha, el plazo, la longitud del identificador y una confirmación real, y con autorización del propietario, añadir el identificador a `BLACKOUT_VOTE_LIVE` (lista separada por comas) y desplegar. La verificación obligatoria utiliza un identificador distinto al de prueba. Si hay incidencias, retirar solo ese sitio de la lista y volver a desplegar. No reiniciar plazos, restaurar copias ni reescribir los eventos existentes.

## Pruebas aisladas

Ejecutar `npm run test:voting`, `npm run test:vote-coins` y `npm run test:rankings`. Tras `npm run build`, ejecutar `node --conditions=react-server --import tsx scripts/check-vote-pilot-browser.mjs` con `PLAYWRIGHT_CORE` y `BROWSER_PATH` locales. El navegador usa respuestas simuladas, sin votos reales ni acceso al saldo de jugadores.
