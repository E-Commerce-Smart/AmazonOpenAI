#!/usr/bin/env node
// Scaffold — owner: wadea.  npm run scaffold [-- --routes]
// Creates (never overwrites) every page, feature routes file and module page from team/*.json.
// `--routes` also regenerates the FROZEN src/app/app.routes.ts (only Wadea, only when features/modules change).
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { ROOT, loadTeam, featureDir, moduleDir, pascal, upperSnake } from './lib/team.mjs';

const { members, features, pages, modules, prompts } = loadTeam();
const WITH_ROUTES = process.argv.includes('--routes');
let created = 0;
const create = (p, c) => {
  const abs = join(ROOT, p);
  if (existsSync(abs)) return;
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, c);
  created++;
};
const q = (s) => `'${String(s).replace(/'/g, "\\'")}'`;
const prefixOf = (layout) => (layout === 'seller' ? 'seller' : layout === 'admin' ? 'admin' : layout === 'provider' ? 'provider' : '');
const guardFor = (access) => (access === 'authenticated' ? ', canActivate: [authGuard]' : access === 'company' ? ", canActivate: [roleGuard('company', 'provider')]" : access === 'admin' ? ", canActivate: [roleGuard('admin')]" : access === 'provider' ? ", canActivate: [roleGuard('provider')]" : '');
const lazy = (rel, cls) => `() => import('${rel}').then((m) => m.${cls})`;

// A page is one tiny component. The owner replaces the template with the real page.
// Pages whose ready prompt lists AI slots get the <app-ai-slot> tags already in place (juniors keep them as they are).
const pageFile = ({ cls, selector, label, owner, url, entities, description, name, slots = [], taskCmd }) => `// ${label}   |   Owner: ${members[owner].name}   |   URL: ${url}
// ${description}
// Data used: ${entities.join(', ')}
// YOUR PROMPT: run  ${taskCmd}  (or open the TASKS.md / TASK.md next to this folder). Pull first: npm run sync.
// TODO: replace the placeholder below with the real page.
import { Component } from '@angular/core';
${slots.length ? "import { AiSlot } from '@shared/ai-slot/ai-slot';\n" : ''}
@Component({
  selector: '${selector}',
${slots.length ? '  imports: [AiSlot],\n' : ''}  template: \`
    <section style="max-width: 50rem; margin: 2rem auto">
      <h1>${name.replace(/`/g, '')}</h1>
      <p>${description.replace(/`/g, '')}</p>
      <p><i>Placeholder page — owner: ${members[owner].name}.</i></p>
${slots.map((a) => `      <!-- AI SLOT: ${a.where} Keep this tag; the AI owner builds /ai/${a.feature}. -->
      <app-ai-slot feature="${a.feature}" label="${a.label.replace(/"/g, '')}" />`).join('\n')}
    </section>
  \`,
})
export class ${cls} {}
`;

// ── pages + one routes file per feature ──
for (const f of features) {
  const dashboard = f.layout !== 'public';
  // A page with `reuse` is another feature's page shown inside this layout: no file is created, app.routes.ts mounts it.
  const list = pages.filter((p) => p.feature === f.key && !p.reuse).sort((a, b) => (a.route.includes(':') - b.route.includes(':')) || b.route.length - a.route.length);
  const lines = list.map((p) => {
    const cls = `${pascal(p.slug)}Page`;
    create(`${featureDir(f)}/pages/${p.slug}/${p.slug}.page.ts`, pageFile({
      cls, selector: `app-${p.slug}-page`, label: `Page #${p.no}`, owner: f.owner, name: p.name, description: p.description, entities: p.entities,
      url: '/' + [prefixOf(f.layout), f.base, p.route].filter(Boolean).join('/'),
      slots: prompts.pages[p.slug]?.ai ?? [], taskCmd: `npm run task -- ${p.no}`,
    }));
    return `  { path: '${p.route}', ${p.route === '' ? "pathMatch: 'full', " : ''}title: ${q(p.name)}${dashboard ? '' : guardFor(p.access)}, loadComponent: ${lazy(`./pages/${p.slug}/${p.slug}.page`, cls)} },`;
  });
  const guards = [!dashboard && list.some((p) => p.access === 'authenticated') && 'authGuard', !dashboard && list.some((p) => p.access === 'company' || p.access === 'admin') && 'roleGuard'].filter(Boolean);
  create(`${featureDir(f)}/${f.key}.routes.ts`, `// Owner: ${members[f.owner].name} — the URLs of the "${f.title}" feature.
// You may add routes here for new pages of YOUR feature. Never edit app.routes.ts.
import { Routes } from '@angular/router';
${guards.length ? `import { ${guards.join(', ')} } from '@core/auth/guards';\n` : ''}
export const ${upperSnake(f.key)}_ROUTES: Routes = [
${lines.join('\n')}
];
`);
}

