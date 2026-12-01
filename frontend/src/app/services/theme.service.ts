import { Injectable, signal, effect } from '@angular/core';

export type ThemeId = 'default' | 'old-newspaper' | 'nyt' | 'dynamic';
export type AccessibilityFilter = 'normal' | 'blue-light' | 'deuteranopia' | 'protanopia' | 'tritanopia' | 'high-contrast';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  theme = signal<ThemeId>((localStorage.getItem('coreletter_theme') as ThemeId) || 'default');
  isDark = signal<boolean>(localStorage.getItem('coreletter_dark') === 'true');
  accessibilityFilter = signal<AccessibilityFilter>((localStorage.getItem('coreletter_a11y') as AccessibilityFilter) || 'normal');

  constructor() {
    effect(() => {
      const t = this.theme();
      const dark = this.isDark();
      const a11y = this.accessibilityFilter();

      localStorage.setItem('coreletter_theme', t);
      localStorage.setItem('coreletter_dark', String(dark));
      localStorage.setItem('coreletter_a11y', a11y);

      const root = document.documentElement;
      root.setAttribute('data-theme', t);

      if (dark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }

      // Remove previous a11y classes
      root.classList.remove('filter-blue-light', 'filter-deuteranopia', 'filter-protanopia', 'filter-tritanopia', 'filter-high-contrast');
      if (a11y !== 'normal') {
        root.classList.add(`filter-${a11y}`);
      }
    });
  }

  setTheme(t: ThemeId) {
    this.theme.set(t);
  }

  toggleDark() {
    this.isDark.update(d => !d);
  }

  setAccessibility(filter: AccessibilityFilter) {
    this.accessibilityFilter.set(filter);
  }
}
