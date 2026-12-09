import { describe, expect, it } from 'vitest';
import {
  aisleCheck,
  canSavePlan,
  exitsNeeded,
  planLayout,
  requirementsOf,
  roomFromArea,
  summaryOf,
  wheelchairSpacesNeeded,
  type LayoutPlan,
  type LayoutRequest,
} from './layout-optimizer.logic';

const baseRequest: LayoutRequest = { layoutType: 'theatre', guests: 200, room: { width: 20, length: 30 }, hasStage: true, screenCount: 0, venueMaxGuests: null };

function plan(overrides: Partial<LayoutRequest> = {}): LayoutPlan {
  return planLayout({ ...baseRequest, ...overrides });
}
function check(planToRead: LayoutPlan, id: string) {
  return planToRead.checks.find((candidate) => candidate.id === id);
}

describe('roomFromArea', () => {
  it('makes a rectangle 1.5 times longer than wide with the same area', () => {
    const room = roomFromArea(600);

    expect(room).toEqual({ width: 20, length: 30 });
    expect(Math.abs(room.width * room.length - 600)).toBeLessThan(1);
  });
});

describe('exitsNeeded and wheelchairSpacesNeeded', () => {
  it('asks for more exits when there are more guests', () => {
    expect([50, 51, 500, 501, 1000, 1001].map(exitsNeeded)).toEqual([1, 2, 2, 3, 3, 4]);
  });

  it('asks for one wheelchair space for every 50 guests, and at least 2', () => {
    expect([1, 100, 101, 400].map(wheelchairSpacesNeeded)).toEqual([2, 2, 3, 8]);
  });
});

describe('aisleCheck', () => {
  it('is fine at 1.2 m or more', () => {
    expect(aisleCheck(1.2).status).toBe('ok');
    expect(aisleCheck(1.5).status).toBe('ok');
  });

  it('warns below 1.2 m', () => {
    const result = aisleCheck(1.1);

    expect(result.status).toBe('warning');
    expect(result.detail).toContain('1.1 m');
  });
});

describe('planLayout — theatre', () => {
  it('seats everybody in rows, with chairs inside the room and below the stage', () => {
    const result = plan();

    expect(result.numbers.seatsPlaced).toBe(200);
    expect(result.units).toHaveLength(200);
    expect(result.numbers).toMatchObject({ unitsPerRow: 30, rowsUsed: 7, aisleWidth: 1.2, aisleCount: 2 });
    expect(check(result, 'capacity')?.status).toBe('ok');
    expect(result.stage).not.toBeNull();
    expect(Math.min(...result.units.map((unit) => unit.y))).toBeGreaterThan((result.stage?.y ?? 0) + (result.stage?.depth ?? 0));
    expect(result.units.every((unit) => unit.x >= 1.2 && unit.x + unit.width <= 20 - 1.2 + 0.001 && unit.y + unit.depth <= 30 - 1.5 + 0.001)).toBe(true);
  });

  it('puts no chair on top of another chair', () => {
    const result = plan({ guests: 400 });
    const keys = result.units.map((unit) => `${unit.x}|${unit.y}`);

    expect(new Set(keys).size).toBe(keys.length);
  });

  it('has no stage when there is none, and starts the rows nearer the front', () => {
    const withStage = plan();
    const withoutStage = plan({ hasStage: false });

    expect(withoutStage.stage).toBeNull();
    expect(Math.min(...withoutStage.units.map((unit) => unit.y))).toBeLessThan(Math.min(...withStage.units.map((unit) => unit.y)));
  });
});

describe('planLayout — banquet and classroom', () => {
  it('puts 10 guests at every round table', () => {
    const result = plan({ layoutType: 'banquet', guests: 100 });

    expect(result.numbers).toMatchObject({ unitsPlaced: 10, unitsPerRow: 4, rowsUsed: 3 });
    expect(result.units.every((unit) => unit.shape === 'round-table')).toBe(true);
    expect(check(result, 'capacity')?.status).toBe('ok');
  });

  it('puts 2 students at every desk', () => {
    const result = plan({ layoutType: 'classroom', guests: 60 });

    expect(result.numbers.unitsPlaced).toBe(30);
    expect(result.numbers.seatsPlaced).toBe(60);
    expect(result.units.every((unit) => unit.shape === 'desk')).toBe(true);
  });

  it('gives each layout type its own number of seats for the same room', () => {
    const seats = (layoutType: 'theatre' | 'banquet' | 'classroom') => plan({ layoutType, guests: 5000 }).numbers.seatsPlaced;

    expect(seats('theatre')).toBeGreaterThan(seats('classroom'));
    expect(seats('banquet')).toBeGreaterThan(seats('classroom'));
  });
});

describe('capacity', () => {
  it('fails when the guests do not fit in the room, and shows the best fit', () => {
    const result = plan({ room: { width: 8, length: 10 }, guests: 300 });

    expect(check(result, 'capacity')?.status).toBe('fail');
    expect(check(result, 'capacity')?.detail).toContain('of 300');
    expect(result.numbers.seatsPlaced).toBeLessThan(300);
    expect(canSavePlan(result)).toBe(false);
  });

  it('fails when the guests are more than the venue allows, even if the room is big enough', () => {
    const result = plan({ guests: 150, venueMaxGuests: 100 });

    expect(check(result, 'capacity')?.status).toBe('ok');
    expect(check(result, 'venue')?.status).toBe('fail');
    expect(canSavePlan(result)).toBe(false);
  });

  it('passes the venue check when the guests are within the limit', () => {
    const result = plan({ guests: 100, venueMaxGuests: 100 });

    expect(check(result, 'venue')?.status).toBe('ok');
    expect(canSavePlan(result)).toBe(true);
  });

  it('has no venue check when no venue is chosen', () => {
    expect(check(plan(), 'venue')).toBeUndefined();
  });

  it('cannot be saved when the room is too small for even one row', () => {
    const result = plan({ room: { width: 5, length: 5 }, guests: 10 });

    expect(result.units).toEqual([]);
    expect(canSavePlan(result)).toBe(false);
  });
});

