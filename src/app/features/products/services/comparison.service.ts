import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ComparisonService {
  private readonly selection = signal<string[]>(this.read());
  readonly ids = this.selection.asReadonly();

  toggle(id: string): boolean {
    const ids = this.ids();
    if (ids.includes(id)) this.save(ids.filter((value) => value !== id));
    else if (ids.length < 4) this.save([...ids, id]);
    else return false;
    return true;
  }

  clear() {
    this.save([]);
  }

  private read(): string[] {
    try {
      const value: unknown = JSON.parse(localStorage.getItem('marketplace-comparison') ?? '[]');
      return Array.isArray(value)
        ? [...new Set(value.filter((id): id is string => typeof id === 'string'))].slice(0, 4)
        : [];
    } catch {
      return [];
    }
  }

  private save(ids: string[]) {
    this.selection.set(ids);
    try {
      localStorage.setItem('marketplace-comparison', JSON.stringify(ids));
    } catch {
      /* Keep this session's picks. */
    }
  }
}
