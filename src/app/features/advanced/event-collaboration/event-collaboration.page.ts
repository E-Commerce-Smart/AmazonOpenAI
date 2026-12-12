// Module #26   |   Owner: Alaa   |   URL: /modules/event-collaboration
// A team per event: invite people by e-mail, change roles, give out tasks and see the shared schedule.
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { futureDate } from '@core/validation/validators';
import type { EventPlan } from '@data/models/event-plan.model';
import { EventsRepository } from '@data/repositories/events.repository';
import { NotificationService } from '@core/notifications';
import { UsersRepository } from '@data/repositories/users.repository';
import { ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent } from '@shared/ui';
import {
  FOOTER_NOTE,
  MIN_TASK_TITLE_LENGTH,
  ROLES,
  assignableIds,
  buildInvitation,
  buildTask,
  canEdit,
  canManageTeam,
  eventsOfUser,
  filterTasks,
  invitationProblem,
  inviteMessage,
  isAccepted,
  isEmail,
  roleOf,
  sortedSchedule,
  withAccepted,
  withRole,
  withTaskDone,
  withoutMember,
  type Role,
  type TeamMember,
} from './event-collaboration.logic';

const LOAD_ERROR = 'We could not load your events. Please try again.';
const SAVE_ERROR = 'We could not save the change. Please try again.';

