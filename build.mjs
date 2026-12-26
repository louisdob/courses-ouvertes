import { readFile, writeFile } from 'node:fs/promises';

import { extractRaces } from './extract.mjs';

const SOURCE = 'https://www.data.gouv.fr/api/1/datasets/r/2c6023f2-ffce-4c1a-9728-bdc020e463b5';
const OUTPUT = new URL('./data/courses.json', import.meta.url);
const MIN_RACES = 100;

const local = process.argv[2];
let csv;
if (local) {
  csv = await readFile(local, 'utf8');
} else {
  const response = await fetch(SOURCE, { signal: AbortSignal.timeout(300_000) });
  if (!response.ok) throw new Error(`Téléchargement impossible (${response.status}).`);
  csv = await response.text();
}

const today = new Date().toISOString().slice(0, 10);
const races = extractRaces(csv, today);
const previous = await readFile(OUTPUT, 'utf8').then(JSON.parse, () => null);

// Mieux vaut garder la liste d'hier que publier une liste cassée.
if (races.length < MIN_RACES || (previous && races.length < previous.count / 2)) {
  throw new Error(`Seulement ${races.length} courses trouvées : liste non publiée.`);
}

await writeFile(
  OUTPUT,
  `${JSON.stringify(
    {
      source: 'DATAtourisme',
      sourceUrl: 'https://www.datatourisme.fr',
      licence: 'Licence Ouverte (Etalab)',
      updated: today,
      count: races.length,
      races,
    },
    null,
    1,
  )}\n`,
);
console.log(`${races.length} courses, dont ${races.filter((r) => r.distances.length).length} avec une distance.`);
