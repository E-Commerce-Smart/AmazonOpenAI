// Renders the "ready prompts" (TASKS.md / TASK.md and `npm run task`) from team/*.json + team/prompts/*.json.
// Owner: wadea. Pure functions; used by scripts/generate.mjs and scripts/team.mjs.
import { featureDir, moduleDir, entityFiles, kebab, pascal } from './team.mjs';

const ACCESS_TEXT = {
  public: 'public — anybody can open it (the route is already wired; do not add guards).',
  authenticated: 'logged-in users — the route guard is ALREADY set in the frozen routes; never write login/guard code yourself, read the current user with AuthService.profile().',
  company: 'company / provider users — the route guard is ALREADY set; never write role checks yourself.',
  provider: 'service-provider users (venues, catering, services) — the route guard is ALREADY set; never write role checks yourself.',
  admin: 'admins — the route guard is ALREADY set; never write role checks yourself.',
};

const pageUrl = (team, p) => {
  const f = team.features.find((x) => x.key === p.feature);
  const prefix = f.layout === 'seller' ? 'seller' : f.layout === 'admin' ? 'admin' : f.layout === 'provider' ? 'provider' : '';
  return '/' + [prefix, f.base, p.route].filter(Boolean).join('/');
};
const moduleUrl = (x) => `/${x.kind === 'ai' ? 'ai' : 'modules'}/${x.slug}`;

export function dataBlock(team, collections) {
  const lines = [];
  for (const c of collections) {
    const e = team.entities.find((x) => x.collection === c);
    if (!e) continue;
    const f = entityFiles(e);
    lines.push(`- \`${c}\` → \`private repo = inject(${pascal(c)}Repository);\`  from \`@data/repositories/${kebab(c)}.repository\`; type \`${e.entity}\` from \`@data/models/${kebab(e.entity)}.model\` (owner: ${team.members[e.owner].name}; shape: \`${f.schema}\`)`);
  }
  return lines.join('\n');
}

const STANDARD = (junior) => `- Standalone component, \`inject()\`, \`@if\` / \`@for\`, signals for state; no \`any\`; one class per file.
- Get data ONLY through the repositories listed above (never HttpClient, never a database URL). All data (including users) lives in Firebase Realtime Database under \`data/<collection>\`; the repositories hide that. An empty list is not stored, so read list fields with \`?? []\`.
- Every screen has a loading state, an empty state and an error state: wrap your content in \`<app-data-state [loading] [error] [empty] (retry)>\` from the shared UI kit (\`@shared/ui\`, see \`src/app/shared/README.md\`).
- Use the rest of the shared UI kit instead of rebuilding it: \`app-page-header\`, \`app-confirm-dialog\` (before every delete/cancel), \`app-status-badge\`, \`app-rating-stars\`, \`app-pagination\` + \`pageSlice()\`, \`app-data-table\`, \`app-form-field\`. Build page-specific pieces (product card, calendar…) in your own \`components/\` folder.
- Every form is a typed reactive form with validation on EVERYTHING (required, lengths, email/phone, dates not in the past, quantity ≥ 1 and ≤ available); reuse validators from \`@core/validation\` and show the messages with \`<app-form-field>\`.
- Responsive and accessible (labels on inputs, buttons are real buttons); use logical CSS properties (\`margin-inline-start\`) so RTL works; styles live in the component; use the design tokens.
- Ask before destructive actions (delete / cancel) with a confirm step.
- Use ONLY the libraries that are already installed (list and purpose in RULES §7.2: firebase, @simplewebauthn/browser, qrcode, @zxing/browser, chart.js, signature_pad, jspdf). Never \`npm install\` anything; ask Wadea with a request file.
- SIMPLE, CLEAR CODE (RULES §7.1): a beginner must understand it in one read. No advanced tricks (no complex RxJS chains, deep generics, clever one-liners, nested ternaries); small functions that do one thing; clear full-word names (\`selectedProduct\`, \`isLoading\`, \`loadOrders()\`, never \`x\`/\`tmp\`/\`res\`); early \`return\` instead of deep nesting; named constants instead of magic numbers; short comments that explain WHY; no commented-out code. When unsure, pick the simpler version.${junior ? '\n- Explain what you built in plain words at the level of the teammate, and name the files you changed.' : ''}`;

/** Does this member build at least one AI feature? (Taimaa builds three, the normal-components members build none.) */
const ownsAiFeature = (team, memberKey) => team.modules.some((m) => m.owner === memberKey && m.kind === 'ai');

