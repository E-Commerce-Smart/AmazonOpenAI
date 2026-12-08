// Shared helpers: load team data, resolve "who owns this path", parse entity specs.
// Owner: wadea. Used by scripts/team.mjs (check/who/whoami), scripts/generate.mjs, scripts/scaffold.mjs.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const readJson = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

export const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[\s_]+/g, '-').toLowerCase();
export const pascal = (s) => kebab(s).split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join('');
export const camel = (s) => { const p = pascal(s); return p[0].toLowerCase() + p.slice(1); };
export const upperSnake = (s) => kebab(s).replace(/-/g, '_').toUpperCase();

export function globToRegex(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        if (glob[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
      } else re += '[^/]*';
    } else re += c.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp('^' + re + '$');
}
const specificity = (glob) => glob.split(/[*]/)[0].length + glob.replace(/\*/g, '').length / 1000;

export function featureDir(f) { return `src/app/features/${f.key}`; }
export function moduleDir(m) { return `src/app/features/${m.kind === 'ai' ? 'ai' : 'advanced'}/${m.slug}`; }
export function entityFiles(e) {
  return {
    model: `src/app/data/models/${kebab(e.entity)}.model.ts`,
    repository: `src/app/data/repositories/${kebab(e.collection)}.repository.ts`,
    mock: `mock-data/${e.collection}.json`,
    schema: `team/entities/${e.collection}.json`,
  };
}