// ── advanced / AI modules ──
for (const x of modules) {
  const dir = moduleDir(x);
  const cls = `${pascal(x.slug)}Page`;
  create(`${dir}/${x.slug}.page.ts`, pageFile({
    cls, selector: `app-${x.slug}-page`, label: `Module #${x.no}`, owner: x.owner, name: x.name, description: x.description, entities: x.entities,
    url: `/${x.kind === 'ai' ? 'ai' : 'modules'}/${x.slug}`, taskCmd: `npm run task -- ${x.slug}`,
  }));
  create(`${dir}/${x.slug}.routes.ts`, `// Owner: ${members[x.owner].name} — module #${x.no} ${x.name}
import { Routes } from '@angular/router';

export const ${upperSnake(x.slug)}_ROUTES: Routes = [
  { path: '', pathMatch: 'full', title: ${q(x.name)}, loadComponent: ${lazy(`./${x.slug}.page`, cls)} },
];
`);
}

// ── app.routes.ts (frozen) ──
const appRoutesPath = join(ROOT, 'src/app/app.routes.ts');
const isDefault = !existsSync(appRoutesPath) || /routes: Routes = \[\s*\]/.test(readFileSync(appRoutesPath, 'utf8'));
if (WITH_ROUTES || isDefault) {
  const mount = (f, path) => `{ path: '${path}', loadChildren: () => import('./features/${f.key}/${f.key}.routes').then((m) => m.${upperSnake(f.key)}_ROUTES) }`;
  const moduleRoute = (x) => {
    const folder = x.kind === 'ai' ? 'ai' : 'advanced';
    const guard = x.access === 'authenticated' ? ', canActivate: [authGuard]' : x.access === 'company' ? ", canActivate: [roleGuard('company', 'provider')]" : '';
    return `{ path: '${x.kind === 'ai' ? 'ai' : 'modules'}/${x.slug}'${guard}, loadChildren: () => import('./features/${folder}/${x.slug}/${x.slug}.routes').then((m) => m.${upperSnake(x.slug)}_ROUTES) }`;
  };
  const reusedPages = pages.filter((p) => p.reuse);
  const home = features.find((f) => f.layout === 'public' && f.base === '');
  const publicFeatures = features.filter((f) => f.layout === 'public' && f.base !== '');
  const adminFeatures = features.filter((f) => f.layout === 'admin').sort((a, b) => b.base.length - a.base.length);
  writeFileSync(appRoutesPath, `// FROZEN — owner: Wadea. Generated by scripts/scaffold.mjs from team/*.json.
// Nobody else edits this file: add your own pages in your feature's *.routes.ts instead.
import { Routes } from '@angular/router';
import { authGuard, roleGuard } from '@core/auth/guards';
import { providerRedirectGuard } from '@shared/guards/provider-redirect.guard';
import { DashboardLayout } from '@shared/layouts/dashboard-layout';
import { PublicLayout } from '@shared/layouts/public-layout';

export const routes: Routes = [
  // Company dashboard (equipment: products, rentals, inventory, orders). A provider who opens an old /seller link is sent to /provider.
  {
    path: 'seller',
    component: DashboardLayout,
    data: { area: 'seller' },
    canActivate: [providerRedirectGuard, roleGuard('company')],
    children: [${mount(features.find((f) => f.layout === 'seller'), '')}],
  },

  // Service-provider dashboard (venues, catering, services). Some pages are the seller pages (team/pages.json "reuse").
  {
    path: 'provider',
    component: DashboardLayout,
    data: { area: 'provider' },
    canActivate: [roleGuard('provider')],
    children: [
${reusedPages.map((p) => `      { path: '${p.route}', title: ${q(p.name)}, loadComponent: ${lazy(`./features/${p.reuse.file}`, p.reuse.cls)} },`).join('\n')}
      ${mount(features.find((f) => f.layout === 'provider'), '')},
    ],
  },

  // Admin dashboard
  {
    path: 'admin',
    component: DashboardLayout,
    data: { area: 'admin' },
    canActivate: [roleGuard('admin')],
    children: [
${adminFeatures.map((f) => '      ' + mount(f, f.base) + ',').join('\n')}
    ],
  },

  // Everything else: header + footer layout
  {
    path: '',
    component: PublicLayout,
    children: [
${publicFeatures.map((f) => '      ' + mount(f, f.base) + ',').join('\n')}

      // AI features and advanced modules
${modules.map((x) => '      ' + moduleRoute(x) + ',').join('\n')}

      // Style guide of the shared UI kit (Wadea)
      { path: 'ui-kit', loadComponent: () => import('@shared/ui-demo/ui-demo.page').then((m) => m.UiDemoPage) },

      // Home, About, Contact (must stay last)
      ${mount(home, '')},
      { path: '**', loadComponent: () => import('@shared/not-found/not-found.page').then((m) => m.NotFoundPage) },
    ],
  },
];
`);
  created++;
}
console.log(`✔ scaffold: ${created} file(s) created/updated (existing files are never overwritten).`);
