import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { planLayout, type LayoutRequest } from '../layout-optimizer.logic';
import { LayoutPlanComponent } from './layout-plan.component';

const request: LayoutRequest = { layoutType: 'theatre', guests: 50, room: { width: 20, length: 30 }, hasStage: true, screenCount: 2, venueMaxGuests: null };

async function create(overrides: Partial<LayoutRequest> = {}) {
  await TestBed.configureTestingModule({ imports: [LayoutPlanComponent] }).compileComponents();
  const fixture = TestBed.createComponent(LayoutPlanComponent);
  fixture.componentRef.setInput('plan', planLayout({ ...request, ...overrides }));
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('LayoutPlanComponent', () => {
  it('draws the room, the stage, the screens, the chairs, the wheelchair spaces and the exits', async () => {
    const root = await create();

    expect(root.querySelector('svg')?.getAttribute('viewBox')).toBe('-0.5 -0.5 21 31');
    expect(root.querySelectorAll('.room')).toHaveLength(1);
    expect(root.querySelectorAll('svg .stage')).toHaveLength(1);
    expect(root.querySelectorAll('svg .screen')).toHaveLength(2);
    expect(root.querySelectorAll('svg .unit')).toHaveLength(50);
    expect(root.querySelectorAll('svg .wheelchair')).toHaveLength(2);
    expect(root.querySelectorAll('svg .exit')).toHaveLength(1);
  });

  it('draws no stage when there is none', async () => {
    const root = await create({ hasStage: false });

    expect(root.querySelectorAll('svg .stage')).toHaveLength(0);
  });

  it('draws round tables as circles', async () => {
    const root = await create({ layoutType: 'banquet', guests: 100 });

    expect(root.querySelectorAll('svg circle.unit')).toHaveLength(10);
  });

  it('describes the plan for screen readers and names the unit in the legend', async () => {
    const root = await create();

    expect(root.querySelector('svg')?.getAttribute('aria-label')).toContain('theatre layout for 50 guests');
    expect(root.textContent).toContain('Chair');
  });
});
