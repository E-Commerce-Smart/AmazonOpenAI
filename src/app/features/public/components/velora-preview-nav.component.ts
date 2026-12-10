import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-velora-preview-nav',
  imports: [RouterLink],
  template: `
    <nav class="preview-nav" aria-label="VELORA navigation preview">
      <a class="brand" routerLink="/" aria-label="VELORA home">
        <svg viewBox="0 0 92 76" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="velora-nav-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#ffe2a0" />
              <stop offset="0.52" stop-color="#e5b45f" />
              <stop offset="1" stop-color="#b97e39" />
            </linearGradient>
          </defs>
          <path d="M4 5h20l24 42L70 5h18L56 67c-4 8-14 8-18 0L4 5Z" fill="url(#velora-nav-gold)" />
          <path d="M27 5h19l23 35-11 18L27 5Z" fill="#1a141a" opacity=".94" />
          <path d="M27 5h18l17 27-10 17L27 5Z" fill="url(#velora-nav-gold)" />
        </svg>
        <span>VELORA</span>
      </a>

      <div class="links">
        <a routerLink="/" class="active">Home</a>
        <a routerLink="/products">Products</a>
        <a routerLink="/services">Services</a>
        <a routerLink="/venues">Venues</a>
        <a routerLink="/companies">Companies</a>
      </div>

      <div class="actions">
        <a class="login" routerLink="/auth/login">Log in</a>
        <a class="signup" routerLink="/auth/register">Sign up <span aria-hidden="true">↗</span></a>
      </div>
    </nav>
  `,
  styleUrl: './velora-preview-nav.component.scss',
})
export class VeloraPreviewNav {}
