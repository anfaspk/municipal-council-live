import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';
import { HOSTING } from '../../domain/hosting';
import { dirOf, isRtl, lang } from '../../domain/locale';

/**
 * Placeholder of the internal screen at https://<internal result host>/internal.
 * The front-end team replaces this component (or adds screens in internal.routes.ts).
 * Selector app-root: main.ts bootstraps it as the root component of the page (like the accept page).
 * See INTERNAL_HOSTING_MODE.md.
 */
@Component({
  selector: 'app-root',
  template: `<main class="int-home" [attr.dir]="dir" [attr.lang]="lang" [attr.data-hosting-mode]="mode">
    <h1>{{ title }}</h1>
    <p>{{ text }}</p>
  </main>`,
  styles: `
    .int-home {
      box-sizing: border-box;
      min-height: 100vh;
      min-height: 100dvh;
      display: grid;
      place-content: center;
      gap: 0.75rem;
      padding: 1.5rem;
      text-align: center;
      font-family: var(--font-sans, sans-serif);
      color: var(--ink, #f5f1e8);
      background: var(--canvas-0, #060b1a);
    }
    .int-home h1 {
      margin: 0;
      font-size: 1.75rem;
    }
    .int-home p {
      margin: 0;
      color: var(--ink-muted, #b8c0cc);
    }
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InternalHomeComponent {
  protected readonly dir = dirOf();
  protected readonly lang = lang();
  protected readonly mode = HOSTING.mode;
  protected readonly title = isRtl() ? 'الشاشة الداخلية' : 'Internal screen';
  protected readonly text = isRtl()
    ? 'هذه الشاشة متاحة على الخوادم الداخلية فقط، ومحتواها قيد التطوير.'
    : 'This screen is available on the internal servers only; its content is under development.';
}
