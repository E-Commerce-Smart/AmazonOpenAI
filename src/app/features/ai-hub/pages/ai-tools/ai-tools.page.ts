// Page #67   |   Owner: Wadea   |   URL: /ai
// One page that lists every AI feature of the platform by purpose, with who can use it, and opens it.
// It only links to the AI pages: no prompt, no model call (RULES section 15).
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { PageHeaderComponent } from '@shared/ui';
import { GROUP_TITLES, type AiTool, type ToolGroup } from '../../ai-tools.data';
import { accessLabel, accessNote, canOpenTool, filterTools, toolsOfGroup, visibleGroups } from '../../ai-tools.logic';

@Component({
  selector: 'app-ai-tools-page',
  imports: [RouterLink, PageHeaderComponent],
  template: `
    <section class="page">
      <app-page-header hero title="AI tools" subtitle="Plan, find and compare with AI. Pick a tool and open it." />

      <label class="search">
        <span class="visually-hidden">Search the AI tools</span>
        <input type="search" placeholder="Search tools, for example budget, photo, compare" [value]="searchText()" (input)="searchText.set($any($event.target).value)" />
      </label>

      @if (groups().length === 0) {
        <p class="empty" role="status">No tool matches "{{ searchText() }}". Try another word.</p>
      }

      @for (group of groups(); track group) {
        <section class="group" [attr.aria-labelledby]="'group-' + group">
          <h2 [id]="'group-' + group">{{ titleOf(group) }}</h2>
          <p class="sentence">{{ sentenceOf(group) }}</p>
          <ul class="cards">
            @for (tool of toolsIn(group); track tool.slug) {
              <li class="card">
                <h3>{{ tool.title }}</h3>
                <p>{{ tool.summary }}</p>
                <p class="who">{{ labelOf(tool) }}</p>
                @if (noteOf(tool)) { <p class="note">{{ noteOf(tool) }}</p> }
                @if (canOpen(tool)) {
                  <a class="open" [routerLink]="['/ai', tool.slug]" [attr.aria-label]="'Open ' + tool.title">Open</a>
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
    .page { max-width: var(--width-content); margin: var(--space-4) auto; padding-inline: var(--gutter); }
    .visually-hidden { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
    .search input { display: block; box-sizing: border-box; inline-size: 100%; margin-block-end: var(--space-4); padding: var(--space-2) var(--space-3); border: 1px solid var(--c-border); border-radius: 999px; background: var(--c-surface); font: inherit; }
    .search input:focus-visible { outline: 3px solid var(--c-accent-soft); border-color: var(--c-accent); }
    .group { margin-block-end: var(--space-5, 2rem); }
    h2 { margin: 0; color: var(--c-heading); }
    .sentence { margin: var(--space-1) 0 var(--space-3); color: var(--c-muted); }
    .cards { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr)); gap: var(--space-3); }
    .card { display: grid; gap: var(--space-2); align-content: start; padding: var(--space-3) var(--space-4); border: 1px solid var(--c-card-border); border-radius: calc(var(--radius) * 1.5); background: var(--c-surface); }
    .card h3 { margin: 0; font-size: 1.05rem; color: var(--c-heading); }
    .card p { margin: 0; }
    .who { color: var(--c-muted); font-size: 0.85rem; }
    .note { padding: 0.2rem 0.6rem; border-radius: 999px; background: var(--c-accent-soft); font-size: 0.85rem; font-weight: 600; justify-self: start; }
    .open { justify-self: start; min-block-size: 2.5rem; display: inline-grid; place-items: center; margin-block-start: var(--space-1); padding-inline: var(--space-4); border-radius: var(--radius); background: var(--c-accent); color: var(--c-on-accent); font-weight: 700; text-decoration: none; }
    .unavailable { background: var(--c-surface-alt, transparent); border: 1px dashed var(--c-border); color: var(--c-muted); font-weight: 600; }
    .open:focus-visible { outline: 3px solid var(--c-gold); outline-offset: 2px; }
    .empty { padding: var(--space-4); text-align: center; color: var(--c-muted); }
    /* VELORA look (design layer): later rules win over the older ones above */
    .group h2 { color: var(--c-accent); font-family: var(--font-heading); font-size: 1.6rem; font-weight: 400; }
    .search input { border-color: var(--c-card-border); background: var(--c-surface); }
    .cards { grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); }
    .card { transition: transform 180ms ease, box-shadow 180ms ease; }
    .card:hover { transform: translateY(-3px); box-shadow: 0 12px 28px rgb(36 27 36 / 0.12); }
    .card h3 { font-family: var(--font); font-size: 1rem; font-weight: 700; }
    .note { background: var(--c-neutral-bg); color: var(--c-accent); }
    .open:not(.unavailable) { min-block-size: 2rem; padding-inline: 0; background: transparent; color: var(--c-accent); font-weight: 800; }
    .open:not(.unavailable)::after { content: ' →'; white-space: pre; }
    :host-context([dir='rtl']) .open:not(.unavailable)::after { content: ' ←'; }
  `,
})
export class AiToolsPage {
  private readonly auth = inject(AuthService);

  protected readonly searchText = signal('');
  private readonly shownTools = computed(() => filterTools(this.searchText()));
  protected readonly groups = computed(() => visibleGroups(this.shownTools()));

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
