# Blackout: preparación para activar la web

La web está preparada para pruebas. Este paquete no certifica que las conexiones de producción estén activas y no publica nada automáticamente.

## 1. Conexión segura, en el VPS

Extraer la carpeta completa. Abrir **PowerShell como administrador**, fuera de SQLyog, y ejecutar `ops/release/01-Conectar-MySQL-Seguro.ps1`.

El asistente pide el usuario y la contraseña **administradora de MySQL**, no la de Windows. La contraseña se escribe oculta y nunca debe enviarse al chat. Necesita permisos para cambiar variables, recargar TLS y consultar su configuración persistida.

El asistente crea un certificado nuevo firmado por la CA de MySQL existente, con los nombres `api.blackout-wow.com`, `localhost` y la dirección de bucle local. Comprueba que se conecta al directorio de datos indicado, guarda las rutas anteriores, recarga TLS y abre una conexión nueva que verifica la CA y la identidad. Solo entonces persiste las rutas. Ante un error intenta restaurarlas. No cambia personajes, puntos ni cuentas; no reinicia MySQL ni el juego.

La comprobación inicial usa la CA de MySQL en una conexión exclusivamente local. La comprobación posterior exige identidad. La web sigue exigiendo ambas comprobaciones en todo momento.

Si aparece un error de acceso a archivos, de permisos MySQL o de política de ejecución, detenerse y compartir solo el mensaje. No desactivar la seguridad ni reiniciar servicios para resolverlo.

## 2. Vistas y permisos, en SQLyog

Después de verificar TLS, ejecutar completo `02-Conectar-Vistas-y-Votos.sql`. Conserva los registros existentes; crea lo que falta y prepara las vistas de lectura de armería, transmog, showroom y rankings. Concede únicamente los permisos web indicados. No cambia contraseñas ni entrega objetos o puntos.

Los usuarios `blackout_armory_web` y `blackout_vote_web` ya existen. No volver a crearlos ni cambiar su contraseña como parte de esta actualización.

## 3. Variables privadas de la web

Usar `03-Variables-Privadas.example.txt` como lista. Guardar las contraseñas directamente en la configuración privada del alojamiento. Las variables de base de datos nunca llevan `NEXT_PUBLIC_`.

Falta introducir la contraseña existente de `blackout_vote_web`. La conexión de armería es solo de lectura y no sirve para guardar votos. No recuperar ni inventar puntos de clics que nunca se guardaron.

## 4. Recursos 3D

El visor necesita modelos, texturas y tablas DBC del cliente de Blackout. La caché local de pruebas no es una colección completa ni se incluye como si lo fuera.

Para un alojamiento con funciones, servir estos archivos desde HTTPS y configurar `ARMORY_ASSET_BASE_URL`. El fragmento `armory-assets.nginx.example.conf` está preparado para la configuración existente del VPS; no sustituir el archivo completo. Los recursos se ubican debajo de `C:/BlackoutWebAssets/armory-assets/v1/`, con nombres en minúsculas y manteniendo su estructura de carpetas. Nunca poner certificados, SQL o credenciales en esa carpeta.

Comprobar el fragmento y la colección de recursos antes de recargar nginx. Su instalación no se ha realizado. Para una instalación Node con disco propio puede usarse `ARMORY_ASSET_DIRECTORY` en su lugar.

## 5. Seguimiento mensual del juego

`ops/rankings/mod-blackout-rankings` contiene el módulo preparado, apagado por defecto. Requiere el código fuente y la revisión exacta del core de Blackout; no se ha compilado ni instalado en el juego. Probar primero en el reino de pruebas. No sustituir `worldserver.exe` por un ejecutable de otra versión.

Los jefes se leen del historial existente. Los votos empiezan al activar su conexión. PvP, criaturas y tiempo jugado empiezan cuando el módulo registra actividad. No existen datos suficientes para reconstruir los meses anteriores de esas tres categorías.

Las estadísticas finales de personajes dependen también del guardado de `character_stats`. Si sigue vacío, la web indica que faltan estadísticas; no suma atributos de objetos para inventarlas. Revisar la configuración real `PlayerSave.Stats.MinLevel` y `PlayerSave.Stats.SaveOnlyOnLogout` con el administrador antes de cualquier cambio del juego.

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

Con una cuenta de prueba autorizada, comprobar: inicio de sesión; un clic suma exactamente 1 Vote Coin; bloqueo y reloj por directorio; saldo tras recargar e iniciar sesión otra vez; otra cuenta conserva su saldo; showroom privado y enlace al Discord; equipo, transmog y modelo completos. Revisar la vista previa antes de publicar.

Referencia de recarga TLS sin reiniciar: https://dev.mysql.com/doc/refman/8.4/en/using-encrypted-connections.html
