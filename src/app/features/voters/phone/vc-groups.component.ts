import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { fmt, name } from '../../../domain/format';
import type { VtList } from '../../../domain/voters/voters';
import type { VtSex } from '../../../domain/voters/voters-view';
import { LiveKDirective, LiveTextDirective } from '../../../shared/motion/live.directive';
import { GlyphComponent } from '../../../shared/ui/glyph.component';
import { PhIconComponent } from '../../../shared/ui/phone/ph-icon.component';
import { VcTPipe } from '../vc-t.pipe';
import { shareOf, type VcCategory } from '../voters.model';

@Component({
  selector: 'section[vcGroups]',
  imports: [GlyphComponent, LiveKDirective, LiveTextDirective, PhIconComponent, VcTPipe],
  host: { class: 'vc-gl' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h2>{{ (list() === 'work' ? 'vcByWork' : 'vcByEdu') | vcT }}</h2>
    <div class="vc-seg" role="group" [attr.aria-label]="'vcSex' | vcT">@for (s of sexes; track s.key) {<button type="button" [class]="'vc-seg-b ' + s.key" [attr.aria-pressed]="sex() === s.key" (click)="sexChange.emit(s.key)">@if (s.key === 'all') {<svg mjPhIcon="people"></svg>} @else {<span [mjGlyph]="s.key"></span>}{{ s.label | vcT }}</button>}</div>
    <ol [class]="sex()">@for (r of rows(); track r.id) {<li><button type="button" class="vc-gl-b" [attr.aria-pressed]="r.id === lit()" (click)="pick.emit(r.id)"><span>{{ r.name }}</span><b [attr.data-fig]="'vc.' + list() + '.' + r.id" [mjLive]="r.votes" liveIntro></b><small [mjLive]="r.share" liveIntro></small><i aria-hidden="true" [mjLiveK]="r.part" liveIntro></i></button></li>}</ol>`,
})
export class VcGroupsComponent {
  readonly cat = input.required<VcCategory>();
  readonly list = input.required<VtList>();
  readonly sex = input.required<VtSex>();
  readonly lit = input<number | null>(null);
  readonly sexChange = output<VtSex>();
  readonly pick = output<number>();
  protected readonly sexes = [
    { key: 'all', label: 'vcAll' },
    { key: 'm', label: 'vcMen' },
    { key: 'f', label: 'vcWomen' },
  ] as const;
  protected readonly rows = computed(() => {
    const c = this.cat();
    return c.groups.map((g) => ({
      id: g.type.id,
      name: name(g.type),
      votes: g.x === null ? '—' : fmt(g.x),
      share: shareOf(g.x, c.total),
      part: g.part ?? 0,
    }));
  });
}
