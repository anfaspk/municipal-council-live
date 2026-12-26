import type { Type } from '@angular/core';

export const loadKit: (() => Promise<Type<unknown>>) | null = () =>
  new URLSearchParams(location.search).get('kit') === 'phone'
    ? import('./shared/ui/kit/kit-phone.component').then((m) => m.KitPhoneComponent)
    : import('./shared/ui/kit/kit.component').then((m) => m.KitComponent);
