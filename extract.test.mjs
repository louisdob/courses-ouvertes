import assert from 'node:assert/strict';
import { test } from 'node:test';

import { extractRaces, findDistances, isRace, nextPeriod, parseCsv, sameName, tidyName } from './extract.mjs';

test('lit les guillemets, virgules et retours à la ligne', () => {
  assert.deepEqual([...parseCsv('\ufeffa,b\r\n"x, ""y""\nz",\n1,2')], [['a', 'b'], ['x, "y"\nz', ''], ['1', '2']]);
  assert.throws(() => [...parseCsv('"ouvert')]);
});

test('garde les courses à pied', () => {
  for (const name of ['Trail de Lorette', "Vailhau'Trail", 'ASICS Marathon de Paris', 'Les foulées de Saint-Divy',
    'La Corrida Dinannaise', 'Les 10 km et 5 km de Marseille by ASPTT', '44ème Course pédestre de la Bonette',
    'LHUT - Le Havre Urban Trail 2027', '15 km du Havre 2027', 'Course Nature']) {
    assert.ok(isRace(name, '', true), name);
  }
  assert.ok(isRace('La Ronde des Nestes', 'Course à pied de 12 km', true));
});

test('écarte les autres événements', () => {
  for (const name of ['Concert : Pony Pony Run Run', 'Course camarguaise', 'Course landaise', 'Course de ski de randonnée',
    'Triathlon Alpe d’Huez', 'Stage Trail Morvan', 'Annulé - Trail du Lac', 'Course hippique', '3ème Bike&Run de Brumath',
    'Marathon 12 en 12 et concours de puzzle', "Course d'orientation nocturne", 'Course de côte', 'RONDE DES CRÈCHES',
    'Be "Fort"! Préparez votre trail avant de le courir.']) {
    assert.ok(!isRace(name, 'Départ 10 km', true), name);
  }
  for (const name of ['L’Art du Vitrail', 'Kids Trail', 'Randonnée du Marathon des Vins', 'Marathon International de Bessans (MIB)']) {
    assert.ok(!isRace(name, '', true), name);
  }
  assert.ok(!isRace('Toto - Christopher Cross', '', false));
  assert.ok(!isRace('Course des flammes', '', true));
  assert.ok(!isRace('Marathon International de Bessans', 'Course de ski de fond', true));
});

test('choisit la prochaine période courte', () => {
  const p = '2026-05-31<->2026-05-31|2027-06-13<->2027-06-14|2027-01-01<->2027-12-31';
  assert.deepEqual(nextPeriod(p, '2026-12-26'), { start: '2027-06-13', end: '2027-06-14' });
  assert.equal(nextPeriod('2026-01-01<->2026-01-01', '2026-12-26'), null);
  assert.equal(nextPeriod('', '2026-12-26'), null);
});

test('trouve les distances sans se faire piéger', () => {
  assert.deepEqual(findDistances('Trail', 'Parcours de 10, 21 et 42 km, enfants 2 km'), [10, 21, 42]);
  assert.deepEqual(findDistances('Trail', '8km / 15,5 km'), [8, 15.5]);
  assert.deepEqual(findDistances('Trail', 'À 20 km de Nantes, à 12 km/h'), []);
  assert.deepEqual(findDistances('Semi-marathon de X', ''), [21.1]);
  assert.deepEqual(findDistances('Marathon de X', ''), [42.2]);
  assert.deepEqual(findDistances('Marathon et semi-marathon de X', '42,19 km, 21 km'), [21.1, 42.2]);
  assert.deepEqual(findDistances('Trail', 'Plus de 200 km de sentiers'), []);
});

test('rapproche les noms d’une même épreuve', () => {
  assert.ok(sameName('Sport : Les foulées de Montgeon 2027', 'Foulées de Montgeon'));
  assert.ok(!sameName('Trail des Forts', 'Trail du Château'));
});

test('nettoie les noms', () => {
  assert.equal(tidyName('TRAIL DE LA BAROUSSE'), 'Trail de la Barousse');
  assert.equal(tidyName('Sport : Les foulées'), 'Les foulées');
});

test('extrait, dédoublonne et ne publie aucun contact', () => {
  const head = 'Nom_du_POI,Categories_de_POI,Code_postal_et_commune,Periodes_regroupees,Contacts_du_POI,Description,URI_ID_du_POI';
  const row = (id, name, day, desc = '') =>
    `"${name}",#SportsEvent,76600#Le Havre,${day}<->${day},"Jean 0600000000 a@b.fr#https://exemple.fr/x",${desc},https://d/${id}`;
  const out = extractRaces(
    [head, row('1', 'Trail du Port', '2027-03-01'), row('2', 'TRAIL DU PORT', '2027-03-02', '12 km'), row('3', 'Trail des Forts', '2027-03-01')].join('\n'),
    '2026-12-26',
  );
  assert.equal(out.length, 2);
  const port = out.find((r) => r.name === 'Trail du Port');
  assert.deepEqual(port.distances, [12]);
  assert.equal(port.url, 'https://exemple.fr/x');
  assert.ok(!JSON.stringify(out).includes('0600000000') && !JSON.stringify(out).includes('a@b.fr'));
  assert.throws(() => extractRaces('a,b\n1,2', '2026-12-26'));
});

test('ne publie pas de profil Facebook personnel', () => {
  const csv = `Nom_du_POI,Categories_de_POI,Code_postal_et_commune,Periodes_regroupees,Contacts_du_POI,Description,URI_ID_du_POI
Trail du Lac,#SportsEvent,74000#Annecy,2027-03-01<->2027-03-01,#https://www.facebook.com/profile.php?id=1,,https://d/1`;
  assert.equal(extractRaces(csv, '2026-12-26')[0].url, null);
});
