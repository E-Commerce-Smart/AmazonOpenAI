#!/usr/bin/env node
// Team CLI — owner: wadea
//   node scripts/team.mjs whoami <member>          remember who you are on this clone (git config team.member)
//   node scripts/team.mjs who <path...>            who owns these paths?
//   node scripts/team.mjs zone [member]            show a member's zone
//   node scripts/team.mjs check [--staged|--base <ref>] [--member <key>] [--actor <github-login>]
//   node scripts/team.mjs hooks                    point git at .githooks (runs on npm install)
//   node scripts/team.mjs branch <feature>-<task>  create  <you>/<feature>-<task>  from the latest origin/dev
//   node scripts/team.mjs guard-branch             (used by the git hooks) refuse main/dev and wrongly named branches
//   node scripts/team.mjs begin                    FIRST COMMAND OF EVERY SESSION: who am I, am I onboarded, what to do next
//   node scripts/team.mjs sync                     PULL FIRST: fetch + rebase on origin/dev and prove you are up to date
//   node scripts/team.mjs heal-refs               remove old remote branch references that make `git fetch` fail (sync does it for you)
//   node scripts/team.mjs fresh                    (used by the pre-commit hook) fail if you are behind origin/dev
//   node scripts/team.mjs onboard <member> [--name N --github G --level beginner|some|comfortable --lang en|ar]
//   node scripts/team.mjs verify                   the finish checklist: fresh, ownership, generated files, conflict markers, build, tests
//   node scripts/team.mjs task <page-number|module-slug>   print the ready prompt of a task
//   node scripts/team.mjs tasks [member]           list the tasks of a member
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { join, dirname, posix } from 'node:path';
import { ROOT, loadTeam, featureDir, moduleDir } from './lib/team.mjs';
import { healRemoteRefs, reportHeal } from './lib/remote-refs.mjs';
import { pagePrompt, modulePrompt, foundationPrompt, scopeSentence } from './lib/tasks.mjs';

const team = loadTeam();
const [cmd, ...args] = process.argv.slice(2);
// The integration branch: everybody branches from it and opens pull requests into it. `main` only receives reviewed releases.
const BASE_BRANCH = 'dev';
const PROTECTED_BRANCHES = ['main', 'master', BASE_BRANCH];
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const tryGit = (...a) => { try { return git(...a); } catch { return ''; } };
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const fmtMember = (k) => (team.members[k] ? `${team.members[k].name} (${k}) — ${team.members[k].title}` : k);

function resolveMember() {
  const explicit = flag('--member') || process.env.TEAM_MEMBER || tryGit('config', '--get', 'team.member');
  if (explicit) return explicit.toLowerCase();
  const actor = (flag('--actor') || process.env.GITHUB_ACTOR || '').toLowerCase();
  if (actor) {
    const hit = Object.entries(team.members).find(([, m]) => m.github.toLowerCase() === actor);
    if (hit) return hit[0];
  }
  return null;
}

function changedFiles() {
  let out;
  if (args.includes('--staged')) out = tryGit('diff', '--cached', '--name-status', '-M');
  else out = tryGit('diff', '--name-status', '-M', `${flag('--base') || `origin/${BASE_BRANCH}`}...HEAD`);
  return out.split('\n').filter(Boolean).map((l) => {
    const [status, ...p] = l.split('\t');
    return { status: status[0], paths: p };
  });
}

// --- cross-feature import guard: a feature/module may not import another feature/module folder ---
function unitOf(path) {
  for (const f of team.features) if (path.startsWith(featureDir(f) + '/')) return featureDir(f);
  for (const m of team.modules) if (path.startsWith(moduleDir(m) + '/')) return moduleDir(m);
  return null;
}
function importViolations(path) {
  const unit = unitOf(path);
  if (!unit || !path.endsWith('.ts') || !existsSync(join(ROOT, path))) return [];
  const src = readFileSync(join(ROOT, path), 'utf8');
  const bad = [];
  for (const m of src.matchAll(/from\s+['"](\.{1,2}\/[^'"]+)['"]|import\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)) {
    const target = posix.normalize(posix.join(dirname(path), m[1] || m[2]));
    const other = unitOf(target + '/');
    if (other && other !== unit) bad.push(`${path} imports ${m[1] || m[2]} (a different feature/module folder: ${other})`);
  }
  return bad;
}

