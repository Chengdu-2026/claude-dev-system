// Erzeugt eine in sich geschlossene index.html aus index.template.html + plausibility.js.
// Ziel: Die Datei läuft ohne Server (file://) und damit direkt am Handy.
//
// plausibility.js bleibt die einzige, getestete Quelle der Logik; hier wird sie nur
// (ohne die export-Schlüsselwörter) in das <script>-Tag der Vorlage eingesetzt.
//
// Aufruf:  node build.js

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const dir = dirname(fileURLToPath(import.meta.url));
const PLACEHOLDER = '/*__PLAUSIBILITY_CORE__*/';

const core = readFileSync(join(dir, 'plausibility.js'), 'utf8')
  .replace(/^export\s*\{[^}]*\};?\s*$/gm, '') // Sammel-Export am Dateiende entfernen
  .replace(/^export\s+/gm, '') // "export function"/"export const" → normale Deklaration
  .trim();

const template = readFileSync(join(dir, 'index.template.html'), 'utf8');
if (!template.includes(PLACEHOLDER)) {
  console.error(`Platzhalter ${PLACEHOLDER} nicht in index.template.html gefunden.`);
  process.exit(1);
}

const html = template.replace(PLACEHOLDER, () => core);

if (/\bimport\s|\bexport\s/.test(html.split('</style>')[1] ?? '')) {
  console.error('Warnung: index.html enthält noch import/export — wäre auf file:// nicht lauffähig.');
  process.exit(1);
}

writeFileSync(join(dir, 'index.html'), html);
console.log(`index.html erzeugt (${html.length} Zeichen, single-file, handy-tauglich).`);
