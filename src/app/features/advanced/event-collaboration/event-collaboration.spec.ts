// Tests of module #26 Event Collaboration & Team Management.
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notifications';
import type { EventPlan } from '@data/models/event-plan.model';
import type { User } from '@data/models/user.model';
import { EventsRepository } from '@data/repositories/events.repository';
import { UsersRepository } from '@data/repositories/users.repository';
import { EventCollaborationPage } from './event-collaboration.page';
import {
  buildInvitation,
  buildTask,
  canEdit,
  canManageTeam,
  canView,
  eventsOfUser,
  filterTasks,
  invitationProblem,
  inviteMessage,
  newTaskId,
  roleOf,
  sortedSchedule,
  withAccepted,
  withRole,
  withoutMember,
} from './event-collaboration.logic';

function member(userId: string, role: 'viewer' | 'editor' | 'manager', accepted = true) {
  return { ...buildInvitation(userId, `${userId}@mail.com`, role), permissions: buildInvitation(userId, 'a@b.co', role).permissions.map((item) => (item === 'invited' && accepted ? 'accepted' : item)) };
}

function makeEvent(changes: Partial<EventPlan> = {}): EventPlan {
  return {
    id: 'e1',
    userId: 'owner',
    name: 'Wedding',
    team: [],
    tasks: [],
    schedule: [
      { id: 's2', title: 'Dinner', start: '19:00', end: '21:00', type: 'session' },
      { id: 's1', title: 'Setup', start: '08:00', end: '10:00', type: 'setup' },
    ],
    ...changes,
  } as unknown as EventPlan;
}

describe('event-collaboration logic', () => {
  const event = makeEvent({ team: [member('viewer1', 'viewer'), member('editor1', 'editor'), member('manager1', 'manager'), member('waiting', 'editor', false)] });

  it('lets the owner and accepted editors and managers edit, but not viewers or people who did not accept', () => {
    expect(canEdit(event, 'owner')).toBe(true);
    expect(canEdit(event, 'editor1')).toBe(true);
    expect(canEdit(event, 'manager1')).toBe(true);
    expect(canEdit(event, 'viewer1')).toBe(false);
    expect(canEdit(event, 'waiting')).toBe(false);
    expect(canEdit(event, 'stranger')).toBe(false);
  });

  it('lets only the owner and managers manage the team', () => {
    expect(canManageTeam(event, 'owner')).toBe(true);
    expect(canManageTeam(event, 'manager1')).toBe(true);
    expect(canManageTeam(event, 'editor1')).toBe(false);
    expect(canManageTeam(event, 'viewer1')).toBe(false);
  });

  it('shows an event to the owner and to everybody in the team', () => {
    expect(canView(event, 'waiting')).toBe(true);
    expect(canView(event, 'stranger')).toBe(false);
    expect(eventsOfUser([event, makeEvent({ id: 'e2' })], 'owner')).toHaveLength(2);
    expect(eventsOfUser([event, makeEvent({ id: 'e2' })], 'viewer1')).toHaveLength(1);
  });

  it('maps the three roles of the brief to the stored roles and back', () => {
    expect(roleOf(member('a', 'viewer'))).toBe('viewer');
    expect(roleOf(member('a', 'editor'))).toBe('editor');
    expect(roleOf(member('a', 'manager'))).toBe('manager');
    expect(buildInvitation('a', ' A@Mail.com ', 'editor')).toMatchObject({ email: 'a@mail.com', role: 'organizer', permissions: ['invited'] });
  });

  it('changes a role, and the change stays in the saved team', () => {
    const team = withRole(event.team, 'viewer1', 'manager');
    expect(roleOf(team.find((item) => item.userId === 'viewer1')!)).toBe('manager');
    expect(team.find((item) => item.userId === 'viewer1')!.permissions).toContain('accepted');
  });

  it('accepts an invitation and removes a member', () => {
    const accepted = withAccepted(event.team, 'waiting');
    expect(accepted.find((item) => item.userId === 'waiting')!.permissions).toContain('accepted');
    expect(accepted.find((item) => item.userId === 'waiting')!.permissions).not.toContain('invited');
    expect(withoutMember(event.team, 'viewer1').some((item) => item.userId === 'viewer1')).toBe(false);
  });

  it('refuses a bad e-mail, a duplicate and a team that is too big', () => {
    expect(invitationProblem(event, 'not-an-email')).toContain('valid e-mail');
    expect(invitationProblem(event, 'EDITOR1@mail.com')).toContain('already');
    expect(invitationProblem(event, 'new@mail.com')).toBeNull();
    const big = makeEvent({ team: Array.from({ length: 20 }, (_, index) => member(`u${index}`, 'viewer')) });
    expect(invitationProblem(big, 'new@mail.com')).toContain('at most');
  });

  it('writes the invite text with a link to the page where the person accepts', () => {
    const message = inviteMessage(event, 'editor');
    expect(message.title).toContain(event.name);
    expect(message.body).toContain('editor');
    expect(message.link).toBe('/modules/event-collaboration?event=e1');
  });

  it('numbers tasks, builds them and filters by assignee', () => {
    expect(newTaskId([])).toBe('task-1');
    const first = buildTask([], ' Book DJ ', 'editor1', '2030-01-01');
    const second = buildTask([first], 'Flowers', '', '');
    expect(second.id).toBe('task-2');
    expect(second.assigneeUserId).toBeUndefined();
    expect(filterTasks([first, second], 'editor1')).toEqual([first]);
    expect(filterTasks([first, second], 'nobody')).toEqual([second]);
    expect(filterTasks([first, second], 'all')).toHaveLength(2);
  });

  it('sorts the schedule by start time', () => {
    expect(sortedSchedule(event).map((item) => item.id)).toEqual(['s1', 's2']);
  });
});