@Component({
  selector: 'app-event-collaboration-page',
  imports: [ReactiveFormsModule, ConfirmDialogComponent, DataStateComponent, FormFieldComponent, PageHeaderComponent, StatusBadgeComponent],
  template: `
    <section class="page">
      <app-page-header title="Event team" subtitle="Invite people, share the work and follow the schedule." />

      @if (notice()) { <p class="ok" role="status">{{ notice() }}</p> }
      @if (problem()) { <p class="problem" role="alert">{{ problem() }}</p> }

      <app-data-state
        [loading]="isLoading()"
        [error]="loadError()"
        [empty]="events().length === 0"
        emptyTitle="No events yet"
        emptyMessage="Create an event, or ask the owner of an event to invite you."
        (retry)="load()"
      >
        <label class="picker">Event
          <select [value]="selectedId()" (change)="chooseEvent($any($event.target).value)">
            @for (event of events(); track event.id) { <option [value]="event.id">{{ event.name }}</option> }
          </select>
        </label>

        @if (event(); as current) {
          @if (myInvitation(); as invitation) {
            <div class="panel invite-banner">
              <p>You were invited to this event as <strong>{{ roleName(invitation) }}</strong>.</p>
              <button type="button" class="primary" [disabled]="isSaving()" (click)="acceptInvitation()">Accept invitation</button>
            </div>
          }

          <div class="panel">
            <h2>Team</h2>
            <ul class="people">
              <li><strong>{{ current.userId === userId() ? 'You' : 'Owner' }}</strong> <span class="muted">owner</span></li>
              @for (member of current.team ?? []; track member.userId) {
                <li>
                  <span>{{ member.email }}</span>
                  <app-status-badge [status]="isAccepted(member) ? 'accepted' : 'invited'" />
                  @if (manageAllowed()) {
                    <select [value]="roleName(member)" (change)="changeRole(member, $any($event.target).value)" [attr.aria-label]="'Role of ' + member.email">
                      @for (role of roles; track role) { <option [value]="role">{{ role }}</option> }
                    </select>
                    <button type="button" (click)="memberToRemove.set(member)">Remove</button>
                  } @else {
                    <span class="muted">{{ roleName(member) }}</span>
                  }
                </li>
              }
            </ul>

            @if (manageAllowed()) {
              <form class="inline-form" [formGroup]="inviteForm" (ngSubmit)="invite()" novalidate>
                <app-form-field label="Invite by e-mail" [control]="inviteForm.controls.email" [required]="true">
                  <input type="email" [formControl]="inviteForm.controls.email" autocomplete="off" />
                </app-form-field>
                <app-form-field label="Role" [control]="inviteForm.controls.role">
                  <select [formControl]="inviteForm.controls.role">
                    @for (role of roles; track role) { <option [value]="role">{{ role }}</option> }
                  </select>
                </app-form-field>
                <button type="submit" class="primary" [disabled]="isSaving()">Invite</button>
              </form>
            }
          </div>

          <div class="panel">
            <h2>Tasks</h2>
            <label>Show tasks of
              <select [value]="assigneeFilter()" (change)="assigneeFilter.set($any($event.target).value)">
                <option value="all">Everybody</option>
                <option value="nobody">Nobody yet</option>
                @for (person of people(); track person.id) { <option [value]="person.id">{{ person.label }}</option> }
              </select>
            </label>
            <ul class="tasks">
              @for (task of visibleTasks(); track task.id) {
                <li>
                  <label>
                    <input type="checkbox" [checked]="task.done" [disabled]="!editAllowed() || isSaving()" (change)="toggleTask(task.id, $any($event.target).checked)" />
                    <span [class.done]="task.done">{{ task.title }}</span>
                  </label>
                  <span class="muted">{{ personLabel(task.assigneeUserId) }}@if (task.dueDate) { · due {{ task.dueDate }} }</span>
                </li>
              } @empty {
                <li class="muted">No tasks here.</li>
              }
            </ul>

            @if (editAllowed()) {
              <form class="inline-form" [formGroup]="taskForm" (ngSubmit)="addTask()" novalidate>
                <app-form-field label="New task" [control]="taskForm.controls.title" [required]="true">
                  <input type="text" [formControl]="taskForm.controls.title" />
                </app-form-field>
                <app-form-field label="Assign to" [control]="taskForm.controls.assignee">
                  <select [formControl]="taskForm.controls.assignee">
                    <option value="">Nobody yet</option>
                    @for (person of people(); track person.id) { <option [value]="person.id">{{ person.label }}</option> }
                  </select>
                </app-form-field>
                <app-form-field label="Due date" [control]="taskForm.controls.dueDate">
                  <input type="date" [formControl]="taskForm.controls.dueDate" />
                </app-form-field>
                <button type="submit" class="primary" [disabled]="isSaving()">Add task</button>
              </form>
            } @else {
              <p class="muted">Viewers can read the tasks but not change them.</p>
            }
          </div>

          <div class="panel">
            <h2>Shared schedule</h2>
            <ul class="tasks">
              @for (item of schedule(); track item.id) {
                <li><strong>{{ item.start }}–{{ item.end }}</strong> {{ item.title }}@if (item.speaker) { <span class="muted"> · {{ item.speaker }}</span> }</li>
              } @empty {
                <li class="muted">The schedule of this event is empty.</li>
              }
            </ul>
          </div>
        }
      </app-data-state>

      <p class="muted footer">{{ footerNote }}</p>

      <app-confirm-dialog
        [open]="memberToRemove() !== null"
        title="Remove this person?"
        [message]="(memberToRemove()?.email ?? '') + ' will no longer see this event team.'"
        confirmLabel="Remove"
        (confirmed)="confirmRemove()"
        (cancelled)="memberToRemove.set(null)"
      />
    </section>
  `,
  styles: `
    .page { max-width: 54rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .panel { border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); padding: var(--space-4); margin-block-end: var(--space-4); }
    .panel h2 { margin: 0 0 var(--space-2); font-size: var(--fs-xl); }
    button { border-radius: var(--radius-pill); font-weight: 600; padding: 0.45rem 1.1rem; }
    .invite-banner { background: var(--c-accent-soft); display: flex; flex-wrap: wrap; gap: var(--space-3); align-items: center; }
    .picker { display: block; margin-block-end: var(--space-3); }
    ul { list-style: none; padding: 0; }
    li { display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center; margin-block-end: var(--space-2); }
    /* each list row looks like a small card */
    li { padding: var(--space-2) var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-bg); }
    .inline-form { display: flex; flex-wrap: wrap; gap: var(--space-3); align-items: flex-end; margin-block-start: var(--space-3); }
    .done { text-decoration: line-through; color: var(--c-muted); }
    .muted { color: var(--c-muted); font-size: var(--fs-md); }
    .ok { color: var(--c-success); }
    .problem { color: var(--c-danger); }
    .footer { margin-block-start: var(--space-4); }
    .primary { background: var(--c-accent); color: var(--c-on-accent); border-color: transparent; }
  `,
})
export class EventCollaborationPage {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly eventsRepository = inject(EventsRepository);
  private readonly usersRepository = inject(UsersRepository);
  private readonly notifications = inject(NotificationService);

