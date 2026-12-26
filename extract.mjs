/** Tri des courses à pied dans l'agenda « fêtes et manifestations » de DATAtourisme. */

export const normalize = (value) =>
  (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Lit un CSV (guillemets, retours à la ligne inclus) ligne par ligne, sans tout garder en mémoire. */
export function* parseCsv(text) {
  let row = [];
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  while (i < text.length) {
    let field = '';
    if (text[i] === '"') {
      i++;
      for (;;) {
        const end = text.indexOf('"', i);
        if (end === -1) throw new Error('CSV invalide : guillemet non fermé.');
        field += text.slice(i, end);
        i = end + 1;
        if (text[i] !== '"') break;
        field += '"';
        i++;
      }
    } else {
      const start = i;
      while (i < text.length && text[i] !== ',' && text[i] !== '\n' && text[i] !== '\r') i++;
      field = text.slice(start, i);
    }
    row.push(field);
    if (text[i] === ',') {
      i++;
      if (i === text.length) row.push('');
      else continue;
    }
    if (text[i] === '\r') i++;
    if (text[i] === '\n') i++;
    yield row;
    row = [];
  }
}

// Mots qui suffisent à reconnaître une course à pied.
const STRONG =
  /\b((?!vitrails?\b)\w*trails?|marathons?|foulees?|corridas?|courses? a pied|courses? pedestres?|courses? nature|ekiden)\b/;
// Mots ambigus : demandent la catégorie « sport » et une confirmation.
const WEAK = /\b(courses?|courir|cross|\w*run|running|ronde|boucles|montee|ultra|\d+ ?km)\b/;
const CONFIRM =
  /\b(courses? a pied|courses? pedestres?|courses? nature|coureurs?|coureuses?|running|trails?|foulees?|marathon|joggeurs?|\d+ ?kms?)\b/;
const OTHER_SPORT =
  /\b(ski|skis|skieurs?|skating|biathlon|raquettes?|velos?|cyclo\w*|cyclistes?|cyclisme|vtt\w*|gravel|bike\w*|riders?|ride|motos?|enduro|quad|rallye|karting|auto\w*|voitures?|hippiques?|equestres?|chevaux|attelage|chiens?|canicross|cani\w*|traineaux?|camarguaises?|landaises?|taurine|orientation|triathlons?|duathlons?|aquathlons?|swimrun|swim|natation|nage|kayak|canoe|paddle|voile|regates?|patins?|rollers?|hyrox|cote de|course de cote|caisses?|tacots?|garcons de cafe)\b/;
const NOT_A_RACE =
  /\b(concert|theatre|spectacle|visites?|expositions?|expo|conference|table ronde|ateliers?|stages?|seances?|sorties?|initiation|decouverte|preparez|preparation|entrainements?|run club|film|projection|cinema|lecture|mediatheque|puzzles?|jeux?|danse|chasse|marche de|marche semi nocturne|vide grenier|brocante|soiree|repas|loto|petanque|creches?|veilleur|cathedrale|carnaval|cavalcade|benevoles?|kids|enfants?|ecoliers|poneys?|annulee?s?|reportee?s?|championnats? du monde|coupe du monde)\b/;
const NORDIC = /\b(ski de fond|ski nordique|skating|skieurs?|fondeurs?)\b/;

// Épreuves de ski de fond dont la fiche ne le dit pas.
const KNOWN_NORDIC = /\bmarathon international de bessans\b/;

export function isRace(name, description, isSport) {
  const n = normalize(name);
  if (/^randonnees?\b/.test(n) || KNOWN_NORDIC.test(n)) return false;
  if (OTHER_SPORT.test(n) || NOT_A_RACE.test(n)) return false;
  const d = normalize(description);
  if (NORDIC.test(d) && !/trail/.test(n)) return false;
  if (STRONG.test(n)) return isSport || !/^marathons?\b(?!.*\b(de|du|des)\b)/.test(n);
  if (!isSport || !WEAK.test(n)) return false;
  if (OTHER_SPORT.test(d)) return false;
  return CONFIRM.test(n) || CONFIRM.test(d);
}

/** Prochaine période de 7 jours au plus. Un agenda plus long n'est pas une course. */
export function nextPeriod(periods, today) {
  return (
    [...(periods ?? '').matchAll(/(\d{4}-\d{2}-\d{2})<->(\d{4}-\d{2}-\d{2})/g)]
      .map(([, start, end]) => ({ start, end }))
      .filter((p) => p.start >= today && p.end >= p.start)
      .filter((p) => (Date.parse(p.end) - Date.parse(p.start)) / 86_400_000 <= 7)
      .sort((a, b) => a.start.localeCompare(b.start))[0] ?? null
  );
}

/**
 * Distances écrites dans le nom ou le texte. Ce sont des indices, à vérifier par la personne :
 * on écarte « à 20 km de Nantes », « 12 km/h » et ce qui sort de 5 à 180 km.
 */
export function findDistances(name, description) {
  const found = new Set();
  const n = normalize(name);
  if (/\bsemi marathon\b/.test(n)) found.add(21.1);
  if (/\bmarathon\b/.test(n.replace(/\bsemi marathon\b/g, '')) && !/\b(relais|trail|foulees)\b/.test(n)) found.add(42.2);
  const text = `${name}. ${description ?? ''}`;
  const list = /(?<![\d,.])((?:\d{1,3}(?:[.,]\d{1,2})?\s*(?:kms?)?\s*(?:,|\/|-|et|ou|&)\s*)*\d{1,3}(?:[.,]\d{1,2})?)\s*kms?\b(?!\s*\/?\s*h\b)/gi;
  for (const match of text.matchAll(list)) {
    const before = text.slice(Math.max(0, match.index - 14), match.index).toLowerCase();
    const after = text.slice(match.index + match[0].length, match.index + match[0].length + 12).toLowerCase();
    if (/(à|a|environ|seulement)\s*$/.test(before) && /^\s*(de|du|d’|d'|au|des)\b/.test(after)) continue;
    if (/^\s*(de sentiers|de pistes|de côtes|de plage|autour|à la ronde)/.test(after)) continue;
    if (/(marche|rando\w*|vélo|vtt)\s*(de|:|-)?\s*$/.test(before)) continue;
    for (const [value] of match[1].matchAll(/\d{1,3}(?:[.,]\d{1,2})?/g)) {
      const km = Number(value.replace(',', '.'));
      if (km >= 5 && km <= 180) found.add(km);
    }
  }
  return tidyDistances([...found]);
}

/** Trie et retire les arrondis : 42 ou 42,19 à côté de 42,2. */
function tidyDistances(list) {
  const near = (km, ref) => km !== ref && Math.abs(km - ref) <= 0.25 && list.includes(ref);
  return [...new Set(list)].filter((km) => !near(km, 42.2) && !near(km, 21.1)).sort((a, b) => a - b);
}

const GENERIC = new Set(
  'a au aux by d de des du en et l la le les sur sous un une course courses pied sport sports trail trails marathon semi foulees foulee corrida run running nature urban edition eme e er ere km kms'.split(' '),
);
const tokens = (name) =>
  normalize(name)
    .split(' ')
    .filter((t) => t.length > 1 && !GENERIC.has(t) && !/^\d+(e|eme|er|ere)?$/.test(t));

/** Vrai si les deux noms désignent sans doute la même épreuve, dans la même ville. */
export function sameName(a, b) {
  const [x, y] = [tokens(a), tokens(b)];
  if (x.length === 0 || y.length === 0) return true;
  const common = x.filter((t) => y.includes(t)).length;
  return common / Math.min(x.length, y.length) >= 0.5;
}

const SMALL = new Set('de du des d la le les l sur sous en et à au aux'.split(' '));
/** « TRAIL DE LA BAROUSSE » devient « Trail de la Barousse ». */
export function tidyName(name) {
  let text = name.replace(/\s+/g, ' ').replace(/^sports?\s*[:-]\s*/i, '').trim();
  if (text === text.toUpperCase()) {
    text = text
      .toLowerCase()
      .replace(/[\p{L}\d]+/gu, (w, i) => (i > 0 && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1)));
  }
  return text.slice(0, 80);
}

function firstUrl(contacts) {
  const url = /https?:\/\/[^\s|#"<>]+/.exec(contacts ?? '')?.[0];
  // Ces adresses peuvent mener au profil personnel d'un bénévole.
  if (!url || !URL.canParse(url) || /facebook\.com\/(profile\.php|people\/)/i.test(url)) return null;
  return url;
}

export function extractRaces(csv, today) {
  const rows = parseCsv(csv);
  const header = rows.next().value ?? [];
  const col = (name) => {
    const index = header.indexOf(name);
    if (index === -1) throw new Error(`Colonne absente : ${name}`);
    return index;
  };
  const C = {
    name: col('Nom_du_POI'),
    types: col('Categories_de_POI'),
    town: col('Code_postal_et_commune'),
    periods: col('Periodes_regroupees'),
    contacts: col('Contacts_du_POI'),
    description: col('Description'),
    uri: col('URI_ID_du_POI'),
  };

  const races = [];
  for (const row of rows) {
    const period = nextPeriod(row[C.periods], today);
    if (!period || !isRace(row[C.name], row[C.description], row[C.types].includes('SportsEvent'))) continue;
    const [postcode, town] = row[C.town].split('#');
    if (!town || !/^\d{5}$/.test(postcode)) continue;
    const name = tidyName(row[C.name]);
    races.push({
      id: row[C.uri].split('/').pop(),
      name,
      date: period.start,
      ...(period.end > period.start && { endDate: period.end }),
      town: town.trim(),
      department: /^9[78]/.test(postcode) ? postcode.slice(0, 3) : postcode.slice(0, 2),
      distances: findDistances(name, row[C.description]),
      trail: /trail|\bultra\b/.test(normalize(name)),
      url: firstUrl(row[C.contacts]),
    });
  }
  return dedupe(races);
}

/** Une même épreuve revient souvent, une fois par office de tourisme ou par jour. */
export function dedupe(races) {
  const byTown = new Map();
  const byName = new Map();
  const sorted = [...races].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  for (const race of sorted) {
    const key = `${race.department}-${normalize(race.town)}`;
    const list = byTown.get(key) ?? [];
    byTown.set(key, list);
    // Même nom et même jour dans deux communes du département : une seule épreuve.
    const words = tokens(race.name).join(' ');
    const exact = `${race.department}-${race.date}-${words}`;
    const twin =
      list.find(
        (r) =>
          Date.parse(race.date) - Date.parse(r.date) <= 3 * 86_400_000 && sameName(r.name, race.name),
      ) ?? (words.includes(' ') ? byName.get(exact) : undefined);
    if (!twin) {
      const kept = { ...race };
      list.push(kept);
      byName.set(exact, kept);
      continue;
    }
    twin.distances = tidyDistances([...twin.distances, ...race.distances]);
    twin.url ??= race.url;
    twin.trail ||= race.trail;
  }
  return [...byTown.values()]
    .flat()
    .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'fr'));
}
