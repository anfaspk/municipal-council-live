import { Injectable, signal } from '@angular/core';
import type { PhIconName } from '../../shared/ui/phone/ph-icon.component';

export interface MenuLine {
  id: string;
  icon: PhIconName;
  label: string;
  sub?: string;
  go: () => void;
}

@Injectable({ providedIn: 'root' })
export class MenuLines {
  private readonly _lines = signal<readonly MenuLine[]>([]);
  private readonly _link = signal<{ title: string; url: string } | null>(null);
  readonly lines = this._lines.asReadonly();
  readonly link = this._link.asReadonly();
  private owner: object | null = null;

  offer(owner: object, lines: readonly MenuLine[], link: { title: string; url: string } | null) {
    this.owner = owner;
    this._lines.set(lines);
    this._link.set(link);
  }
  withdraw(owner: object): void {
    if (this.owner !== owner) return;
    this.owner = null;
    this._lines.set([]);
    this._link.set(null);
  }
}
