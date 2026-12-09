// Module #17 AI Venue Layout Optimizer — ALL the geometry and the safety checks, without Angular. The AI never draws or
// counts anything: it only explains the plan that this file computed (see layout-optimizer.prompt.ts).
//
// The plan is seen from above, in metres. The stage and the screens are on the FRONT wall (top of the drawing), the
// main exit is at the BACK (bottom). The rules below are simple rules of thumb, NOT building law: the venue and the
// fire authority have the last word.
import type { EventRequirement, NewEventRequirement } from '@data/models/event-requirement.model';

export type LayoutType = 'theatre' | 'banquet' | 'classroom';
export const LAYOUT_TYPES: LayoutType[] = ['theatre', 'banquet', 'classroom'];

export const MIN_ROOM_SIDE = 5;
export const MAX_ROOM_SIDE = 150;
export const MAX_GUESTS = 5000;
export const MAX_SCREENS = 4;

/** Walkway along the walls. It is also the width of the aisle when a layout has no aisle inside. */
const WALL_MARGIN = 1.2;
/** Free strip along the back wall: the way to the exit and the wheelchair spaces. */
const BACK_CLEARANCE = 1.5;
const STAGE_TOP = 0.3;
const STAGE_DEPTH = 3;
/** Free floor between the stage and the first row. */
const STAGE_CLEARANCE = 2;
const FRONT_WITHOUT_STAGE = 1.5;
const STAGE_MIN_WIDTH = 4;
const STAGE_MAX_WIDTH = 10;
const STAGE_SHARE_OF_WIDTH = 0.4;
/** The advised minimum width of an aisle. Below it we show a warning. */
export const MIN_AISLE = 1.2;
/** The narrowest aisle we are willing to draw when the guests do not fit otherwise. It always comes with a warning. */
const TIGHT_AISLE = 0.9;
const WHEELCHAIR_SPACE_WIDTH = 0.9;
const WHEELCHAIR_SPACE_GAP = 0.1;
const WHEELCHAIR_SPACE_DEPTH = 1.4;
/** One wheelchair space for every 50 guests, and never fewer than 2. */
const GUESTS_PER_WHEELCHAIR_SPACE = 50;
const MIN_WHEELCHAIR_SPACES = 2;
const SCREEN_WIDTH = 3;
const SCREEN_DEPTH = 0.3;
const SCREEN_SIDE_SPACE = 2;
/** The farthest row should not be farther than this from the screens. */
const MAX_VIEW_DISTANCE = 20;
const EXIT_WIDTH = 1.2;
const EXIT_WALL = 0.3;
const SIDE_EXIT_FROM_BACK = 2.7;
const ASSUMED_LENGTH_TO_WIDTH = 1.5;

export interface Room {
  width: number;
  length: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  depth: number;
}

type UnitShape = 'chair' | 'desk' | 'round-table';

interface UnitType {
  width: number;
  depth: number;
  /** Guests that sit at one unit. */
  seats: number;
  shape: UnitShape;
  /** How many units may stand next to each other before an aisle is needed. */
  maxPerBlock: number;
  label: string;
}

const UNIT_TYPES: Record<LayoutType, UnitType> = {
  // A chair is 0.5 m wide and a row takes 0.9 m with the legroom; blocks of at most 14 chairs between aisles.
  theatre: { width: 0.5, depth: 0.9, seats: 1, shape: 'chair', maxPerBlock: 14, label: 'Theatre' },
  // A desk of 1.8 m seats 2; a row takes 2 m (desk 0.6 m, chairs 0.5 m, walking space 0.9 m); blocks of at most 4 desks.
  classroom: { width: 1.8, depth: 2, seats: 2, shape: 'desk', maxPerBlock: 4, label: 'Classroom' },
  // A round table of 1.8 m seats 10. With the chairs around it, it takes 2.6 m; the gap between these squares is an
  // aisle, in both directions.
  banquet: { width: 2.6, depth: 2.6, seats: 10, shape: 'round-table', maxPerBlock: 1, label: 'Banquet' },
};

