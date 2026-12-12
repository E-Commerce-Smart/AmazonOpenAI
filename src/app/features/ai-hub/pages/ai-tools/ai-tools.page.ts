// Page #67   |   Owner: Wadea   |   URL: /ai
// One page that lists every AI feature of the platform by purpose, with who can use it, and opens it.
// It only links to the AI pages: no prompt, no model call (RULES section 15).
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { GROUP_ORDER, GROUP_TITLES, AI_TOOLS, type AiTool, type ToolGroup } from '../../ai-tools.data';
import { accessLabel, accessNote, canOpenTool, filterTools, toolsOfGroup, visibleGroups } from '../../ai-tools.logic';

@Component({
  selector: 'app-ai-tools-page',
  imports: [RouterLink],
  template: `

    <section class="page">
      <header class="hero">
        <span class="count-pill">{{ totalTools }} AI TOOLS</span>
        <h1>What can we help you plan?</h1>
        <form class="search" role="search" (submit)="$event.preventDefault()">
          <label class="grow">
            <span class="visually-hidden">Search the AI tools</span>
            <input type="search" placeholder="Describe your event or what you need…" [value]="searchText()" (input)="searchText.set($any($event.target).value)" />
          </label>
          <button type="submit">Find the right tool</button>
        </form>
        <div class="chips" role="group" aria-label="Filter the tools">
          <button type="button" [class.on]="activeGroup() === 'all'" [attr.aria-pressed]="activeGroup() === 'all'" (click)="activeGroup.set('all')">All</button>
          @for (group of allGroups; track group) {
            <button type="button" [class.on]="activeGroup() === group" [attr.aria-pressed]="activeGroup() === group" (click)="activeGroup.set(group)">{{ titleOf(group) }}</button>
          }
        </div>
      </header>

      @if (groups().length === 0) {
        <p class="empty" role="status">No tool matches "{{ searchText() }}". Try another word.</p>
      }

      @for (group of groups(); track group) {
        <section class="group" [attr.aria-labelledby]="'group-' + group">
          <div class="group-head"><h2 [id]="'group-' + group">{{ titleOf(group) }}</h2><p class="sentence">{{ sentenceOf(group) }}</p></div>
          <ul class="cards">
            @for (tool of toolsIn(group); track tool.slug) {
              <li class="card" [attr.data-group]="group">
                <span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7Z" /></svg></span>
                <h3>{{ tool.title }}</h3>
                <p>{{ tool.summary }}</p>
                <p class="who">{{ labelOf(tool) }}</p>
                @if (noteOf(tool)) { <p class="note">{{ noteOf(tool) }}</p> }
                @if (canOpen(tool)) {
                  <a class="open" [routerLink]="['/ai', tool.slug]" [attr.aria-label]="'Open ' + tool.title">Open <span aria-hidden="true">→</span></a>
                } @else {
                  <span class="open unavailable" aria-disabled="true">Not for your account</span>
                }
              </li>
            }
          </ul>
        </section>
      }
    </section>
  
  `,
  styles: `

    :host { display: block; }
    .page { inline-size: min(100%, 80rem); margin: var(--space-3) auto var(--space-6); }
    .visually-hidden { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
    .hero { display: grid; justify-items: center; gap: 1.25rem; margin-block-end: 2.5rem; padding: 3rem 1.5rem; border-radius: var(--radius-xl); background: var(--c-plum); text-align: center; }
    .count-pill { padding: .35rem .9rem; border-radius: var(--radius-pill); background: #3a2a3a; color: var(--c-gold); font-size: var(--fs-xs); font-weight: 800; letter-spacing: .12em; }
    .hero h1 { margin: 0; color: #fff; font-size: clamp(2rem, 4vw, 2.9rem); font-weight: 400; }
    .search { display: flex; align-items: center; gap: .5rem; inline-size: min(100%, 49rem); padding: .4rem; border-radius: var(--radius-lg); background: var(--c-surface); }
    .search .grow { flex: 1; }
    .search input { display: block; box-sizing: border-box; inline-size: 100%; padding: .9rem 1rem; border: 0; background: transparent; font: inherit; color: var(--c-text); }
    .search input:focus-visible { outline: none; }
    .search button { padding: .9rem 1.4rem; border: 0; border-radius: var(--radius); background: var(--c-accent); color: var(--c-on-accent); font: 800 1rem var(--font); cursor: pointer; }
    .chips { display: flex; flex-wrap: wrap; justify-content: center; gap: .6rem; }
    .chips button { padding: .55rem 1.1rem; border: 1px solid rgb(255 255 255 / .35); border-radius: var(--radius-pill); background: transparent; color: #fff; font: 700 .9rem var(--font); cursor: pointer; }
    .chips button.on { border-color: var(--c-gold); background: var(--c-gold); color: var(--c-text); }
    .group { margin-block-end: 2.5rem; }
    .group-head { display: flex; align-items: baseline; gap: 1rem; flex-wrap: wrap; margin-block-end: 1rem; }
    h2 { margin: 0; color: var(--c-heading); font-size: var(--fs-2xl); font-weight: 400; }
    .sentence { margin: 0; color: var(--c-muted); font-size: var(--fs-md); }
    .cards { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1rem; }
    .card { display: grid; gap: .45rem; align-content: start; padding: 1.25rem 1.4rem 1.3rem; border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); }
    .icon { display: grid; place-items: center; inline-size: 2.6rem; block-size: 2.6rem; margin-block-end: .5rem; border-radius: var(--radius); background: var(--c-accent-soft); color: var(--c-accent); }
    .icon svg { inline-size: 1.15rem; block-size: 1.15rem; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linejoin: round; }
    .card[data-group='find'] .icon, .card[data-group='help'] .icon { background: var(--c-gold-soft); color: var(--c-warning); }
    .card[data-group='company'] .icon { background: #e3f1e8; color: #2a7a4b; }
    .card h3 { margin: 0; font: 700 1rem var(--font); color: var(--c-text); }
    .card p { margin: 0; color: var(--c-muted); font-size: var(--fs-md); }
    .who { font-size: .78rem !important; }
    .note { padding: .2rem .6rem; border-radius: var(--radius-pill); background: var(--c-accent-soft); font-size: .8rem !important; font-weight: 600; justify-self: start; }
    .open { justify-self: start; margin-block-start: .25rem; color: var(--c-accent); font-size: var(--fs-md); font-weight: 800; text-decoration: none; }
    .unavailable { color: var(--c-muted); font-weight: 600; }
    .open:focus-visible { outline: 3px solid var(--c-gold); outline-offset: 2px; }
    .empty { padding: var(--space-4); text-align: center; color: var(--c-muted); }
    @media (max-width: 64rem) { .cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 38rem) { .cards { grid-template-columns: 1fr; } .search { flex-direction: column; align-items: stretch; } }
  
  `,
})
export class AiToolsPage {
  private readonly auth = inject(AuthService);

  protected readonly searchText = signal('');
  protected readonly activeGroup = signal<ToolGroup | 'all'>('all');
  protected readonly allGroups = GROUP_ORDER;
  protected readonly totalTools = AI_TOOLS.length;
  private readonly shownTools = computed(() => filterTools(this.searchText()));
  protected readonly groups = computed(() => visibleGroups(this.shownTools()).filter((group) => this.activeGroup() === 'all' || group === this.activeGroup()));

  private readonly user = computed(() => ({ isSignedIn: this.auth.isAuthenticated(), role: this.auth.role() }));

  protected titleOf(group: ToolGroup): string {
    return GROUP_TITLES[group].title;
  }

  protected sentenceOf(group: ToolGroup): string {
    return GROUP_TITLES[group].sentence;
  }

  protected toolsIn(group: ToolGroup): AiTool[] {
    return toolsOfGroup(group, this.shownTools());
  }

  protected canOpen(tool: AiTool): boolean {
    return canOpenTool(tool.access, this.user());
  }

  protected labelOf(tool: AiTool): string {
    return accessLabel(tool.access);
  }

  protected noteOf(tool: AiTool): string {
    return accessNote(tool.access, this.user());
  }
}