describe('aisle width', () => {
  it('uses aisles of 1.2 m when the guests fit comfortably', () => {
    const result = plan({ layoutType: 'banquet', guests: 100 });

    expect(result.numbers.aisleWidth).toBe(1.2);
    expect(check(result, 'aisle')?.status).toBe('ok');
  });

  it('squeezes the aisles to 0.9 m only when needed, and warns', () => {
    const request = { layoutType: 'banquet' as const, room: { width: 12.3, length: 20 }, hasStage: false };

    const comfortable = plan({ ...request, guests: 60 });
    const squeezed = plan({ ...request, guests: 120 });

    expect(comfortable.numbers.aisleWidth).toBe(1.2);
    expect(squeezed.numbers.aisleWidth).toBe(0.9);
    expect(check(squeezed, 'aisle')?.status).toBe('warning');
    expect(check(squeezed, 'capacity')?.status).toBe('ok');
    expect(canSavePlan(squeezed)).toBe(true);
  });
});

describe('wheelchair spaces and exits', () => {
  it('keeps the wheelchair spaces free along the back wall, outside the seating', () => {
    const result = plan({ guests: 300 });

    expect(result.wheelchairSpaces).toHaveLength(6);
    expect(check(result, 'accessible')?.status).toBe('ok');
    const lastRowEnd = Math.max(...result.units.map((unit) => unit.y + unit.depth));
    expect(result.wheelchairSpaces.every((space) => space.y >= lastRowEnd)).toBe(true);
  });

  it('warns when not enough wheelchair spaces fit', () => {
    const result = plan({ room: { width: 5, length: 40 }, guests: 300 });

    expect(check(result, 'accessible')?.status).toBe('warning');
  });

  it('draws as many exits as the rule asks for', () => {
    expect(plan({ guests: 40 }).exits).toHaveLength(1);
    expect(plan({ guests: 200 }).exits).toHaveLength(2);
    expect(plan({ guests: 800, room: { width: 40, length: 40 } }).exits).toHaveLength(3);
    expect(plan({ guests: 1200, room: { width: 60, length: 60 } }).exits).toHaveLength(4);
    expect(check(plan(), 'exits')?.detail).toContain('Check them against the real exits');
  });
});

describe('screens', () => {
  it('has no screen check without screens', () => {
    expect(check(plan(), 'screens')).toBeUndefined();
  });

  it('draws the screens on the front wall and passes when they fit', () => {
    const result = plan({ screenCount: 2 });

    expect(result.screens).toHaveLength(2);
    expect(result.screens.every((screen) => screen.y === 0)).toBe(true);
    expect(check(result, 'screens')?.status).toBe('ok');
  });

  it('warns when the screens do not fit on the wall', () => {
    expect(check(plan({ screenCount: 4, room: { width: 15, length: 30 }, guests: 100 }), 'screens')?.status).toBe('warning');
  });

  it('warns when the last row is too far from the screens', () => {
    const result = plan({ room: { width: 30, length: 80 }, guests: 3000, screenCount: 1 });

    expect(check(result, 'screens')?.status).toBe('warning');
    expect(check(result, 'screens')?.detail).toContain('too far');
  });
});

describe('summaryOf and requirementsOf', () => {
  it('gives the AI only numbers and checks', () => {
    const summary = summaryOf(plan({ screenCount: 1 }));

    expect(summary).toMatchObject({ layoutType: 'theatre', guests: 200, roomWidth: 20, unitsPlaced: 200 });
    expect(summary.checks.map((item) => Object.keys(item).sort())[0]).toEqual(['detail', 'label', 'status']);
  });

  it('lists the chairs, the stage and the screens for a theatre layout', () => {
    const lines = requirementsOf(plan({ screenCount: 2 }), 'e1');

    expect(lines.map((line) => [line.label, line.category, line.quantity])).toEqual([
      ['Chairs (theatre layout)', 'furniture', 200],
      ['Stage (theatre layout)', 'stage', 1],
      ['Screens (theatre layout)', 'screens', 2],
    ]);
    expect(lines.every((line) => line.eventId === 'e1' && line.status === 'open')).toBe(true);
  });

  it('adds the tables for a banquet and the desks for a classroom, and no stage when there is none', () => {
    const banquet = requirementsOf(plan({ layoutType: 'banquet', guests: 100, hasStage: false }), 'e1');
    const classroom = requirementsOf(plan({ layoutType: 'classroom', guests: 60 }), 'e1');

    expect(banquet.map((line) => [line.label, line.quantity])).toEqual([['Round tables (banquet layout)', 10], ['Chairs (banquet layout)', 100]]);
    expect(classroom[0]).toMatchObject({ label: 'Desks (classroom layout)', quantity: 30 });
  });
});
