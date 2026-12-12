# Blackout WoW — Web

Portal en Next.js con armería, visor 3D, showroom Donor privado, Vote Coins por cuenta y clasificaciones mensuales de los diez primeros.

## Ejecutar y comprobar

```text
npm ci
npm run dev
```

Antes de una entrega:

```text
npm run typecheck
npm run lint
npm run test:armory
npm run test:donor
npm run test:vote-coins
npm run test:account-access
npm run test:rankings
npm run test:release
npm run check:live
npm run build
```

La conexión a datos reales usa variables privadas de servidor y verifica TLS y la identidad de MySQL. Un build correcto no implica que las conexiones estén activas. `check:live` lee datos sin conceder puntos y deja su resultado en `design/live-connection-readiness.json`.

## Activación

Seguir [la guía de activación](ops/release/LEEME-PRIMERO.md). Incluye el asistente de TLS para el VPS, SQL de vistas y permisos, variables privadas, alojamiento de los recursos 3D y el módulo de registro mensual.

- Solo cuentas autenticadas pueden usar votos y showroom.
- Cada clic disponible concede un punto de voto a la cuenta web, con espera por directorio. No se verifica el voto externo.
- La armería consulta personajes nuevos; el censo general conserva ambas bases sin sumar cuentas web y cuentas del juego.
- Las apariencias de transmog no cambian los atributos del equipo real.
- El showroom dirige las donaciones al Discord oficial; no procesa compras ni entrega objetos.
- Los rankings son mensuales UTC, máximo diez puestos por categoría. No se inventan registros anteriores al inicio del seguimiento.
- Las exportaciones de `.qa` solo funcionan en desarrollo explícito y no sustituyen datos reales en producción.

No incluir `.env`, certificados privados, exportaciones de cuentas, `.qa`, `node_modules` o `.next` en una entrega. El empaquetador `scripts/package-release.ps1` usa una lista explícita de archivos permitidos y comprueba el ZIP.

La publicación definitiva requiere revisar la vista previa y completar las pruebas con una cuenta autorizada.
