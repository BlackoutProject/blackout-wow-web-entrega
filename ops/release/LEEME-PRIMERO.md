# Blackout: preparación para activar la web

La web está preparada para pruebas. Este paquete no certifica que las conexiones de producción estén activas y no publica nada automáticamente.

## 1. Conexión de lectura de la web

El 12 de diciembre de 2026 se comprobó la lectura en directo desde la web local con `BLACKOUT_MYSQL_TLS_PROFILE=blackout-2026`. El perfil admite exclusivamente `api.blackout-wow.com` en el puerto 3306, verifica la huella de la CA privada y exige que el certificado firmado por ella identifique el servicio MySQL de Blackout. La conexión actual no requiere ejecutar PowerShell ni modificar el VPS.

Si se sustituye el certificado por uno válido para el nombre DNS, quitar ese perfil y probar la verificación estándar antes de publicar. Mantener la validación de la cadena y de la identidad en ambos modos.

## 2. Vistas y permisos

El VPS está en modo de consulta. No ejecutar scripts de instalación. El directorio, el equipo y las clasificaciones de jefes se pueden consultar con las vistas existentes. Las vistas de apariencia, transfiguración y catálogo no están disponibles para la cuenta de lectura. El script `02-Conectar-Vistas-y-Votos.sql` queda como referencia para una futura intervención autorizada.

Los usuarios `blackout_armory_web` y `blackout_vote_web` ya existen. No volver a crearlos ni cambiar su contraseña como parte de esta actualización.

## 3. Variables privadas de la web

Usar `03-Variables-Privadas.example.txt` como lista. Guardar las contraseñas directamente en la configuración privada del alojamiento. Las variables de base de datos nunca llevan `NEXT_PUBLIC_`.

En Vercel, comprobar específicamente el entorno **Production**, incluidas las variables compartidas enlazadas. La existencia de `.env.local` en el ordenador no configura el despliegue. Tras guardar las variables, crear un nuevo despliegue para que se apliquen. La auditoría del 12/12/2026 encontró este entorno sin variables del proyecto ni compartidas enlazadas.

Falta introducir la contraseña existente de `blackout_vote_web`. La conexión de armería es solo de lectura y no sirve para guardar votos. No recuperar ni inventar puntos de clics que nunca se guardaron.

## 4. Recursos 3D

El visor necesita modelos, texturas y tablas DBC del cliente de Blackout. La caché local de pruebas no es una colección completa ni se incluye como si lo fuera.

Para un alojamiento con funciones, servir estos archivos desde HTTPS y configurar `ARMORY_ASSET_BASE_URL`. El fragmento `armory-assets.nginx.example.conf` está preparado para la configuración existente del VPS; no sustituir el archivo completo. Los recursos se ubican debajo de `C:/BlackoutWebAssets/armory-assets/v1/`, con nombres en minúsculas y manteniendo su estructura de carpetas. Nunca poner certificados, SQL o credenciales en esa carpeta.

Comprobar el fragmento y la colección de recursos antes de recargar nginx. Su instalación no se ha realizado. Para una instalación Node con disco propio puede usarse `ARMORY_ASSET_DIRECTORY` en su lugar.

## 5. Seguimiento mensual del juego

`ops/rankings/mod-blackout-rankings` contiene el módulo preparado, apagado por defecto. Requiere el código fuente y la revisión exacta del core de Blackout; no se ha compilado ni instalado en el juego. Probar primero en el reino de pruebas. No sustituir `worldserver.exe` por un ejecutable de otra versión.

Los jefes se leen del historial existente. Los votos empiezan al activar su conexión. PvP, criaturas y tiempo jugado empiezan cuando el módulo registra actividad. No existen datos suficientes para reconstruir los meses anteriores de esas tres categorías.

Las estadísticas finales dependen del guardado de `character_stats`. En ausencia de apariencia la web muestra un resumen separado de los atributos base del equipo. Las estadísticas finales solo se muestran si el servidor las proporciona.

## 6. Comprobación antes de publicar

En la carpeta de la web, con Node y sus dependencias instaladas:

```text
npm run typecheck
npm run lint
npm run test:release
npm run check:live
npm run build
```

`check:live` solo lee datos y escribe un informe local sin contraseñas, nombres de acceso ni IP de jugadores. Comprueba conexiones, vistas, catálogo, permisos de consulta de identidad, reloj, los cinco rankings y las tablas esenciales del visor. Detecta un seguimiento detenido. Una comprobación de lectura nunca simula un voto exitoso ni autoriza la publicación.

Comprobar también el alojamiento real, no solo el ordenador de desarrollo:

```text
npm run audit:armory -- https://blackout-wow.com
```

Para validar una vista previa, sustituir el dominio por la URL de ese despliegue. Esta auditoría solo hace lecturas públicas: consulta el directorio, busca un personaje devuelto por el servidor, abre su ficha en los tres idiomas, comprueba los totales y lee las cabeceras de siete tablas del visor. Un error 503, un recurso ausente o datos de una exportación impiden que pase. Guarda el resultado en `design/armory-live-audit.json` y termina con error si detecta un bloqueo. No sustituye la comprobación visual de modelos y texturas.

`test:smoke` comprueba páginas, enlaces y recursos del diseño. Que pase, o que Vercel indique «Ready», no certifica que los datos de la armería estén disponibles. No considerar finalizada su activación hasta que la comprobación contra el despliegue pase y se revise una ficha real en el navegador.

Con una cuenta de prueba autorizada, comprobar: inicio de sesión; un clic suma exactamente 1 Vote Coin; bloqueo y reloj por directorio; saldo tras recargar e iniciar sesión otra vez; otra cuenta conserva su saldo; showroom privado y enlace al Discord; equipo, transmog y modelo completos. Revisar la vista previa antes de publicar.

Referencia de recarga TLS sin reiniciar: https://dev.mysql.com/doc/refman/8.4/en/using-encrypted-connections.html