if (cmd === 'whoami') {
  const key = (args[0] || '').toLowerCase();
  if (!team.members[key]) { console.error(`Unknown member "${key}". Valid: ${Object.keys(team.members).join(', ')}`); process.exit(1); }
  git('config', '--local', 'team.member', key);
  console.log(`OK — this clone now identifies you as ${fmtMember(key)}.`);
} else if (cmd === 'who') {
  for (const p of args) {
    const r = team.ownerOf(p);
    console.log(`${p}\n   owner: ${fmtMember(r.owner)}\n   rule : ${r.rule}  (${r.label})${team.isOpen(p) ? '\n   note : OPEN path — new uniquely named files may be added by anyone' : ''}`);
  }
} else if (cmd === 'zone') {
  const key = (args[0] || resolveMember() || '').toLowerCase();
  if (!team.members[key]) { console.error('Give a member key.'); process.exit(1); }
  console.log(`Zone of ${fmtMember(key)}`);
  const mine = team.rules.filter((r) => r.owner === key && r.priority === 0).map((r) => `  ${r.glob}   [${r.label}]`);
  console.log([...new Set(mine)].join('\n'));
} else if (cmd === 'check') {
  const member = resolveMember();
  if (!member || !team.members[member]) {
    console.error('✖ Cannot tell which team member you are.\n  Run once on this clone:  npm run whoami -- <wadea|alaa|eyad|taimaa|sara-aldoulat|sara-alrjoub|raghad>');
    process.exit(2);
  }
  const violations = [];
  for (const { status, paths } of changedFiles()) {
    for (const p of paths) {
      const r = team.ownerOf(p);
      if (r.owner === member) continue;
      if (team.isOpen(p) && status === 'A') continue;
      violations.push({ p, status, ...r });
    }
  }
  const importIssues = [];
  for (const { status, paths } of changedFiles()) if (status !== 'D') for (const p of paths) importIssues.push(...importViolations(p));
  if (!violations.length && !importIssues.length) { console.log(`✔ Ownership check passed for ${fmtMember(member)}.`); process.exit(0); }
  console.error(`\n⛔ ZONE VIOLATION — you are ${fmtMember(member)}\n`);
  for (const v of violations) console.error(`  ${v.status}  ${v.p}\n       belongs to ${fmtMember(v.owner)}  [${v.label}]`);
  for (const i of importIssues) console.error(`  ✖ ${i}`);
  console.error('\nWhat to do:\n  1. Revert those files (git restore --staged --worktree <file>).\n  2. Ask the owner to make the change, or add a request file: team/requests/<date>__<you>__to__<owner>__<slug>.md\n  3. Read RULES.md §3. Do NOT bypass this check (no --no-verify).\n');
  process.exit(1);
} else if (cmd === 'begin') {
  // The FIRST command of every session, for humans and AI agents. It only reads, it never changes anything.
  // Every line that starts with ▶ is an instruction: do it, in order, before anything else.
  console.log('=== SESSION START — do every line marked ▶, in order, before anything else ===\n');
  const member = resolveMember();
  if (!member || !team.members[member]) {
    console.log('▶ 1. I do not know who you are. ASK the user: "Which team member are you?"');
    console.log(`     Valid keys: ${Object.keys(team.members).join(', ')}`);
    console.log('     Then run  npm run whoami -- <key>  and run  npm run begin  again.');
    process.exit(0);
  }
  console.log(`✔ 1. You are working for ${fmtMember(member)}`);
  const profile = team.profiles[member];
  if (!profile) {
    console.log('▶ 2. No onboarding profile yet. ASK the user these 4 things in ONE short message:');
    console.log('       a) the name to call them   b) their GitHub username   c) experience: beginner | some | comfortable   d) explanation language: en | ar');
    console.log(`     Then RUN:  npm run onboard -- ${member} --name "<name>" --github <github-username> --level <beginner|some|comfortable> --lang <en|ar>`);
    console.log(`     Then tell them to commit that one file (team/profiles/${member}.json) on their own branch.`);
  } else {
    console.log(`✔ 2. Onboarded: ${profile.displayName} (GitHub ${profile.github}, level ${profile.level}, language ${profile.lang}). Greet them by name and explain at that level and in that language.`);
  }
  if (!existsSync(join(ROOT, 'node_modules'))) console.log('▶ 3. Dependencies are missing. RUN:  npm install');
  else console.log('✔ 3. Dependencies are installed.');
  const current = tryGit('branch', '--show-current');
  if (!current) console.log('• 4. Not on a branch (or not a git repository).');
  else if (PROTECTED_BRANCHES.includes(current)) console.log(`▶ 4. You are on "${current}". Never work there. Before editing anything RUN:  npm run branch -- <feature>-<task>`);
  else console.log(`✔ 4. You are on your branch "${current}".`);
  console.log('▶ 5. PULL FIRST. RUN:  npm run sync   (it fails safely if something is wrong; then stop and explain, see RULES.md template T2)');
  console.log(`▶ 6. Read RULES.md (the 12 rules at the top), then confirm in ONE line which member you work for and which zone you will stay inside (npm run zone).`);
  console.log('   Your tasks: npm run tasks      The ready prompt of one task: npm run task -- <page number | module slug>');
} else if (cmd === 'branch') {
  // npm run branch -- products-compare-table   →   creates  taimaa/products-compare-table  from the latest origin/dev
  const member = resolveMember();
  if (!member || !team.members[member]) { console.error('✖ Run  npm run whoami -- <your key>  first.'); process.exit(2); }
  const topic = (args[0] || '').toLowerCase();
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(topic)) { console.error('✖ Give a short name with lowercase letters, numbers and dashes, like:  npm run branch -- products-compare-table'); process.exit(1); }
  if (!tryGit('remote', 'get-url', 'origin')) { console.error('✖ No remote "origin". Clone the GitHub repository first.'); process.exit(1); }
  const branchName = `${member}/${topic}`;
  if (tryGit('rev-parse', '--verify', '--quiet', `refs/heads/${branchName}`)) { console.error(`✖ Branch ${branchName} already exists. Pick another name or run: git switch ${branchName}`); process.exit(1); }
  reportHeal(healRemoteRefs({ tryGit, root: ROOT }));
  try {
    execFileSync('git', ['fetch', 'origin', BASE_BRANCH], { cwd: ROOT, stdio: 'inherit' });
    execFileSync('git', ['switch', '-c', branchName, '--no-track', `origin/${BASE_BRANCH}`], { cwd: ROOT, stdio: 'inherit' });
  } catch { console.error('✖ Could not create the branch (uncommitted changes in the way, or no network). Commit or stash your work, then try again.'); process.exit(1); }
  console.log(`✔ You are now on ${branchName}, created from the latest ${BASE_BRANCH}. Work here, then push THIS branch and open a pull request.`);
} else if (cmd === 'guard-branch') {
  // used by .githooks/pre-commit and pre-push: never work directly on main/dev, and use your own branch name
  const current = tryGit('branch', '--show-current');
  if (!current) process.exit(0); // detached HEAD (for example in the middle of a rebase): nothing to check
  if (PROTECTED_BRANCHES.includes(current)) {
    console.error(`\n⛔ You are on "${current}". Rule 6: never commit or push to main or dev.\n   Create your own branch first:  npm run branch -- <feature>-<task>   (then commit again; your changes come with you)\n`);
    process.exit(1);
  }
  const member = resolveMember();
  if (member && team.members[member] && !current.startsWith(`${member}/`)) {
    console.error(`\n⛔ Branch "${current}" does not start with "${member}/". Rule 6: name it <member>/<feature>-<task>.\n   Example: ${member}/products-compare-table   (rename with: git branch -m ${member}/<feature>-<task>)\n`);
    process.exit(1);
  }
  console.log(`✔ Branch ${current} is fine.`);
} else if (cmd === 'sync') {
  if (!existsSync(join(ROOT, '.git'))) { console.error('✖ Not a git repository yet (Wadea must run git init + push first).'); process.exit(1); }
  if (!tryGit('remote', 'get-url', 'origin')) { console.error('✖ No remote "origin". Clone the GitHub repository (git clone <url>) and work there.'); process.exit(1); }
  reportHeal(healRemoteRefs({ tryGit, root: ROOT }));
  try {
    execFileSync('git', ['fetch', '--prune', 'origin'], { cwd: ROOT, stdio: 'inherit' });
    execFileSync('git', ['pull', '--rebase', '--autostash', 'origin', BASE_BRANCH], { cwd: ROOT, stdio: 'inherit' });
  } catch {
    console.error('\n✖ Sync failed (conflict or network). Do NOT start working. Run `git status`, read the files listed as conflicted, or ask Wadea. Never use --force.');
    process.exit(1);
  }
  const behind = Number(tryGit('rev-list', '--count', `HEAD..origin/${BASE_BRANCH}`) || '0');
  if (behind > 0) { console.error(`✖ Still ${behind} commit(s) behind origin/${BASE_BRANCH}. Run npm run sync again.`); process.exit(1); }
  console.log(`✔ Up to date with origin/${BASE_BRANCH}. You may start working.`);
} else if (cmd === 'heal-refs') {
  if (!tryGit('remote', 'get-url', 'origin')) { console.error('✖ No remote "origin".'); process.exit(1); }
  const result = healRemoteRefs({ tryGit, root: ROOT });
  reportHeal(result);
  console.log(result.skipped ? '(cannot reach origin: nothing changed)' : `✔ Remote branch references are clean (${result.removed.length} removed).`);
} else if (cmd === 'fresh') {
  // used by .githooks/pre-commit: warn-only when offline / no remote, hard fail when really behind
  if (!tryGit('remote', 'get-url', 'origin')) { console.log('(freshness check skipped: no remote)'); process.exit(0); }
  try { execFileSync('git', ['fetch', '--quiet', 'origin', BASE_BRANCH], { cwd: ROOT, stdio: 'ignore', timeout: 15000 }); }
  catch { console.log('(freshness check skipped: cannot reach origin)'); process.exit(0); }
  const behind = Number(tryGit('rev-list', '--count', `HEAD..origin/${BASE_BRANCH}`) || '0');
  if (behind > 0) { console.error(`\n⛔ You are ${behind} commit(s) behind origin/${BASE_BRANCH}. Rule 1.1: pull first.\n   Run:  npm run sync   then commit again.\n`); process.exit(1); }
  console.log(`✔ Up to date with origin/${BASE_BRANCH}.`);
} else if (cmd === 'onboard') {
  const key = (args[0] || resolveMember() || '').toLowerCase();
  if (!team.members[key]) { console.error(`Give a member key: ${Object.keys(team.members).join(', ')}`); process.exit(1); }
  const file = join(ROOT, `team/profiles/${key}.json`);
  const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  const answers = { displayName: flag('--name'), github: flag('--github'), level: flag('--level'), lang: flag('--lang') };
  const ask = [
    ['displayName', 'Your name as you want it written', old.displayName || team.members[key].name],
    ['github', 'Your GitHub username (used for code review requests)', old.github && !old.github.startsWith('TODO') ? old.github : ''],
    ['level', 'Your experience: beginner | some | comfortable', old.level || 'beginner'],
    ['lang', 'Explain things to you in: en | ar', old.lang || 'en'],
  ];
  const missing = ask.filter(([k]) => !answers[k]);
  if (missing.length && process.stdin.isTTY) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    for (const [k, q, d] of missing) answers[k] = (await rl.question(`${q}${d ? ` [${d}]` : ''}: `)).trim() || d;
    rl.close();
  } else if (missing.length) {
    console.error(`Missing: ${missing.map(([k]) => '--' + (k === 'displayName' ? 'name' : k)).join(' ')}\nExample: npm run onboard -- ${key} --name "${team.members[key].name}" --github <username> --level beginner --lang en`);
    process.exit(1);
  }
  if (!['beginner', 'some', 'comfortable'].includes(answers.level)) { console.error('level must be beginner | some | comfortable'); process.exit(1); }
  if (!['en', 'ar'].includes(answers.lang)) { console.error('lang must be en | ar'); process.exit(1); }
  if (!/^[A-Za-z0-9-]{1,39}$/.test(answers.github)) { console.error('github must be a GitHub username (letters, digits, dashes)'); process.exit(1); }
  const profile = { key, displayName: answers.displayName, github: answers.github, level: answers.level, lang: answers.lang, onboardedAt: new Date().toISOString().slice(0, 10) };
  writeFileSync(file, JSON.stringify(profile, null, 2) + '\n');
  try { git('config', '--local', 'team.member', key); } catch { /* not a git repo yet */ }
  console.log(`✔ Saved team/profiles/${key}.json — commit this one file. (It is public in the repo: no private data.)\n  Hello ${profile.displayName}! Next: npm run sync, then npm run tasks.`);
} else if (cmd === 'task') {
  const q = (args[0] || '').toLowerCase();
  const page = team.pages.find((p) => String(p.no) === q || p.slug === q);
  const mod = team.modules.find((x) => x.slug === q || (`m${x.no}` === q));
  const found = team.prompts.foundation && Object.entries(team.prompts.foundation).flatMap(([k, l]) => l.map((t) => ({ k, t }))).find(({ t }) => t.id === q);
  if (page) console.log(pagePrompt(team, page));
  else if (mod) console.log(modulePrompt(team, mod));
  else if (found) console.log(foundationPrompt(team, found.k, found.t));
  else { console.error(`No task "${q}". Use a page number (e.g. 7), a module slug (e.g. rental-advisor, or m7 for module number 7), or a foundation id (e.g. ai-foundation). Try: npm run tasks`); process.exit(1); }
} else if (cmd === 'tasks') {
  const key = (args[0] || resolveMember() || '').toLowerCase();
  if (!team.members[key]) { console.error('Give a member key or run npm run whoami first.'); process.exit(1); }
  console.log(`Tasks of ${fmtMember(key)}${team.members[key].scope === 'components-and-crud' ? `  [${scopeSentence(team, key)}]` : ''}\n`);
  for (const t of team.prompts.foundation[key] ?? []) console.log(`  foundation  ${t.id.padEnd(22)} ${t.title}`);
  for (const p of team.pages) if (team.features.find((f) => f.key === p.feature).owner === key) console.log(`  page ${String(p.no).padStart(2)}    ${p.slug.padEnd(24)} ${p.name}`);
  for (const x of team.modules) if (x.owner === key) console.log(`  module m${String(x.no).padEnd(3)} ${x.slug.padEnd(24)} ${x.name}${x.kind === 'ai' ? '  (AI)' : ''}`);
  console.log('\nPrint one:  npm run task -- <page number | module slug | foundation id>');
} else if (cmd === 'verify') {
  // The checklist an agent/human runs before every push. Stops at the first failure.
  const run = (label, command, argv) => {
    console.log(`\n▶ ${label}`);
    const r = spawnSync(command, argv, { cwd: ROOT, stdio: 'inherit', shell: true });
    if (r.status !== 0) { console.error(`\n✖ FAILED: ${label}. Fix the cause (do not silence it), then run npm run verify again.`); process.exit(1); }
  };
  if (existsSync(join(ROOT, '.git'))) {
    run(`1/6 up to date with origin/${BASE_BRANCH} (pull first)`, 'node', ['scripts/team.mjs', 'fresh']);
    run('2/6 ownership check (only your zone, no cross-feature imports)', 'node', ['scripts/team.mjs', 'check', '--staged']);
  } else console.log('(steps 1-2 skipped: not a git repository yet)');
  run('3/6 generated files are up to date', 'node', ['scripts/generate.mjs', '--check']);
  console.log('\n▶ 4/6 no merge-conflict markers left in the code');
  const bad = [];
  const walk = (dir) => {
    for (const name of readdirSync(join(ROOT, dir))) {
      if (['node_modules', 'dist', '.git', '.angular'].includes(name)) continue;
      const rel = `${dir}/${name}`;
      const st = statSync(join(ROOT, rel));
      if (st.isDirectory()) walk(rel);
      else if (/\.(ts|html|scss|json|md|mjs|js)$/.test(name) && st.size < 2_000_000) {
        const txt = readFileSync(join(ROOT, rel), 'utf8');
        if (/^<<<<<<< /m.test(txt) && /^>>>>>>> /m.test(txt)) bad.push(rel);
      }
    }
  };
  for (const d of ['src', 'team', 'scripts', 'docs']) if (existsSync(join(ROOT, d))) walk(d);
  if (bad.length) { console.error(`✖ conflict markers found in:\n  ${bad.join('\n  ')}\nResolve the conflict (only in YOUR files), then run verify again.`); process.exit(1); }
  console.log('  none found');
  run('5/6 build (no compile errors)', 'npm', ['run', 'build']);
  run('6/6 tests (your new tests included)', 'npm', ['test', '--', '--no-watch']);
  console.log('\n✔ verify passed. Now: look at the browser console for errors, read `git diff`, then commit and open the PR.');
} else if (cmd === 'hooks') {
  if (existsSync(join(ROOT, '.git'))) { git('config', 'core.hooksPath', '.githooks'); git('config', 'fetch.prune', 'true'); console.log('git hooks enabled (.githooks).'); }
  else console.log('Not a git repo yet — hooks will be enabled on the next `npm install` after `git init`.');
} else {
  console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 8).join('\n'));
}