export function loadTeam() {
  const members = readJson('team/members.json');
  const features = readJson('team/features.json');
  const pages = readJson('team/pages.json');
  const modules = readJson('team/modules.json');
  const zonesCfg = readJson('team/zones.json');
  const entities = readdirSync(join(ROOT, 'team/entities'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => readJson(`team/entities/${f}`));

  // per-member prompts (team/prompts/<key>.json) and onboarding profiles (team/profiles/<key>.json)
  const prompts = { pages: {}, modules: {}, foundation: {} };
  const profiles = {};
  for (const key of Object.keys(members)) {
    const pf = `team/prompts/${key}.json`;
    if (existsSync(join(ROOT, pf))) {
      const j = readJson(pf);
      Object.assign(prompts.pages, j.pages ?? {});
      Object.assign(prompts.modules, j.modules ?? {});
      prompts.foundation[key] = j.foundation ?? [];
    } else prompts.foundation[key] = [];
    const prof = `team/profiles/${key}.json`;
    if (existsSync(join(ROOT, prof))) {
      profiles[key] = readJson(prof);
      if (profiles[key].github) members[key].github = profiles[key].github;
    }
  }

  prompts.details = existsSync(join(ROOT, 'team/prompts/details.json')) ? readJson('team/prompts/details.json') : {};

  const rules = [];
  const add = (glob, owner, label, priority = 0) => rules.push({ glob, owner, label, priority, re: globToRegex(glob), spec: specificity(glob) });
  for (const z of zonesCfg.zones) for (const p of z.paths) add(p, z.owner, z.label, z.priority ?? 0);
  for (const f of features) add(`${featureDir(f)}/**`, f.owner, `feature: ${f.title}`);
  for (const m of modules) add(`${moduleDir(m)}/**`, m.owner, `module #${m.no}: ${m.name}`);
  for (const e of entities) for (const p of Object.values(entityFiles(e))) add(p, e.owner, `entity: ${e.collection}`);
  for (const key of Object.keys(members)) add(`team/profiles/${key}.json`, key, `profile of ${members[key].name}`);
  rules.sort((a, b) => b.priority - a.priority || b.spec - a.spec);

  const open = zonesCfg.openPaths.map(globToRegex);
  const ownerOf = (path) => {
    const p = path.replace(/\\/g, '/').replace(/^\.\//, '');
    const hit = rules.find((r) => r.re.test(p));
    return hit ? { owner: hit.owner, rule: hit.glob, label: hit.label } : { owner: zonesCfg.defaultOwner, rule: '(default)', label: 'default owner' };
  };
  const isOpen = (path) => open.some((re) => re.test(path.replace(/\\/g, '/')));
  return { members, features, pages, modules, entities, zonesCfg, rules, ownerOf, isOpen, prompts, profiles };
}

// ---------- entity field spec parsing ----------
// "type // description"; key may end with "?" (optional); nested object = {..}; array of objects = [{..}]
export function parseFields(fields) {
  return Object.entries(fields).map(([rawKey, spec]) => {
    const optional = rawKey.endsWith('?');
    const name = optional ? rawKey.slice(0, -1) : rawKey;
    if (Array.isArray(spec)) return { name, optional, kind: 'objectArray', fields: parseFields(spec[0]) };
    if (spec && typeof spec === 'object') return { name, optional, kind: 'object', fields: parseFields(spec) };
    const [typeRaw, ...d] = String(spec).split(' // ');
    let type = typeRaw.trim();
    const desc = d.join(' // ').trim();
    let isArray = false;
    if (type.endsWith('[]')) { isArray = true; type = type.slice(0, -2); }
    if (type.startsWith('ref:')) return { name, optional, kind: 'ref', ref: type.slice(4), isArray, desc };
    if (type.startsWith('enum:')) return { name, optional, kind: 'enum', values: type.slice(5).split('|'), isArray, desc };
    return { name, optional, kind: 'prim', prim: type, isArray, desc };
  });
}

const PRIM_TS = { string: 'string', number: 'number', money: 'number', boolean: 'boolean', date: 'string', datetime: 'string', url: 'string', email: 'string', phone: 'string', id: 'string', json: 'Record<string, unknown>' };
export function tsType(f, indent = '  ') {
  let t;
  if (f.kind === 'ref') t = 'string';
  else if (f.kind === 'enum') t = f.values.map((v) => `'${v}'`).join(' | ');
  else if (f.kind === 'prim') t = PRIM_TS[f.prim] ?? 'string';
  else {
    const inner = f.fields.map((c) => `${indent}  ${c.name}${c.optional ? '?' : ''}: ${tsType(c, indent + '  ')};${c.desc ? ` // ${c.desc}` : ''}`).join('\n');
    t = `{\n${inner}\n${indent}}`;
    return f.kind === 'objectArray' ? `Array<${t}>` : t;
  }
  if (f.isArray) t = f.kind === 'enum' ? `Array<${t}>` : `${t}[]`;
  return t;
}
export function typeLabel(f) {
  if (f.kind === 'object') return 'object';
  if (f.kind === 'objectArray') return 'object[]';
  const suffix = f.isArray ? '[]' : '';
  if (f.kind === 'ref') return `ref → ${f.ref}${suffix}`;
  if (f.kind === 'enum') return `enum${suffix}`;
  return `${f.prim}${suffix}`;
}

// ---------- sample data generation ----------
function sampleString(key, i) {
  const k = key.toLowerCase();
  if (/(^|[a-z])no$/.test(key)) return `NO-2026-${String(i + 1).padStart(4, '0')}`;
  if (k.includes('name')) return i ? `Sample Name ${i + 1}` : 'Sample Name';
  if (k === 'slug' || k.endsWith('slug')) return `sample-slug-${i + 1}`;
  if (k.includes('title') || k === 'label' || k === 'subject') return 'Sample title';
  if (/(description|body|notes|message|terms|scope|policy|reason|comment)/.test(k)) return 'Sample text describing this record.';
  if (k.includes('city')) return 'Amman';
  if (k.includes('country')) return 'Jordan';
  if (k.includes('address') || k === 'line1' || k === 'location') return '12 Sample Street';
  if (k === 'currency') return 'JOD';
  if (k.includes('uid')) return 'firebase-uid-abc123';
  if (k.includes('code')) return 'QR-000123';
  if (k.includes('reference')) return 'PAY-2026-000123';
  if (k === 'start' || k === 'end' || k.endsWith('time')) return '10:00';
  if (k === 'icon') return 'chair';
  if (k === 'model') return 'gemini-model-name';
  return `sample ${key}`;
}
function sampleNumber(key) {
  const k = key.toLowerCase();
  if (k === 'lat') return 31.9539; if (k === 'lng') return 35.9106;
  if (k === 'average') return 4.5; if (k === 'rating') return 5;
  if (k.includes('quantity')) return 10;
  if (k.includes('guests') || k === 'attendees' || k === 'max') return 150;
  if (k === 'min') return 10;
  if (k.includes('days')) return 3;
  if (k.includes('count')) return 12;
  if (k.includes('sort')) return 1;
  return 25;
}
function sampleValue(f, i) {
  const one = () => {
    switch (f.kind) {
      case 'ref': return '1';
      case 'enum': return f.values[0];
      case 'object': return Object.fromEntries(f.fields.map((c) => [c.name, sampleValue(c, i)]));
      case 'objectArray': return Object.fromEntries(f.fields.map((c) => [c.name, sampleValue(c, i)]));
      default:
        switch (f.prim) {
          case 'string': return sampleString(f.name, i);
          case 'number': case 'money': return sampleNumber(f.name);
          case 'boolean': return f.name === 'mock' || f.name === 'isActive' ? true : false;
          case 'date': return '2026-12-20';
          case 'datetime': return '2026-12-20T10:00:00.000Z';
          case 'url': return `https://picsum.photos/seed/${f.name}${i}/800/600`;
          case 'email': return 'user@example.com';
          case 'phone': return '+962790000000';
          case 'id': return '1';
          case 'json': return {};
          default: return 'sample';
        }
    }
  };
  if (f.kind === 'objectArray') return [one()];
  if (f.isArray) return [one()];
  return one();
}
const deepMerge = (a, b) => {
  if (Array.isArray(b) || typeof b !== 'object' || b === null) return b;
  const out = { ...(a && typeof a === 'object' && !Array.isArray(a) ? a : {}) };
  for (const [k, v] of Object.entries(b)) out[k] = deepMerge(out[k], v);
  return out;
};
export function buildSamples(entity) {
  const fields = parseFields(entity.fields);
  const overrides = entity.samples ?? (entity.sample ? [entity.sample] : [{}]);
  return overrides.map((o, i) => {
    const base = { id: String(i + 1), createdAt: '2026-12-01T09:00:00.000Z', updatedAt: '2026-12-01T09:00:00.000Z' };
    for (const f of fields) if (!f.optional || ['rentalTerms', 'location'].includes(f.name)) base[f.name] = sampleValue(f, i);
    return deepMerge(base, o);
  });
}
export const fileExists = (p) => existsSync(join(ROOT, p));
