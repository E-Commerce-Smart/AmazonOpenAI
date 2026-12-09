// Module #26 Event Collaboration & Team Management — the team rules, in small pure functions.
// The event model (Raghad) stores the team as `team[]` with role owner|organizer|viewer and a list of permissions.
// We map the three roles of the brief onto it, without changing her model:
//   viewer  -> role 'viewer'
//   editor  -> role 'organizer'
//   manager -> role 'organizer' + permission 'manage-team'
// The invitation state is a permission too: 'invited' until the user accepts, then 'accepted'.
import type { NewAppNotification } from '@data/models/app-notification.model';
import type { EventPlan } from '@data/models/event-plan.model';

export type Role = 'viewer' | 'editor' | 'manager';
export type TeamMember = EventPlan['team'][number];
export type Task = EventPlan['tasks'][number];

export const ROLES: Role[] = ['viewer', 'editor', 'manager'];
export const MIN_TASK_TITLE_LENGTH = 3;
export const MAX_TEAM_SIZE = 20;
export const MANAGE_PERMISSION = 'manage-team';
export const FOOTER_NOTE = 'These roles only change what this page shows. Real security needs a server, which this project does not have.';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmail(text: string): boolean {
  return EMAIL_PATTERN.test(text.trim());
}

export function isAccepted(member: TeamMember): boolean {
  return member.permissions.includes('accepted');
}

export function isInvited(member: TeamMember): boolean {
  return member.permissions.includes('invited');
}

/** The role of the brief that a stored member has. The owner counts as manager. */
export function roleOf(member: TeamMember): Role {
  if (member.role === 'owner' || member.permissions.includes(MANAGE_PERMISSION)) return 'manager';
  return member.role === 'organizer' ? 'editor' : 'viewer';
}

export function storedRole(role: Role): TeamMember['role'] {
  return role === 'viewer' ? 'viewer' : 'organizer';
}

export function permissionsFor(role: Role, state: 'invited' | 'accepted'): string[] {
  return role === 'manager' ? [MANAGE_PERMISSION, state] : [state];
}

function acceptedMember(event: EventPlan, userId: string): TeamMember | null {
  return (event.team ?? []).find((member) => member.userId === userId && isAccepted(member)) ?? null;
}

export function isOwner(event: EventPlan, userId: string): boolean {
  return event.userId === userId;
}

/** Who can see the event team: the owner and the members (also the ones who still have to accept). */
export function canView(event: EventPlan, userId: string): boolean {
  return isOwner(event, userId) || (event.team ?? []).some((member) => member.userId === userId);
}

/** The helper that the brief asks for: the owner and accepted editors and managers can edit. */
export function canEdit(event: EventPlan, userId: string): boolean {
  if (isOwner(event, userId)) return true;
  const member = acceptedMember(event, userId);
  return member !== null && roleOf(member) !== 'viewer';
}

/** Only the owner and accepted managers can invite, change roles and remove people. */
export function canManageTeam(event: EventPlan, userId: string): boolean {
  if (isOwner(event, userId)) return true;
  const member = acceptedMember(event, userId);
  return member !== null && roleOf(member) === 'manager';
}

/** The events a user can see: their own and the ones they were invited to. */
export function eventsOfUser(events: EventPlan[], userId: string): EventPlan[] {
  return events.filter((event) => canView(event, userId));
}

export function invitationProblem(event: EventPlan, email: string): string | null {
  const clean = email.trim().toLowerCase();
  if (!isEmail(clean)) return 'Write a valid e-mail address.';
  if ((event.team ?? []).length >= MAX_TEAM_SIZE) return `A team can have ${MAX_TEAM_SIZE} people at most.`;
  if ((event.team ?? []).some((member) => member.email.toLowerCase() === clean)) return 'This person is already in the team.';
  return null;
}

export function buildInvitation(userId: string, email: string, role: Role): TeamMember {
  return { userId, email: email.trim().toLowerCase(), role: storedRole(role), permissions: permissionsFor(role, 'invited') };
}

export function buildInviteNotification(event: EventPlan, userId: string, role: Role): NewAppNotification {
  return {
    userId,
    type: 'system',
    title: `You were invited to ${event.name}`,
    body: `You can join the team of this event as ${role}. Open the page to accept.`,
    link: `/modules/event-collaboration?event=${event.id}`,
    read: false,
  };
}

export function withRole(team: TeamMember[], userId: string, role: Role): TeamMember[] {
  return team.map((member) => {
    if (member.userId !== userId || member.role === 'owner') return member;
    const state = isAccepted(member) ? 'accepted' : 'invited';
    return { ...member, role: storedRole(role), permissions: permissionsFor(role, state) };
  });
}

export function withoutMember(team: TeamMember[], userId: string): TeamMember[] {
  return team.filter((member) => member.userId !== userId);
}

export function withAccepted(team: TeamMember[], userId: string): TeamMember[] {
  return team.map((member) => {
    if (member.userId !== userId) return member;
    return { ...member, permissions: [...member.permissions.filter((permission) => permission !== 'invited'), 'accepted'] };
  });
}

// ------------------------------------------------------------------ tasks

/** People that a task can be given to: the owner and the members who accepted. */
export function assignableIds(event: EventPlan): string[] {
  return [event.userId, ...(event.team ?? []).filter(isAccepted).map((member) => member.userId)];
}

export function filterTasks(tasks: Task[], assigneeId: string): Task[] {
  if (assigneeId === 'all') return tasks;
  if (assigneeId === 'nobody') return tasks.filter((task) => !task.assigneeUserId);
  return tasks.filter((task) => task.assigneeUserId === assigneeId);
}

export function newTaskId(tasks: Task[]): string {
  const numbers = tasks.map((task) => Number(task.id.replace('task-', ''))).filter((number) => Number.isFinite(number));
  return `task-${(numbers.length > 0 ? Math.max(...numbers) : 0) + 1}`;
}

export function buildTask(tasks: Task[], title: string, assigneeUserId: string, dueDate: string): Task {
  const task: Task = { id: newTaskId(tasks), title: title.trim(), done: false };
  if (assigneeUserId) task.assigneeUserId = assigneeUserId;
  if (dueDate) task.dueDate = dueDate;
  return task;
}

export function withTaskDone(tasks: Task[], taskId: string, done: boolean): Task[] {
  return tasks.map((task) => (task.id === taskId ? { ...task, done } : task));
}

/** The shared schedule, in the order of the day. */
export function sortedSchedule(event: EventPlan): EventPlan['schedule'] {
  return [...(event.schedule ?? [])].sort((first, second) => first.start.localeCompare(second.start));
}
