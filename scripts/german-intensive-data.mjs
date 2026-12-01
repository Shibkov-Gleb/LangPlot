import fs from 'node:fs';
import { createHash } from 'node:crypto';
export const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
export const write = (p, v) => {
  fs.mkdirSync(p.slice(0, p.lastIndexOf('/')), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n');
};
export const hash = (s) => createHash('sha256').update(s).digest('hex');
export const norm = (s) => s.normalize('NFC').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
export function maskAnswer(text,answer){const pattern=new RegExp('(?<![\\p{L}])'+answer.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}])','u');return pattern.test(text)?text.replace(pattern,'____'):undefined;}
export const lemma = (t) =>
  norm(
    t
      .replace(/[†‡*]/g, '')
      .split('/')[0]
      .replace(/\s*\([^)]*\)/g, '')
      .split(',')[0]
      .replace(/\s*\+\s*[ADG]\b.*$/, '')
      .replace(/\s*\+\s*$/, '')
      .replace(/^(?:der|die|das)\s+/i, '')
      .replace(/\s+(?:Sg\.|Pl\.)$/, ''),
  ).toLocaleLowerCase('de');
export function forms(title) {
  const clean = norm(title.replace(/[†‡*]/g, '')),
    items = clean.split(/\s*\/\s*/).map((s) =>
      s
        .replace(/\([^)]*\)/g, '')
        .split(',')[0]
        .replace(/\s*\+\s*[ADG]\b.*$/, '').replace(/\s*\+\s*$/, '')
        .replace(/^(?:der|die|das)\s+/i, '')
        .trim(),
    );
  return [...new Set(items.filter(Boolean))];
}
const patterns = new Map(),
  irregular = {
    sein: ['bin', 'bist', 'ist', 'sind', 'seid', 'war', 'waren', 'gewesen'],
    haben: ['habe', 'hast', 'hat', 'haben', 'habt', 'hatte', 'hatten'],
    essen: ['esse', 'isst', 'esst', 'essen', 'aß', 'gegessen'],
    fahren: ['fahre', 'fährst', 'fährt', 'fahrt', 'fahren', 'fuhr', 'gefahren'],
    nehmen: ['nehme', 'nimmst', 'nimmt', 'nehmt', 'nahmen', 'genommen'],
    sprechen: ['spreche', 'sprich','sprichst', 'spricht', 'sprecht', 'sprachen', 'gesprochen'],
    sehen: ['sehe', 'siehst', 'sieht', 'seht', 'sah', 'gesehen'],
    geben: ['gebe', 'gibst', 'gibt', 'gebt', 'gab', 'gegeben'],
    laufen: ['laufe', 'läufst', 'läuft', 'lauft', 'lief', 'gelaufen'],
    schlafen: ['schlafe', 'schläfst', 'schläft', 'schlaft', 'geschlafen'],
    tragen: ['trage', 'trägst', 'trägt', 'tragt', 'trug', 'getragen'],
    waschen: ['wasche', 'wäschst', 'wäscht', 'wascht', 'gewaschen'],
    ziehen: ['ziehe', 'ziehst', 'zieht', 'ziehe', 'zog', 'gezogen'],
    fangen: ['fange', 'fängst', 'fängt', 'fangt', 'gefangen'],
    wachsen: ['wachse', 'wächst', 'wachst', 'wuchs', 'gewachsen'],
  };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