/** One sentence that says what a "normal components and CRUD" member may and may not do. */
export const scopeSentence = (team, memberKey) =>
  ownsAiFeature(team, memberKey)
    ? 'normal components and CRUD, plus the AI features listed in the task list (only inside their own folders, only through AiGateway) — no auth/security work, no email work.'
    : 'normal components and CRUD only — no AI work, no auth/security work, no email work.';

const DONT = (junior, aiOk = false) => `- Do not edit files outside your zone (check with \`npm run who -- <path>\`); do not import from another feature folder.
- Do not edit generated files (\`src/app/data/**\`, \`mock-data/**\`); data shapes change through \`team/entities/<c>.json\` + \`npm run gen\` by the entity owner.
- Do not add npm packages or change routes/styles/environments (Wadea).${junior ? `
${aiOk ? '- AI ONLY inside your own AI feature folders (`src/app/features/ai/<slug>/`, listed in your task list) and ONLY through `AiGateway` from `@core/ai`. In every normal page use the `<app-ai-slot>` tag and nothing else: no prompts, no model calls, no `core/ai` imports and no AI keys in pages.' : '- NO AI: no prompts, no model calls, no `core/ai` imports, no AI keys. Use the `<app-ai-slot>` tags above and nothing else.'}
- NO security or email work: no login/guard/role/permission code, no Firebase, no SMTP, no secrets. Login and roles are Eyad's; sending emails is Alaa's (call \`EmailService.send(...)\` only if it exists and your prompt says so). Need a protected route or a role rule? Ask Eyad with a request file.` : `
- Never call a model/LLM or hold an AI key outside the AiGateway (\`@core/ai\`).`}
- Never commit or push to main or dev, never \`--no-verify\`.`;

const START = `Before you start: run \`npm run sync\` (pulls the latest dev and proves you are up to date) and create your own branch with \`npm run branch -- <feature>-<task>\`; never work on main or dev. If either fails, stop and fix that first.`;

/** The mandatory finishing checklist that every prompt ends with. */
export const AFTER_FINISH = `## After you finish — MANDATORY before you push
Do ALL of this. Do not say "done" until every line is true, and tell the user the result of each line.
1. **Write tests.** Add a \`*.spec.ts\` next to your code (Vitest): test the logic (calculations, validators, status transitions, filters) and that the component renders its loading, empty and error states. A task without tests is not finished.
2. **Try it by hand.** \`npm start\`, open the URL, walk through "How to test" above, and also try wrong input and a failing network. Look at the browser console: there must be **no errors or warnings caused by your code**.
3. **Run everything:** \`npm run verify\` (freshness, ownership check, generated-files check, conflict-marker scan, build, tests). Fix every failure at its root; never silence a test, never use \`--no-verify\`.
4. **Check for conflicts:** run \`npm run sync\` again (dev may have moved while you worked). Resolve any rebase conflict only in YOUR files; if a conflicted file is not yours, stop and ask its owner. Run \`npm run verify\` once more after the rebase.
5. **Read your own diff** (\`git diff\`): no debug \`console.log\`, no commented-out code, no secrets, no unrelated edits, only files of your zone.
6. Only then commit (\`feat(<feature>): ...\`) ON YOUR OWN BRANCH (\`<you>/<feature>-<task>\`, created with \`npm run branch -- <feature>-<task>\`), push THAT branch (never main or dev) and open the PR into dev. Never force-push, never \`--no-verify\`. Report what you built, what you tested, and anything left undone.`;

function slotsBlock(ai, team) {
  if (!ai?.length) return 'This page has no AI part. Do not add one.';
  const lines = ai.map((a) => {
    const mod = team.modules.find((m) => m.slug === a.feature);
    return `- \`<app-ai-slot feature="${a.feature}" label="${a.label}" />\` — place: ${a.where} (the feature "${mod?.name ?? a.feature}" is built by ${mod ? team.members[mod.owner].name : '?'}).`;
  });
  return `Add this to the template and import \`AiSlot\` from \`@shared/ai-slot/ai-slot\`:\n${lines.join('\n')}\nThat is ALL you do for AI. The tag only shows a button that opens /ai/<feature>; the AI owner builds that page. Keep the tag even though the target page may still be a placeholder.`;
}

const GENERIC_TESTS = [
  'Run `npm start`, open the URL and use the page with the sample data from the database.',
  'Check the three states: loading (slow network), empty (no records) and error (wrong `databaseURL` in environment.ts).',
  'Try every form with invalid input: nothing is sent and each field shows its error.',
];