export function labelOfLayout(layoutType: LayoutType): string {
  return UNIT_TYPES[layoutType].label;
}

export interface LayoutRequest {
  layoutType: LayoutType;
  guests: number;
  room: Room;
  hasStage: boolean;
  screenCount: number;
  /** The most guests the chosen venue allows, or null when no venue is chosen. */
  venueMaxGuests: number | null;
}

export type CheckStatus = 'ok' | 'warning' | 'fail';

export interface LayoutCheck {
  id: 'capacity' | 'venue' | 'aisle' | 'accessible' | 'exits' | 'screens';
  label: string;
  status: CheckStatus;
  detail: string;
}

export interface PlacedUnit extends Rect {
  shape: UnitShape;
}

export interface LayoutNumbers {
  unitsPlaced: number;
  seatsPlaced: number;
  rowsUsed: number;
  unitsPerRow: number;
  aisleWidth: number;
  aisleCount: number;
  wheelchairSpaces: number;
  exitCount: number;
}

export interface LayoutPlan {
  request: LayoutRequest;
  units: PlacedUnit[];
  stage: Rect | null;
  screens: Rect[];
  wheelchairSpaces: Rect[];
  exits: Rect[];
  numbers: LayoutNumbers;
  checks: LayoutCheck[];
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/** A venue only tells us its area, so the room is assumed to be a rectangle 1.5 times longer than wide. The user can change it. */
export function roomFromArea(areaSqm: number): Room {
  const width = round(Math.sqrt(areaSqm / ASSUMED_LENGTH_TO_WIDTH));
  return { width, length: round(areaSqm / width) };
}

/** One exit up to 50 guests, 2 up to 500, 3 up to 1000, 4 above (a simple rule of thumb). */
export function exitsNeeded(guests: number): number {
  if (guests <= 50) return 1;
  if (guests <= 500) return 2;
  return guests <= 1000 ? 3 : 4;
}

export function wheelchairSpacesNeeded(guests: number): number {
  return Math.max(MIN_WHEELCHAIR_SPACES, Math.ceil(guests / GUESTS_PER_WHEELCHAIR_SPACE));
}

/** The check of one aisle width. Below 1.2 m it is a warning. */
export function aisleCheck(aisleWidth: number): LayoutCheck {
  const isWideEnough = aisleWidth >= MIN_AISLE;
  return {
    id: 'aisle',
    label: 'Aisle width',
    status: isWideEnough ? 'ok' : 'warning',
    detail: isWideEnough ? `Aisles are ${aisleWidth} m wide (at least ${MIN_AISLE} m is advised).` : `Aisles are only ${aisleWidth} m wide. At least ${MIN_AISLE} m is advised, so people can leave quickly.`,
  };
}

interface Packing {
  unitsPerRow: number;
  rowsFit: number;
  aislesPerRow: number;
  aisleWidth: number;
}

function aislesFor(units: number, type: UnitType): number {
  return Math.max(Math.ceil(units / type.maxPerBlock) - 1, 0);
}

/** How many units fit across and down in the free zone, when every aisle is `aisleWidth` wide. */
function pack(type: UnitType, aisleWidth: number, zoneWidth: number, zoneDepth: number, layoutType: LayoutType): Packing {
  let unitsPerRow = Math.floor(zoneWidth / type.width);
  while (unitsPerRow > 0 && unitsPerRow * type.width + aislesFor(unitsPerRow, type) * aisleWidth > zoneWidth) unitsPerRow--;
  // Banquet tables also need an aisle between the rows; theatre and classroom rows already include their legroom.
  const rowGap = layoutType === 'banquet' ? aisleWidth : 0;
  const rowsFit = Math.max(Math.floor((zoneDepth + rowGap) / (type.depth + rowGap)), 0);
  return { unitsPerRow, rowsFit, aislesPerRow: aislesFor(unitsPerRow, type), aisleWidth };
}

function capacityOf(packing: Packing, type: UnitType): number {
  return packing.unitsPerRow * packing.rowsFit * type.seats;
}

function placeUnits(type: UnitType, packing: Packing, unitsToPlace: number, frontY: number, room: Room, layoutType: LayoutType): PlacedUnit[] {
  if (packing.unitsPerRow === 0) return [];
  const rowWidth = packing.unitsPerRow * type.width + packing.aislesPerRow * packing.aisleWidth;
  const startX = WALL_MARGIN + (room.width - 2 * WALL_MARGIN - rowWidth) / 2;
  const rowGap = layoutType === 'banquet' ? packing.aisleWidth : 0;
  const units: PlacedUnit[] = [];
  for (let index = 0; index < unitsToPlace; index++) {
    const column = index % packing.unitsPerRow;
    const row = Math.floor(index / packing.unitsPerRow);
    const aislesBefore = Math.floor(column / type.maxPerBlock);
    units.push({
      x: round(startX + column * type.width + aislesBefore * packing.aisleWidth),
      y: round(frontY + row * (type.depth + rowGap)),
      width: type.width,
      depth: type.depth,
      shape: type.shape,
    });
  }
  return units;
}

function stageOf(room: Room): Rect {
  const width = Math.min(Math.max(room.width * STAGE_SHARE_OF_WIDTH, STAGE_MIN_WIDTH), STAGE_MAX_WIDTH, room.width - 2 * WALL_MARGIN);
  return { x: round((room.width - width) / 2), y: STAGE_TOP, width: round(width), depth: STAGE_DEPTH };
}

function screensOf(count: number, room: Room): Rect[] {
  return Array.from({ length: count }, (_, index) => ({
    x: round((room.width * (index + 1)) / (count + 1) - SCREEN_WIDTH / 2),
    y: 0,
    width: SCREEN_WIDTH,
    depth: SCREEN_DEPTH,
  }));
}

/** Where the emergency exits are drawn: the back and the sides first, the front sides only for more than 3 exits. */
function exitsOf(count: number, room: Room): Rect[] {
  const leftBack: Rect = { x: 0, y: round(room.length - SIDE_EXIT_FROM_BACK), width: EXIT_WALL, depth: EXIT_WIDTH };
  const rightBack: Rect = { x: round(room.width - EXIT_WALL), y: leftBack.y, width: EXIT_WALL, depth: EXIT_WIDTH };
  const backCenter: Rect = { x: round((room.width - EXIT_WIDTH) / 2), y: round(room.length - EXIT_WALL), width: EXIT_WIDTH, depth: EXIT_WALL };
  const leftFront: Rect = { ...leftBack, y: WALL_MARGIN };
  const rightFront: Rect = { ...rightBack, y: WALL_MARGIN };
  const byCount: Record<number, Rect[]> = { 1: [backCenter], 2: [leftBack, rightBack], 3: [leftBack, rightBack, backCenter], 4: [leftBack, rightBack, leftFront, rightFront] };
  return byCount[count] ?? [backCenter];
}

function wheelchairSpacesOf(needed: number, room: Room): Rect[] {
  const slot = WHEELCHAIR_SPACE_WIDTH + WHEELCHAIR_SPACE_GAP;
  const available = Math.floor((room.width - 2 * WALL_MARGIN) / slot);
  return Array.from({ length: Math.min(needed, available) }, (_, index) => ({
    x: round(WALL_MARGIN + index * slot),
    y: round(room.length - BACK_CLEARANCE + (BACK_CLEARANCE - WHEELCHAIR_SPACE_DEPTH) / 2),
    width: WHEELCHAIR_SPACE_WIDTH,
    depth: WHEELCHAIR_SPACE_DEPTH,
  }));
}

/** The numbers of the plan. If the guests do not fit, the plan still shows the best fit, and the capacity check fails. */
export function planLayout(request: LayoutRequest): LayoutPlan {
  const { layoutType, guests, room, hasStage, screenCount } = request;
  const type = UNIT_TYPES[layoutType];
  const stage = hasStage ? stageOf(room) : null;
  const frontY = stage ? stage.y + stage.depth + STAGE_CLEARANCE : FRONT_WITHOUT_STAGE;
  const zoneWidth = room.width - 2 * WALL_MARGIN;
  const zoneDepth = room.length - BACK_CLEARANCE - frontY;

  const comfortable = pack(type, MIN_AISLE, zoneWidth, zoneDepth, layoutType);
  const tight = pack(type, TIGHT_AISLE, zoneWidth, zoneDepth, layoutType);
  // The tight aisles are only used when the guests do not fit with the comfortable ones and the tight ones really help.
  const fitsComfortably = capacityOf(comfortable, type) >= guests;
  const tightHelps = capacityOf(tight, type) > capacityOf(comfortable, type);
  const packing = !fitsComfortably && tightHelps ? tight : comfortable;

  const unitsNeeded = Math.ceil(guests / type.seats);
  const unitsPlaced = Math.min(unitsNeeded, packing.unitsPerRow * packing.rowsFit);
  const units = placeUnits(type, packing, unitsPlaced, frontY, room, layoutType);
  const seatsPlaced = Math.min(guests, unitsPlaced * type.seats);
  const exitCount = exitsNeeded(guests);
  const wheelchairNeeded = wheelchairSpacesNeeded(guests);
  const wheelchairSpaces = wheelchairSpacesOf(wheelchairNeeded, room);
  const screens = screensOf(screenCount, room);

  const numbers: LayoutNumbers = {
    unitsPlaced,
    seatsPlaced,
    rowsUsed: packing.unitsPerRow === 0 ? 0 : Math.ceil(unitsPlaced / packing.unitsPerRow),
    unitsPerRow: packing.unitsPerRow,
    aisleWidth: packing.aisleWidth,
    aisleCount: packing.aislesPerRow,
    wheelchairSpaces: wheelchairSpaces.length,
    exitCount,
  };
  const farthestRowEnd = units.reduce((farthest, unit) => Math.max(farthest, unit.y + unit.depth), 0);
  const checks = buildChecks(request, numbers, { wheelchairNeeded, farthestRowEnd });
  return { request, units, stage, screens, wheelchairSpaces, exits: exitsOf(exitCount, room), numbers, checks };
}

interface CheckFacts {
  wheelchairNeeded: number;
  farthestRowEnd: number;
}

function buildChecks(request: LayoutRequest, numbers: LayoutNumbers, facts: CheckFacts): LayoutCheck[] {
  const { guests, venueMaxGuests, screenCount, room } = request;
  const checks: LayoutCheck[] = [];

  const doesFit = numbers.seatsPlaced >= guests;
  checks.push({
    id: 'capacity',
    label: 'Capacity',
    status: doesFit ? 'ok' : 'fail',
    detail: doesFit ? `All ${guests} guests have a seat.` : `Only ${numbers.seatsPlaced} of ${guests} guests fit in this room with this layout. Choose a bigger room, fewer guests or another layout.`,
  });

  if (venueMaxGuests !== null) {
    const isAllowed = guests <= venueMaxGuests;
    checks.push({
      id: 'venue',
      label: 'Venue limit',
      status: isAllowed ? 'ok' : 'fail',
      detail: isAllowed ? `The venue allows up to ${venueMaxGuests} guests.` : `The venue allows at most ${venueMaxGuests} guests, but you plan ${guests}.`,
    });
  }

  checks.push(aisleCheck(numbers.aisleWidth));

  const hasWheelchairSpaces = numbers.wheelchairSpaces >= facts.wheelchairNeeded;
  checks.push({
    id: 'accessible',
    label: 'Wheelchair spaces',
    status: hasWheelchairSpaces ? 'ok' : 'warning',
    detail: hasWheelchairSpaces ? `${numbers.wheelchairSpaces} wheelchair spaces are kept free near the back exit.` : `${facts.wheelchairNeeded} wheelchair spaces are advised, but only ${numbers.wheelchairSpaces} fit along the back wall.`,
  });

  checks.push({
    id: 'exits',
    label: 'Emergency exits',
    status: 'ok',
    detail: `${numbers.exitCount} emergency exit(s) are drawn for ${guests} guests. Check them against the real exits of the venue.`,
  });

  if (screenCount > 0) checks.push(screensCheck(screenCount, room, facts.farthestRowEnd));
  return checks;
}

function screensCheck(screenCount: number, room: Room, farthestRowEnd: number): LayoutCheck {
  const neededWidth = screenCount * SCREEN_WIDTH + (screenCount + 1) * SCREEN_SIDE_SPACE;
  if (neededWidth > room.width) {
    return { id: 'screens', label: 'Screens', status: 'warning', detail: `${screenCount} screens of ${SCREEN_WIDTH} m need a wall of about ${neededWidth} m, but the front wall is ${room.width} m.` };
  }
  if (farthestRowEnd > MAX_VIEW_DISTANCE) {
    return { id: 'screens', label: 'Screens', status: 'warning', detail: `The last row is ${round(farthestRowEnd)} m from the screens. More than ${MAX_VIEW_DISTANCE} m is too far to read them.` };
  }
  return { id: 'screens', label: 'Screens', status: 'ok', detail: `${screenCount} screen(s) fit on the front wall and the last row is ${round(farthestRowEnd)} m away.` };
}

/** The plan can be saved when nothing failed. Warnings are shown, and the user decides. */
export function canSavePlan(plan: LayoutPlan): boolean {
  return plan.units.length > 0 && plan.checks.every((check) => check.status !== 'fail');
}

/** The numbers that are sent to the AI so it can explain the plan. */
export interface LayoutSummary {
  layoutType: LayoutType;
  guests: number;
  roomWidth: number;
  roomLength: number;
  hasStage: boolean;
  screenCount: number;
  unitsPlaced: number;
  rowsUsed: number;
  unitsPerRow: number;
  aisleWidth: number;
  checks: Array<Pick<LayoutCheck, 'label' | 'status' | 'detail'>>;
}

export function summaryOf(plan: LayoutPlan): LayoutSummary {
  const { request, numbers } = plan;
  return {
    layoutType: request.layoutType,
    guests: request.guests,
    roomWidth: request.room.width,
    roomLength: request.room.length,
    hasStage: request.hasStage,
    screenCount: request.screenCount,
    unitsPlaced: numbers.unitsPlaced,
    rowsUsed: numbers.rowsUsed,
    unitsPerRow: numbers.unitsPerRow,
    aisleWidth: numbers.aisleWidth,
    checks: plan.checks.map(({ label, status, detail }) => ({ label, status, detail })),
  };
}

/** The checklist lines that are saved on the event: what the layout needs. */
export function requirementsOf(plan: LayoutPlan, eventId: string): NewEventRequirement[] {
  const { layoutType, guests, screenCount, hasStage } = plan.request;
  const label = labelOfLayout(layoutType).toLowerCase();
  const line = (name: string, category: EventRequirement['category'], quantity: number): NewEventRequirement => ({
    eventId,
    label: `${name} (${label} layout)`,
    category,
    quantity,
    priority: 'medium',
    status: 'open',
  });

  const lines: NewEventRequirement[] = [];
  if (layoutType === 'banquet') lines.push(line('Round tables', 'furniture', plan.numbers.unitsPlaced));
  if (layoutType === 'classroom') lines.push(line('Desks', 'furniture', plan.numbers.unitsPlaced));
  lines.push(line('Chairs', 'furniture', guests));
  if (hasStage) lines.push(line('Stage', 'stage', 1));
  if (screenCount > 0) lines.push(line('Screens', 'screens', screenCount));
  return lines;
}
