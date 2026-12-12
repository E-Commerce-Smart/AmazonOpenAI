// Module #17 AI Venue Layout Optimizer — draws the plan from above with an inline SVG. It only draws what the logic
// computed; the units are metres, so the SVG scales to any screen.
import { Component, computed, input } from '@angular/core';
import { labelOfLayout, type LayoutPlan, type LayoutType } from '../layout-optimizer.logic';

const UNIT_NAMES: Record<LayoutType, string> = { theatre: 'Chair', classroom: 'Desk', banquet: 'Round table with chairs' };

@Component({
  selector: 'app-layout-plan',
  template: `
    <svg [attr.viewBox]="viewBox()" role="img" [attr.aria-label]="description()" preserveAspectRatio="xMidYMid meet">
      <rect class="room" x="0" y="0" [attr.width]="plan().request.room.width" [attr.height]="plan().request.room.length" />

      @if (plan().stage; as stage) {
        <rect class="stage" [attr.x]="stage.x" [attr.y]="stage.y" [attr.width]="stage.width" [attr.height]="stage.depth" />
        <text class="label" [attr.x]="stage.x + stage.width / 2" [attr.y]="stage.y + stage.depth / 2" text-anchor="middle" dominant-baseline="middle">Stage</text>
      }
      @for (screen of plan().screens; track screen.x) {
        <rect class="screen" [attr.x]="screen.x" [attr.y]="screen.y" [attr.width]="screen.width" [attr.height]="screen.depth" />
      }

      @for (unit of plan().units; track $index) {
        @if (unit.shape === 'round-table') {
          <circle class="unit" [attr.cx]="unit.x + unit.width / 2" [attr.cy]="unit.y + unit.depth / 2" [attr.r]="unit.width / 2" />
        } @else {
          <rect class="unit" [attr.x]="unit.x" [attr.y]="unit.y" [attr.width]="unit.width" [attr.height]="unit.depth" rx="0.05" />
        }
      }

      @for (space of plan().wheelchairSpaces; track space.x) {
        <rect class="wheelchair" [attr.x]="space.x" [attr.y]="space.y" [attr.width]="space.width" [attr.height]="space.depth" />
      }
      @for (exit of plan().exits; track $index) {
        <rect class="exit" [attr.x]="exit.x" [attr.y]="exit.y" [attr.width]="exit.width" [attr.height]="exit.depth" />
      }
    </svg>
    <ul class="legend">
      <li><span class="swatch stage"></span> Stage</li>
      <li><span class="swatch unit"></span> {{ unitName() }}</li>
      <li><span class="swatch wheelchair"></span> Wheelchair space</li>
      <li><span class="swatch exit"></span> Emergency exit</li>
    </ul>
  `,
  styles: `
    svg { inline-size: 100%; max-block-size: 36rem; border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface-2); }
    .room { fill: none; stroke: var(--c-text); stroke-width: 0.15; }
    .stage { fill: var(--c-accent); opacity: 0.85; }
    .screen { fill: var(--c-text); }
    .unit { fill: var(--c-muted); opacity: 0.55; stroke: var(--c-text); stroke-width: 0.03; }
    .wheelchair { fill: #2b6cb0; }
    .exit { fill: #2f855a; }
    .label { fill: #fff; font-size: 0.9px; }
    .legend { display: flex; flex-wrap: wrap; gap: var(--space-2); list-style: none; padding: 0; color: var(--c-muted); font-size: var(--fs-md); }
    .legend li { padding: .2rem .7rem; border: 1px solid var(--c-border); border-radius: var(--radius-pill); background: var(--c-surface); }
    .swatch { display: inline-block; inline-size: 0.9rem; block-size: 0.9rem; border-radius: var(--radius-sm); vertical-align: middle; }
    .swatch.stage { background: var(--c-accent); }
    .swatch.unit { background: var(--c-muted); }
    .swatch.wheelchair { background: #2b6cb0; }
    .swatch.exit { background: #2f855a; }
  `,
})
export class LayoutPlanComponent {
  readonly plan = input.required<LayoutPlan>();

  readonly viewBox = computed(() => `-0.5 -0.5 ${this.plan().request.room.width + 1} ${this.plan().request.room.length + 1}`);
  readonly unitName = computed(() => UNIT_NAMES[this.plan().request.layoutType]);
  readonly description = computed(() => {
    const { request, numbers } = this.plan();
    return `Plan of a ${labelOfLayout(request.layoutType).toLowerCase()} layout for ${request.guests} guests in a room of ${request.room.width} by ${request.room.length} metres, with ${numbers.unitsPlaced} ${this.unitName().toLowerCase()}(s).`;
  });
}
