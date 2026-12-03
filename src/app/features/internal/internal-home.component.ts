import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';
import { HOSTING } from '../../domain/hosting';
import { t } from '../../core/i18n/i18n';
import { dirOf, lang } from '../../domain/locale';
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
  protected readonly title = t('intTitle');
  protected readonly text = t('intText');
}
