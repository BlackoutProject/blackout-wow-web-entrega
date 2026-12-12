import { writeFile } from 'node:fs/promises';
import { auditArmory } from './lib/armory-live-audit.mjs';

const base = process.argv[2];
if (!base) {
  console.error('Uso: npm run audit:armory -- https://blackout-wow.com');
  process.exitCode = 2;
} else {
  const report = await auditArmory(base);
  await writeFile('design/armory-live-audit.json', JSON.stringify(report, null, 2) + '\n');
  for (const row of report.checks) console.log(`${row.passed ? 'PASS' : 'FAIL'} ${row.name}: ${row.status ?? 'sin comprobar'}${row.issue ? ` (${row.issue})` : ''}`);
  console.log(report.apiPassed ? 'Directorio, búsqueda y fichas operativos.' : 'Falló la comprobación de la API de armería.');
  console.log(report.essentialAssetsPassed ? 'Tablas del visor disponibles. Falta la revisión visual.' : 'Faltan recursos esenciales del visor 3D.');
  console.log('Informe guardado en design/armory-live-audit.json');
  if (!report.apiAndEssentialAssetsPassed) process.exitCode = 1;
}
