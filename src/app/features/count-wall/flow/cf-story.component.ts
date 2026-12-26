import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { CfIconComponent } from './cf-icon.component';
import { CfLiveComponent } from './cf-live.component';
import { CfTPipe } from './cf-t.pipe';
import type { CfWalk } from './cf-walk';

@Component({
  selector: 'header[cfStory]',
  imports: [CfIconComponent, CfLiveComponent, CfTPipe],
  host: { class: 'cf-story', '[class.held]': 'walk().paused() || walk().held()' },
  template: `<ol class="cf-prog" aria-hidden="true">@for (c of segs(); track $index) {<li [class]="c"><i [style.--seg-ms]="walk().segs().ms + 'ms'"></i></li>}</ol>
    <div class="cf-story-row">
      <span cfLive></span>
      <b class="cf-story-at">{{ 'cfWalk' | cfT }} · {{ here() }}</b>
      <button type="button" class="cf-btn icon" [attr.aria-label]="(walk().paused() ? 'cfResume' : 'cfPause') | cfT" [attr.aria-pressed]="walk().paused()" (click)="walk().toggle()"><svg [cfIcon]="walk().paused() ? 'play' : 'pause'"></svg></button>
      <button type="button" class="cf-btn icon" [attr.aria-label]="'cfWalkStop' | cfT" (click)="walk().stop()"><svg cfIcon="close"></svg></button>
    </div>`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CfStoryComponent {
  readonly walk = input.required<CfWalk>();
  readonly here = input.required<string>();
  protected readonly segs = computed(() => {
    const s = this.walk().segs();
    return Array.from({ length: s.n }, (_, i) => (i < s.at ? 'done' : i === s.at ? 'on' : ''));
  });
}