/** What / minimum / test / connects for any task, merged from team/prompts/details.json and the task data. */
export function taskDetails(team, kind, key) {
  const d = (team.prompts.details?.[kind === 'page' ? 'pages' : kind === 'module' ? 'modules' : 'foundation'] ?? {})[key] ?? {};
  let what;
  if (kind === 'page') {
    const p = team.pages.find((x) => x.slug === key);
    const t = team.prompts.pages[key] ?? {};
    const owner = team.members[team.features.find((f) => f.key === p.feature).owner].name;
    what = `${t.goal ?? p.description} This is page #${p.no} "${p.name}" of the brief (${p.description}). It lives at ${pageUrl(team, p)}, is for ${p.access === 'public' ? 'everybody' : p.access === 'authenticated' ? 'logged-in users' : p.access === 'company' ? 'company/provider users' : 'admins'}, works with the data ${p.entities.join(', ')}, and is built by ${owner}.`;
  } else if (kind === 'module') {
    const x = team.modules.find((m) => m.slug === key);
    const t = team.prompts.modules[key] ?? {};
    what = `${t.output ?? x.description} This is ${x.kind === 'ai' ? 'AI feature' : 'module'} #${x.no} "${x.name}" (${x.description}). It lives at ${moduleUrl(x)}, works with the data ${x.entities.join(', ')}, and is built by ${team.members[x.owner].name}.`;
  } else {
    const f = Object.values(team.prompts.foundation).flat().find((t) => t.id === key);
    what = f ? f.summary : '';
  }
  return { what, minimum: d.minimum ?? '', test: [...(d.test ?? []), ...(kind === 'foundation' ? [] : GENERIC_TESTS)], connects: d.connects ?? [] };
}

const detailBlocks = (dt) => `## What this task is
${dt.what}

## Minimum result (what counts as "done enough")
${dt.minimum}

## How to test it
${dt.test.map((t) => `- ${t}`).join('\n')}

## Connects with
${dt.connects.length ? dt.connects.map((c) => `- ${c}`).join('\n') : '- (no direct dependency)'}`;

export function pagePrompt(team, p) {
  const f = team.features.find((x) => x.key === p.feature);
  const owner = team.members[f.owner];
  const junior = owner.scope === 'components-and-crud';
  const t = team.prompts.pages[p.slug] ?? {};
  return `# READY PROMPT — Page #${p.no}: ${p.name}

> Copy everything below into your AI assistant. Owner: **${owner.name}**. Read RULES.md first.

**Task:** build the page "${p.name}".
**File:** \`${featureDir(f)}/pages/${p.slug}/${p.slug}.page.ts\` (plus components in \`${featureDir(f)}/components/\` and services in \`${featureDir(f)}/services/\`).
**URL:** \`${pageUrl(team, p)}\` — already routed in \`${featureDir(f)}/${f.key}.routes.ts\`.
**Access:** ${ACCESS_TEXT[p.access]}
**Summary from the brief:** ${p.description}

${START}

${detailBlocks(taskDetails(team, 'page', p.slug))}

## Goal
${t.goal ?? p.description}

## What to build
${(t.build ?? [p.description]).map((b, i) => `${i + 1}. ${b}`).join('\n')}

## Data you use
${dataBlock(team, p.entities)}

## Rules specific to this page
${(t.rules ?? ['Follow the standard requirements below.']).map((r) => `- ${r}`).join('\n')}

## AI part
${slotsBlock(t.ai, team)}

## Standard requirements (every page)
${STANDARD(junior)}

## Do NOT
${DONT(junior, ownsAiFeature(team, f.owner))}

## Done when
- The page works at its URL with real data (or the the database sample), all three states and all validations behave.
- The "Minimum result" above is met and every line of "How to test it" passes.

${AFTER_FINISH}
`;
}

