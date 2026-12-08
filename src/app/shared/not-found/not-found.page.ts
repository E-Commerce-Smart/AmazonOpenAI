// OWNER: Wadea (wadea)
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  template: `<section style="text-align: center; padding: 4rem 1rem"><h1>Page not found</h1><p><a routerLink="/">Back to home</a></p></section>`,
})
export class NotFoundPage {}
