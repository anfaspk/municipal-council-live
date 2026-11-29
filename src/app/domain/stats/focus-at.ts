export interface FocusAt {
  readonly gov: string;
  readonly wil?: number | undefined;
  readonly vil?: number | undefined;
}
export const sameFocus = (a: FocusAt | null, b: FocusAt | null): boolean =>
  a === b || (!!a && !!b && a.gov === b.gov && a.wil === b.wil && a.vil === b.vil);