  readonly roles = ROLES;
  readonly footerNote = FOOTER_NOTE;
  readonly isAccepted = isAccepted;

  readonly events = signal<EventPlan[]>([]);
  readonly selectedId = signal('');
  readonly isLoading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly isSaving = signal(false);
  readonly notice = signal<string | null>(null);
  readonly problem = signal<string | null>(null);
  readonly assigneeFilter = signal('all');
  readonly memberToRemove = signal<TeamMember | null>(null);

  readonly inviteForm = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    role: new FormControl<Role>('editor', { nonNullable: true }),
  });
  readonly taskForm = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(MIN_TASK_TITLE_LENGTH), Validators.maxLength(120)] }),
    assignee: new FormControl('', { nonNullable: true }),
    dueDate: new FormControl('', { nonNullable: true, validators: [futureDate] }),
  });

  readonly userId = computed(() => this.auth.profile()?.id ?? '');
  readonly event = computed(() => this.events().find((item) => item.id === this.selectedId()) ?? null);
  readonly editAllowed = computed(() => this.check(canEdit));
  readonly manageAllowed = computed(() => this.check(canManageTeam));
  readonly schedule = computed(() => (this.event() ? sortedSchedule(this.event() as EventPlan) : []));
  readonly visibleTasks = computed(() => filterTasks(this.event()?.tasks ?? [], this.assigneeFilter()));
  readonly myInvitation = computed(() => (this.event()?.team ?? []).find((member) => member.userId === this.userId() && !isAccepted(member)) ?? null);

  /** The people a task can be given to, with the text that is shown. */
  readonly people = computed(() => {
    const event = this.event();
    if (!event) return [];
    return assignableIds(event).map((id) => ({ id, label: this.personLabel(id) }));
  });

  constructor() {
    void this.load();
  }

  roleName(member: TeamMember): Role {
    return roleOf(member);
  }

  personLabel(userId: string | undefined): string {
    const event = this.event();
    if (!userId || !event) return 'Nobody yet';
    if (userId === this.userId()) return 'You';
    if (userId === event.userId) return 'Owner';
    return (event.team ?? []).find((member) => member.userId === userId)?.email ?? 'Unknown person';
  }

  async load(): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await this.auth.whenReady();
      const userId = this.userId();
      const all = userId ? ((await firstValueFrom(this.eventsRepository.list())) ?? []) : [];
      const mine = eventsOfUser(all, userId);
      this.events.set(mine);
      const fromLink = this.route.snapshot.queryParamMap.get('event');
      this.selectedId.set(mine.find((item) => item.id === fromLink)?.id ?? mine[0]?.id ?? '');
    } catch {
      this.loadError.set(LOAD_ERROR);
    } finally {
      this.isLoading.set(false);
    }
  }

  chooseEvent(eventId: string): void {
    this.selectedId.set(eventId);
    this.assigneeFilter.set('all');
    this.notice.set(null);
    this.problem.set(null);
  }

  // ---------------------------------------------------------------- team

  async invite(): Promise<void> {
    const event = this.event();
    if (!event || !canManageTeam(event, this.userId())) return;
    if (this.inviteForm.invalid || !isEmail(this.inviteForm.controls.email.value)) {
      this.inviteForm.markAllAsTouched();
      return;
    }
    const email = this.inviteForm.controls.email.value;
    const role = this.inviteForm.controls.role.value;
    const reason = invitationProblem(event, email);
    if (reason) {
      this.problem.set(reason);
      return;
    }

    this.begin();
    try {
      const matches = (await firstValueFrom(this.usersRepository.list({ email: email.trim().toLowerCase() }))) ?? [];
      const invitedUser = matches.find((user) => user.email.toLowerCase() === email.trim().toLowerCase());
      if (!invitedUser) {
        this.problem.set('There is no account with this e-mail. Ask the person to register first.');
        return;
      }
      const team = [...(event.team ?? []), buildInvitation(invitedUser.id, email, role)];
      await this.saveEvent(event, { team });
      // The invitation is already saved; if the notification fails the person can still accept when they open the page.
      if (invitedUser.id !== this.userId()) {
        const message = inviteMessage(event, role);
        await this.notifications.notify(invitedUser.id, 'system', message.title, message.body, message.link);
      }
      this.inviteForm.reset({ email: '', role: 'editor' });
      this.notice.set(`${email.trim()} was invited.`);
    } catch {
      this.problem.set(SAVE_ERROR);
    } finally {
      this.isSaving.set(false);
    }
  }

  async changeRole(member: TeamMember, role: Role): Promise<void> {
    const event = this.event();
    if (!event || !canManageTeam(event, this.userId()) || !ROLES.includes(role)) return;
    await this.change(event, { team: withRole(event.team ?? [], member.userId, role) }, `The role of ${member.email} is now ${role}.`);
  }

  async confirmRemove(): Promise<void> {
    const member = this.memberToRemove();
    const event = this.event();
    this.memberToRemove.set(null);
    if (!member || !event || !canManageTeam(event, this.userId())) return;
    await this.change(event, { team: withoutMember(event.team ?? [], member.userId) }, `${member.email} was removed.`);
  }

  async acceptInvitation(): Promise<void> {
    const event = this.event();
    if (!event || !this.myInvitation()) return;
    await this.change(event, { team: withAccepted(event.team ?? [], this.userId()) }, 'You joined the team.');
  }

  // ---------------------------------------------------------------- tasks

  async addTask(): Promise<void> {
    const event = this.event();
    if (!event || !canEdit(event, this.userId())) return;
    if (this.taskForm.invalid) {
      this.taskForm.markAllAsTouched();
      return;
    }
    const { title, assignee, dueDate } = this.taskForm.getRawValue();
    if (assignee && !assignableIds(event).includes(assignee)) {
      this.problem.set('This person is not in the team (or has not accepted yet).');
      return;
    }
    const tasks = [...(event.tasks ?? []), buildTask(event.tasks ?? [], title, assignee, dueDate)];
    await this.change(event, { tasks }, 'The task was added.');
    this.taskForm.reset({ title: '', assignee: '', dueDate: '' });
  }

  async toggleTask(taskId: string, done: boolean): Promise<void> {
    const event = this.event();
    if (!event || !canEdit(event, this.userId())) return;
    await this.change(event, { tasks: withTaskDone(event.tasks ?? [], taskId, done) }, done ? 'Task done.' : 'Task opened again.');
  }

  // ---------------------------------------------------------------- helpers

  private check(rule: (event: EventPlan, userId: string) => boolean): boolean {
    const event = this.event();
    return event !== null && rule(event, this.userId());
  }

  private begin(): void {
    this.isSaving.set(true);
    this.notice.set(null);
    this.problem.set(null);
  }

  private async change(event: EventPlan, changes: Partial<EventPlan>, message: string): Promise<void> {
    this.begin();
    try {
      await this.saveEvent(event, changes);
      this.notice.set(message);
    } catch {
      this.problem.set(SAVE_ERROR);
    } finally {
      this.isSaving.set(false);
    }
  }

  private async saveEvent(event: EventPlan, changes: Partial<EventPlan>): Promise<void> {
    await firstValueFrom(this.eventsRepository.update(event.id, changes));
    this.events.update((list) => list.map((item) => (item.id === event.id ? { ...item, ...changes } : item)));
  }
}