export function modulePrompt(team, x) {
  const owner = team.members[x.owner];
  const junior = owner.scope === 'components-and-crud';
  const t = team.prompts.modules[x.slug] ?? {};
  const isAi = x.kind === 'ai';
  const dir = moduleDir(x);
  return `# READY PROMPT — ${isAi ? 'AI feature' : 'Module'} #${x.no}: ${x.name}

> Copy everything below into your AI assistant. Owner: **${owner.name}**. Read RULES.md first.

**Task:** build "${x.name}".
**Folder:** \`${dir}/\` (page: \`${x.slug}.page.ts\`, routes: \`${x.slug}.routes.ts\`; add components/services inside this folder).
**URL:** \`${moduleUrl(x)}\` — already routed (frozen app.routes.ts).
**Access:** ${ACCESS_TEXT[x.access]}
**Summary from the brief:** ${x.description}

${START}

${detailBlocks(taskDetails(team, 'module', x.slug))}

## Inputs
${(t.inputs ?? ['See the summary.']).map((i) => `- ${i}`).join('\n')}

## Output
${t.output ?? x.description}

## What to build
${(t.build ?? [x.description]).map((b, i) => `${i + 1}. ${b}`).join('\n')}

## Actions the user can take
${(t.actions ?? ['—']).map((a) => `- ${a}`).join('\n')}

## Data you use
${dataBlock(team, x.entities)}

## Rules specific to this ${isAi ? 'feature' : 'module'}
${(t.rules ?? ['Follow the standard requirements below.']).map((r) => `- ${r}`).join('\n')}
${isAi ? `
## How AI works here (read this)
- Use ONLY \`AiGateway\` from \`@core/ai\` (built by Wadea). Read \`src/app/core/ai/HOW-TO-BUILD-AN-AI-FEATURE.md\` first. Code against \`MockAiProvider\`; the real provider is swapped in one line later, so your page must not care.
- Your prompt text and the expected JSON shape live in YOUR folder (\`${dir}/${x.slug}.prompt.ts\`) and are passed to the gateway. Ask for structured JSON and validate it.
- Any product/service/venue the AI mentions must be a REAL id from the catalog (use the gateway's catalog search). Money, dates, quantities and availability are computed in code, never by the model.
- The user always confirms before anything is saved, bought or published. Show an "AI suggestion — check before you rely on it" note.
- Never put keys in the code. Never write the \`aiRuns\` collection (only the gateway does).
- Pages of other people link here with \`<app-ai-slot feature="${x.slug}">\`: keep the URL and the query parameters (\`?event=<id>\`, \`?product=<id>\`) working.
- Need a change in the foundation (core/ai)? Send Wadea a request file; never edit it.
` : ''}
## Standard requirements
${STANDARD(junior)}

## Do NOT
${DONT(junior, ownsAiFeature(team, x.owner))}

## Done when
- The ${isAi ? 'feature works end to end with MockAiProvider' : 'module works at its URL'}, with loading / empty / error states and validated forms.
- The "Minimum result" above is met and every line of "How to test it" passes.

${AFTER_FINISH}
`;
}

export function foundationPrompt(team, key, f) {
  const dt = taskDetails(team, 'foundation', f.id);
  return `# READY PROMPT — Foundation task: ${f.title}

> Owner: **${team.members[key].name}**. Read RULES.md first.

**Why:** ${f.summary}

${START}

${detailBlocks(dt)}

## Steps
${f.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}

## Done when
${f.doneWhen.map((d) => `- ${d}`).join('\n')}

${AFTER_FINISH}
`;
}

/** Everything that should exist as TASKS.md / TASK.md files: [path, content] */
export function allTaskFiles(team) {
  const out = [];
  for (const f of team.features) {
    const owner = team.members[f.owner];
    const ps = team.pages.filter((p) => p.feature === f.key);
    let s = `# TASKS — ${f.title}\n\n**Owner: ${owner.name}** (\`${f.owner}\`) · pages ${ps.map((p) => '#' + p.no).join(', ')}\n\n> GENERATED from team/pages.json + team/prompts/*.json (npm run gen). Do not edit. Print one prompt with \`npm run task -- <page number>\`.\n\n${START}\n\n`;
    s += ps.map((p) => pagePrompt(team, p)).join('\n---\n\n');
    out.push([`${featureDir(f)}/TASKS.md`, s]);
  }
  for (const x of team.modules) out.push([`${moduleDir(x)}/TASK.md`, modulePrompt(team, x) + '\n> GENERATED from team/modules.json + team/prompts. Do not edit.\n']);
  return out;
}

