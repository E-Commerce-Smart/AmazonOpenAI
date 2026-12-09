// OWNER: Wadea (wadea) — a simple chat box for the chat-like AI features (shopping assistant, customer support...).
//
//   <app-ai-chat-box [messages]="messages()" [busy]="busy()" [error]="error()" (sendMessage)="ask($event)" />
//
// The feature keeps the list of messages and calls AiGateway when (sendMessage) fires.
import { Component, input, output } from '@angular/core';

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

@Component({
  selector: 'app-ai-chat-box',
  template: `
    <div class="messages" role="log" aria-live="polite">
      @for (message of messages(); track $index) {
        <p [class]="message.role"><strong>{{ message.role === 'user' ? 'You' : 'AI' }}:</strong> {{ message.text }}</p>
      }
      @if (busy()) { <p class="assistant" role="status">The AI is thinking…</p> }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    </div>
    <form (submit)="submit($event, box)">
      <label class="visually-hidden" for="ai-chat-input">Your message</label>
      <textarea id="ai-chat-input" #box rows="2" [placeholder]="placeholder()"></textarea>
      <button type="submit" [disabled]="busy()">Send</button>
    </form>
  `,
  styles: `
    .messages { display: grid; gap: var(--space-2); margin-block-end: var(--space-3); }
    .user { text-align: end; }
    .error { color: var(--c-danger); }
    form { display: flex; gap: var(--space-2); }
    textarea { flex: 1; }
    .visually-hidden { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
  `,
})
export class AiChatBoxComponent {
  readonly messages = input<ChatMessage[]>([]);
  readonly busy = input(false);
  readonly error = input('');
  readonly placeholder = input('Ask something…');
  readonly sendMessage = output<string>();

  protected submit(event: Event, box: HTMLTextAreaElement): void {
    event.preventDefault();
    const text = box.value.trim();
    if (text.length === 0) return;
    this.sendMessage.emit(text);
    box.value = '';
  }
}