interface Setup {
  user?: string;
  event?: EventPlan;
  usersFound?: Array<Partial<User>>;
  updateFails?: boolean;
  notificationFails?: boolean;
  eventsResult?: unknown;
}

async function createPage(setup: Setup = {}) {
  const event = setup.event ?? makeEvent();
  const update = vi.fn().mockImplementation(() => (setup.updateFails ? throwError(() => new Error('offline')) : of({})));
  const notify = vi.fn().mockResolvedValue(!setup.notificationFails);
  TestBed.configureTestingModule({
    providers: [
      { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => null } } } },
      { provide: AuthService, useValue: { whenReady: () => Promise.resolve(), profile: () => ({ id: setup.user ?? 'owner' }) } },
      { provide: EventsRepository, useValue: { list: () => setup.eventsResult ?? of([event]), update } },
      { provide: UsersRepository, useValue: { list: () => of(setup.usersFound ?? [{ id: 'u9', email: 'new@mail.com' }]) } },
      { provide: NotificationService, useValue: { notify } },
    ],
  });
  const fixture = TestBed.createComponent(EventCollaborationPage);
  await fixture.whenStable();
  fixture.detectChanges();
  return { fixture, page: fixture.componentInstance, update, notify, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
}

describe('EventCollaborationPage', () => {
  it('shows the empty state when the user has no event', async () => {
    const { text } = await createPage({ user: 'stranger' });
    expect(text()).toContain('No events yet');
  });

  it('shows the error state when loading fails', async () => {
    const { text } = await createPage({ eventsResult: throwError(() => new Error('offline')) });
    expect(text()).toContain('We could not load your events.');
  });

  it('always shows the note that the roles are not real security', async () => {
    const { text } = await createPage();
    expect(text()).toContain('Real security needs a server');
  });

  it('does not invite with a wrong e-mail', async () => {
    const { page, update } = await createPage();
    page.inviteForm.controls.email.setValue('wrong');
    await page.invite();
    expect(update).not.toHaveBeenCalled();
    expect(page.inviteForm.controls.email.touched).toBe(true);
  });

  it('invites a registered user, saves the team and notifies the invited person', async () => {
    const { page, update, notify } = await createPage();
    page.inviteForm.controls.email.setValue('new@mail.com');
    page.inviteForm.controls.role.setValue('manager');
    await page.invite();
    const team = (update.mock.calls[0][1] as Pick<EventPlan, 'team'>).team;
    expect(team[0]).toMatchObject({ userId: 'u9', email: 'new@mail.com' });
    expect(team[0].permissions).toContain('invited');
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith('u9', 'system', expect.stringContaining('You were invited to'), expect.stringContaining('manager'), '/modules/event-collaboration?event=e1');
    expect(page.notice()).toContain('was invited');
  });

  it('says so when nobody has this e-mail', async () => {
    const { page, update, notify } = await createPage({ usersFound: [] });
    page.inviteForm.controls.email.setValue('ghost@mail.com');
    await page.invite();
    expect(update).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
    expect(page.problem()).toContain('no account');
  });

  it('keeps the invitation even when the notification fails', async () => {
    const { page, update } = await createPage({ notificationFails: true });
    page.inviteForm.controls.email.setValue('new@mail.com');
    await page.invite();
    expect(update).toHaveBeenCalledTimes(1);
    expect(page.notice()).toContain('was invited');
  });

  it('shows an error when saving fails', async () => {
    const { page, notify } = await createPage({ updateFails: true });
    page.inviteForm.controls.email.setValue('new@mail.com');
    await page.invite();
    expect(notify).not.toHaveBeenCalled();
    expect(page.problem()).toContain('We could not save the change.');
  });

  it('changes a role and removes a member after the confirmation', async () => {
    const team = [member('editor1', 'editor')];
    const { page, update } = await createPage({ event: makeEvent({ team }) });
    await page.changeRole(team[0], 'manager');
    expect(roleOf((update.mock.calls[0][1] as Pick<EventPlan, 'team'>).team[0])).toBe('manager');

    page.memberToRemove.set(team[0]);
    expect(update).toHaveBeenCalledTimes(1);
    await page.confirmRemove();
    expect((update.mock.calls[1][1] as Pick<EventPlan, 'team'>).team).toEqual([]);
  });

  it('does not let an editor change the team', async () => {
    const team = [member('editor1', 'editor'), member('viewer1', 'viewer')];
    const { page, update } = await createPage({ user: 'editor1', event: makeEvent({ team }) });
    await page.changeRole(team[1], 'manager');
    page.inviteForm.controls.email.setValue('new@mail.com');
    await page.invite();
    expect(update).not.toHaveBeenCalled();
  });

  it('lets an invited person accept', async () => {
    const team = [member('waiting', 'editor', false)];
    const { page, update } = await createPage({ user: 'waiting', event: makeEvent({ team }) });
    expect(page.myInvitation()).not.toBeNull();
    await page.acceptInvitation();
    expect((update.mock.calls[0][1] as Pick<EventPlan, 'team'>).team[0].permissions).toContain('accepted');
  });

  it('adds a task only with a valid title and an accepted assignee', async () => {
    const team = [member('editor1', 'editor')];
    const { page, update } = await createPage({ event: makeEvent({ team }) });
    page.taskForm.controls.title.setValue('ab');
    await page.addTask();
    expect(update).not.toHaveBeenCalled();

    page.taskForm.setValue({ title: 'Book the DJ', assignee: 'stranger', dueDate: '' });
    await page.addTask();
    expect(update).not.toHaveBeenCalled();
    expect(page.problem()).toContain('not in the team');

    page.taskForm.setValue({ title: 'Book the DJ', assignee: 'editor1', dueDate: '2999-01-01' });
    await page.addTask();
    expect((update.mock.calls[0][1] as Pick<EventPlan, 'tasks'>).tasks[0]).toMatchObject({ title: 'Book the DJ', assigneeUserId: 'editor1', done: false });
  });

  it('rejects a due date in the past', async () => {
    const { page, update } = await createPage();
    page.taskForm.setValue({ title: 'Book the DJ', assignee: '', dueDate: '2000-01-01' });
    await page.addTask();
    expect(update).not.toHaveBeenCalled();
  });

  it('does not let a viewer change tasks', async () => {
    const team = [member('viewer1', 'viewer')];
    const tasks = [{ id: 'task-1', title: 'Flowers', done: false }];
    const { page, update } = await createPage({ user: 'viewer1', event: makeEvent({ team, tasks }) });
    await page.toggleTask('task-1', true);
    page.taskForm.setValue({ title: 'Book the DJ', assignee: '', dueDate: '' });
    await page.addTask();
    expect(update).not.toHaveBeenCalled();
    expect(page.editAllowed()).toBe(false);
  });

  it('marks a task as done and filters tasks by assignee', async () => {
    const tasks = [
      { id: 'task-1', title: 'Flowers', done: false, assigneeUserId: 'owner' },
      { id: 'task-2', title: 'Music', done: false },
    ];
    const { page, update } = await createPage({ event: makeEvent({ tasks }) });
    await page.toggleTask('task-1', true);
    expect((update.mock.calls[0][1] as Pick<EventPlan, 'tasks'>).tasks[0].done).toBe(true);
    page.assigneeFilter.set('nobody');
    expect(page.visibleTasks().map((task) => task.id)).toEqual(['task-2']);
  });
});