/** Push every markdown heading of a prompt down by `by` levels so many prompts can live in one file. */
const demote = (md, by) => md.split('\n').map((l) => (/^#{1,6} /.test(l) ? '#'.repeat(by) + l : l)).join('\n');
const anchor = (title) => title.toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().replace(/ /g, '-');

/** Tasks of one member as an ordered list: { id, kind, title, url, prompt, minimum } */
export function tasksOf(team, key) {
  const list = [];
  for (const f of team.prompts.foundation[key] ?? []) list.push({ id: f.id, kind: 'foundation', title: f.title, url: '—', prompt: foundationPrompt(team, key, f), minimum: taskDetails(team, 'foundation', f.id).minimum, run: f.id });
  for (const p of team.pages) {
    if (team.features.find((f) => f.key === p.feature).owner !== key) continue;
    list.push({ id: `page-${p.no}`, kind: 'page', title: `Page #${p.no} ${p.name}`, url: pageUrl(team, p), prompt: pagePrompt(team, p), minimum: taskDetails(team, 'page', p.slug).minimum, run: String(p.no) });
  }
  for (const x of team.modules) {
    if (x.owner !== key) continue;
    list.push({ id: `module-${x.no}`, kind: 'module', title: `${x.kind === 'ai' ? 'AI feature' : 'Module'} #${x.no} ${x.name}`, url: moduleUrl(x), prompt: modulePrompt(team, x), minimum: taskDetails(team, 'module', x.slug).minimum, run: x.slug });
  }
  return list;
}

/** docs/tasks/<member>.md: every full ready prompt of one member, in one file. */
export function memberTasksMd(team, key) {
  const m = team.members[key];
  const list = tasksOf(team, key);
  let s = `# Task prompts — ${m.name}\n\n> GENERATED by \`npm run gen\` from team/prompts/*.json. Do not edit. Each section below is a COMPLETE ready prompt: copy one section into your AI assistant (or print it with \`npm run task -- <id>\`).\n> Role: ${m.title}\n${m.scope === 'components-and-crud' ? `> Scope: ${scopeSentence(team, key)}\n` : ''}\n## Contents\n\n`;
  for (const t of list) s += `- [${t.title}](#${anchor(t.title)}) — \`npm run task -- ${t.run}\`\n`;
  s += '\n---\n\n';
  for (const t of list) s += `## ${t.title}\n\n${demote(t.prompt, 2).replace(/^### READY PROMPT[^\n]*\n/m, '')}\n---\n\n`;
  return s;
}

/** Short index lines for RULES.md §5: one line per task with its URL and the command to print the full prompt. */
export function memberTaskIndexMd(team, key) {
  return tasksOf(team, key).map((t) => `- ${t.title} — \`${t.url}\` — \`npm run task -- ${t.run}\``).join('\n');
}

/** Problems that must fail `npm run gen`: missing prompts or details, unknown AI slot features, etc. */
export function validatePrompts(team) {
  const problems = [];
  const aiSlugs = new Set(team.modules.filter((m) => m.kind === 'ai').map((m) => m.slug));
  const det = team.prompts.details ?? {};
  const needDetail = (group, key, label) => {
    const d = (det[group] ?? {})[key];
    if (!d) problems.push(`${label}: no entry in team/prompts/details.json (${group})`);
    else {
      if (!d.minimum) problems.push(`${label}: details has no "minimum"`);
      if (!d.test?.length) problems.push(`${label}: details has no "test" steps`);
      if (!d.connects?.length) problems.push(`${label}: details has no "connects"`);
    }
  };
  for (const p of team.pages) {
    const t = team.prompts.pages[p.slug];
    if (!t) { problems.push(`page #${p.no} ${p.slug}: no prompt (add it to team/prompts/<owner>.json)`); continue; }
    if (!t.build?.length) problems.push(`page #${p.no} ${p.slug}: prompt has no "build" steps`);
    for (const a of t.ai ?? []) if (!aiSlugs.has(a.feature)) problems.push(`page ${p.slug}: ai slot feature "${a.feature}" is not an AI module`);
    needDetail('pages', p.slug, `page #${p.no} ${p.slug}`);
  }
  for (const x of team.modules) {
    const t = team.prompts.modules[x.slug];
    if (!t) problems.push(`module #${x.no} ${x.slug}: no prompt`);
    else if (!t.build?.length) problems.push(`module #${x.no} ${x.slug}: prompt has no "build" steps`);
    needDetail('modules', x.slug, `module #${x.no} ${x.slug}`);
  }
  for (const f of Object.values(team.prompts.foundation).flat()) needDetail('foundation', f.id, `foundation ${f.id}`);
  for (const slug of Object.keys(team.prompts.pages)) if (!team.pages.some((p) => p.slug === slug)) problems.push(`prompt for unknown page "${slug}"`);
  for (const slug of Object.keys(team.prompts.modules)) if (!team.modules.some((m) => m.slug === slug)) problems.push(`prompt for unknown module "${slug}"`);
  return problems;
}
