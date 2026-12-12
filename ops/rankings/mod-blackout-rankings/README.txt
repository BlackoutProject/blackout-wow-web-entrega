MODULO DE REGISTRO MENSUAL — PREPARADO, NO INSTALADO

Necesita el codigo fuente y la revision del AzerothCore utilizado por Blackout.
No se ha compilado contra ese core: no sustituir worldserver.exe con un binario ajeno.

Instalacion prevista, primero en una copia de pruebas del core:
1. Preparar las tablas del paso 03 y ejecutar ops/rankings/07-World-Bosses.sql.
   El paso 07 por sí solo no activa el registro. No habilitar el evento del paso 05 junto al módulo.
2. Copiar esta carpeta como modules/mod-blackout-rankings dentro del codigo fuente.
3. Regenerar CMake y compilar. El cargador es Addmod_blackout_rankingsScripts.
4. Copiar la configuracion a configs/modules/mod_blackout_rankings.conf y activar Enable=1.
5. Probar inicio/cierre de sesion, bajas PvP, mascota, criatura y cruce de mes.
   En la copia del reino, dar al mismo personaje el crédito por un mob, un jefe de banda,
   50800 y 2000113. Deben resultar cuatro criaturas y dos World Bosses.
   Verificar también los créditos de grupo según el core del reino.
6. Planificar el cambio del ejecutable del juego cuando las pruebas del core pasen.

Reglas:
- Mes natural UTC. Cada personaje conserva meses separados, sin reinicio destructivo.
- Tiempo conectado, incluido AFK; no copia characters.totaltime.
- PvP: bajas directas con credito del core; excluye GM y misma cuenta.
- Criaturas incluye cada baja de un mob, jefe de mazmorra, jefe de banda o World Boss
  acreditada a un jugador por OnPlayerCreatureKillCredit. Se excluyen mascotas como víctimas.
- World Bosses incluye el subconjunto de las 46 entradas de Blackout. La sesión guarda
  contadores por plantilla. La web vuelve a filtrar los identificadores al leerlos.
  Los meses anteriores usan solo encuentros filtrados. No se suman las dos fuentes.
  Si el módulo arranca a mitad de mes, el primer mes cuenta desde la activación.
- Votos: la web lee blackout_vote_click; este modulo no escribe puntos.
- Guarda acumulados de la sesion una vez por minuto y al desconectar.
- GREATEST evita duplicados o retrocesos si un guardado asincrono se reintenta o llega tarde.
- Una caida abrupta puede perder la actividad del ultimo minuto. La hora del VPS debe mantenerse correcta.
- El marcador started_at refleja el primer inicio; la web muestra desde cuando existe registro.
- El modulo permanece apagado por defecto y exige la base acore_characters_new.

Interfaces contrastadas con AzerothCore upstream el 12-12-2026:
https://github.com/azerothcore/azerothcore-wotlk/blob/master/src/server/game/Scripting/ScriptDefines/PlayerScript.h
https://github.com/azerothcore/azerothcore-wotlk/blob/master/src/server/database/Database/DatabaseWorkerPool.h
El core custom puede requerir adaptar nombres de hooks, en particular OnPlayerCreatureKillCredit.
