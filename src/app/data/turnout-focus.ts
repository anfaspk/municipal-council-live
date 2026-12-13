import { FocusAt, sameFocus } from '../domain/stats/focus-at';
import type { WilayatDetail } from '../domain/stats/place';
import type { Gov } from '../domain/stats/stats';
import { Leaving } from './leaving';
import type { OwnFigures } from './own-figures';
import type { TurnoutPlaces } from './turnout-places';

export class TurnoutFocus {
  at: FocusAt | null = null;
  private readonly leaving = new Leaving<'close'>();

  constructor(
    private readonly places: TurnoutPlaces,
    private readonly own: () => OwnFigures | null,
    private readonly govs: () => Gov[],
    private readonly moved: (at: FocusAt | null) => void,
  ) {}

  set(at: FocusAt | null): void {
    if (!at) {
      if (this.at) this.leaving.go('close', () => this.move(null));
      return;
    }
    this.leaving.stay('close');
    this.move(at);
  }
  private move(at: FocusAt | null): void {
    if (sameFocus(this.at, at)) return;
    this.at = at;
    this.moved(at);
  }

  async read(at: FocusAt, signal: AbortSignal): Promise<boolean> {
    if (at.vil !== undefined) this.places.first();
    return at.vil !== undefined
      ? this.places.loadVillage(at.vil)
      : at.wil !== undefined
        ? this.places.loadWilayat(at.wil)
        : !!(await this.own()?.read(Number(at.gov), signal, this.govs));
  }

  wilayat(wid: number, d: WilayatDetail): void {
    const at = this.at;
    if (at?.wil !== wid) return;
    const row = this.govs()
      .find((g) => g.id === at.gov)
      ?.wils.find((w) => w.id === wid);
    if (row) this.own()?.wilayat(row, d);
  }
}