Object.assign(irregular, {
  mögen: ['mag','magst','mögen','mögt','mochte','gemocht'],
  tun: ['tue','tust','tut','tun','tat','getan'],
  wollen: ['will', 'willst', 'wollt', 'wollen', 'wollte', 'wollten'],
  müssen: ['muss', 'musst', 'müsst', 'müssen', 'musste', 'mussten'],
  dürfen: ['darf', 'darfst', 'dürft', 'dürfen', 'durfte', 'durften'],
  können: ['kann', 'kannst', 'könnt', 'können', 'konnte', 'konnten'],
  möchten: ['möchte', 'möchtest', 'möchtet', 'möchten'],
  sollen: ['soll', 'sollst', 'sollt', 'sollen', 'sollte', 'sollten'],
  wissen: ['weiß', 'weißt', 'wisst', 'wissen', 'wusste', 'gewusst'],
  lesen: ['lese', 'liest', 'lest', 'lesen', 'las', 'gelesen'],
  helfen: ['helfe', 'hilfst', 'hilft', 'helft', 'helfen', 'half', 'geholfen'],
  fallen: ['falle','fällst','fällt','fallen','fallt','fiel','gefallen'],
  enthalten: ['enthalte','enthältst','enthält','enthalten','enthaltet','enthielt','enthalten'],
  gefallen: ['gefalle','gefällst','gefällt','gefallen','gefallt','gefiel'],
  schlagen: ['schlage','schlag','schlägst','schlägt','schlagt','schlagen','schlug','geschlagen'],
  versprechen: ['verspreche','versprich','versprichst','verspricht','versprechen','versprecht','versprach','versprochen'],
  treffen: ['treffe', 'triffst', 'trifft', 'trefft', 'treffen', 'traf', 'getroffen'],
  anfangen: ['fange', 'fängst', 'fängt', 'fangt', 'fangen', 'fing', 'angefangen'],
  erfinden: ['erfinde','erfindest','erfindet','erfinden','erfand','erfanden','erfunden'],
  verschwinden: ['verschwinde','verschwindest','verschwindet','verschwinden','verschwand','verschwunden'],
});
export function surface(text, title) {
  if(/^es gibt\b/.test(title))return text.match(/\b(?:es gibt|gibt es)\b/iu)?.[0];
  if(title.includes(' / '))for(const part of title.split(' / ')){const found=surface(text,part);if(found)return found;}
  if(title==='um ... herum')return text.match(/\bum\b[^.!?]{1,70}\bherum\b/iu)?.[0];
  // An article can start a verb phrase (das Bett machen), not only a noun entry.
  const nominal=/^(der|die|das)\s/.test(title)&&!title.replace(/\([^)]*\)/g,'').split(',')[0].trim().split(/\s+/).slice(1).some(p=>/^[a-zäöüß].*(?:en|eln|ern)$/u.test(p));
  if (/^sein\s*\(Possessiv\)/i.test(title)) return text.match(/\b(sein(?:e|en|em|er|es)?)\b(?=\s+[A-ZÄÖÜ])/u)?.[1];
  if (!patterns.has(title)) {
    const options = [];
    if (nominal) {
      for(const part of title.replace(/[†‡*+]/g,'').split('/')) {
        const plural=part.split(',')[1]?.trim();
        if(plural && /^[A-ZÄÖÜ][\p{L}]+$/u.test(plural)) options.push(esc(plural)+'(?:n|s)?');
      }
    }
    for (const form of forms(title)) {
      options.push(esc(form.replace(/[.!?]$/, '')));
      if (nominal) {
        options.push(esc(form) + '(?:n|en|e|er|s|es)?');
        if(/^(?:Bekannte|Verwandte|Erwachsene|Jugendliche|Angestellte|Arbeitslose|Auszubildende|Angehörige|Freiwillige)$/.test(form))options.push(esc(form.slice(0,-1))+'(?:e|en|er|es|em)');
        if (title.includes('¨')) {
          const umlaut = form
            .replace('au', 'äu')
            .replace(/a|o|u/, (c) => ({ a: 'ä', o: 'ö', u: 'ü' })[c]);
          options.push(esc(umlaut) + '(?:n|en|e|er|s|es)?');
        }
      }
    }
    const clean = title
        .replace(/[†‡*]/g, '').replace(/\s*\+\s*$/, '')
        .replace(/\+\s*[ADG].*$/, '')
        .replace(/\([^)]*\)/g, '')
        .split(',')[0]
        .trim(),
      verb = clean.split(' ').findLast(p=>(/^[a-zäöüß].*(?:en|eln|ern)$/u.test(p)||['sein','tun','wehtun'].includes(p))&&!['jemanden','jemandem'].includes(p));
    if(/^[a-zäöüß][\p{L}]+$/u.test(clean)&&!/(en|eln)$/.test(clean)&&!['in','an','auf','mit','aus','von','für','zu','um','am','im','bis','bei','durch','gegen','ohne','nach','seit','vor','über','unter','zwischen','neben','und','oder','aber','denn','weil','dass','wenn','ob','ich','du','er','sie','es','wir','ihr','man','nicht','ja','nein','doch'].includes(clean)){
      options.push(esc(clean)+'(?:e|en|er|es|em)');
      if(/(?:el|er)$/.test(clean))options.push(esc(clean.replace(/e([lr])$/,'$1'))+'(?:e|en|er|es|em)');
    }
    if (!nominal && verb) {
      options.push(esc(verb));
      let base = verb,
        prefix;
      const m = base.match(
        /^(zurück|zusammen|zurecht|weiter|heraus|hinein|raus|rein|auf|an|ab|aus|ein|mit|nach|vor|weg|um|zu|weh)(.+en|tun)$/,
      );
      if (m) {
        prefix = m[1];
        base = m[2];
      }
      const stem = /(?:eln|ern)$/.test(base)?base.slice(0,-1):base.replace(/en$/, ''),
        vs = irregular[base] ?? [
          stem + 'e',
          stem + 'st',
          stem + 't',
          stem + 'en',
          stem + 'et',
          stem + 'est',
          stem + 'te',
          stem + 'ten',
          'ge' + stem + 't',
          ...(/[dt]$/.test(stem)?[]:[stem]),
        ];
      for (const v of vs){
        if(prefix){options.push(esc(prefix+v));options.push(esc(prefix+'zu'+base));}
        options.push(
          prefix
            ? esc(v) + '(?=[^.!?]*\\b' + esc(prefix) + '\\b(?=\\s*(?:[.!?,;:]|$|als\\b|wie\\b|und\\b|oder\\b)))'
            : esc(v),
        );
      }
    }
    patterns.set(title, new RegExp('(?<![\\p{L}])(' + options.join('|') + ')(?![\\p{L}])', 'iu'));
  }
  const phrase = title
      .replace(/[†‡*]/g, '').replace(/\s*\+\s*$/, '')
      .replace(/\+\s*[ADG].*$/, '')
      .replace(/\([^)]*\)/g, '')
      .split('/')[0]
      .split(',')[0]
      .trim(),
    parts = phrase.split(/\s+/),
    verb = parts.findLast(p=>(/^[a-zäöüß].*(?:en|eln|ern)$/u.test(p)||['sein','tun','wehtun'].includes(p))&&!['jemanden','jemandem'].includes(p));
  if (!nominal && parts.length > 1 && verb) {
    if (parts[0] === 'sich' && !/\b(mich|dich|mir|dir|sich|uns|euch)\b/i.test(text)) return undefined;
    for (const anchor of parts
      .filter(p=>p!==verb)
      .filter(
        (s) => !['sich', 'der', 'die', 'das', 'den', 'dem', 'ein', 'eine', 'einen','einem','einer','eines','jemandem','jemanden','jemand','jmd.','etwas','...'].includes(s),
      ))
      if (
        !new RegExp('(?<![\\p{L}])' + esc(anchor) + '(?:n|en|e|er|s)?(?![\\p{L}])', 'iu').test(text)
      )
        return undefined;
    if (
      verb === 'sein' &&
      parts.length === 2 &&
      !new RegExp('\\b' + esc(parts[0]) + '\\b(?=\\s*(?:[.!?,;:]|$))', 'iu').test(text)
    )
      return undefined;
  }
  let match=text.match(patterns.get(title));if(!match)return undefined;
  if(nominal&&!forms(title)[0]?.includes(' ')&&/^[a-zäöü]/.test(match[1])){
    const re=new RegExp(patterns.get(title).source,'giu');match=[...text.matchAll(re)].find(m=>/^[A-ZÄÖÜ]/.test(m[1]));if(!match)return undefined;
  }
  if(nominal&&!forms(title)[0]?.includes(' ')&&/^[a-zäöü]/.test(match[1]))return undefined;
  if(verb&&/^[A-ZÄÖÜ]/.test(match[1])&&/\b(?:der|die|das|den|dem|eine?|einen|meine?|deine?|viele|alle)\s+$/i.test(text.slice(0,match.index)))return undefined;
  return match[1];
}
export function baseGraph(p, number) {
  const owned = p.scenes.filter((s) => s.id.startsWith('u' + number + '-')),
    removed = new Map(
      p.scenes
        .filter(
          (s) =>
            s.exercise ||
            /^(?:learn-|recall-|read-|grammar-revisit)/.test(s.id) ||
            /-(?:reading-notes|practice-.+-read|grammar-check-read|insert)$/.test(s.id),
        )
        .map((s) => [
          s.id,
          s.exercise
            ? s.choices.find((c) => c.id === s.exercise.correct)?.target
            : s.choices[0]?.target,
        ]),
    );
  function resolve(id, seen = new Set()) {
    if (seen.has(id)) throw Error('Loop ' + id);
    if (removed.has(id)) {
      seen.add(id);
      return resolve(removed.get(id), seen);
    }
    return id;
  }
  return owned
    .filter((s) => !removed.has(s.id))
    .map((s) => ({
      ...structuredClone(s),
      choices: s.choices.map((c) => ({ ...structuredClone(c), target: resolve(c.target) })),
    }));
}
