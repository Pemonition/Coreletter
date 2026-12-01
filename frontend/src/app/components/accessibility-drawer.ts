import { Component, EventEmitter, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ThemeService, ThemeId, AccessibilityFilter } from '../services/theme.service';

@Component({
  selector: 'app-accessibility-drawer',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex justify-end transition-opacity animate-fadeIn" (click)="close.emit()">
      <div class="w-full max-w-md h-full bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] p-6 overflow-y-auto shadow-2xl flex flex-col" (click)="$event.stopPropagation()">

        <!-- Header -->
        <div class="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
          <div class="flex items-center gap-3">
            <span class="w-8 h-8 rounded-lg bg-[var(--accent)] text-white flex items-center justify-center font-bold">✨</span>
            <h2 class="text-xl font-bold font-heading text-[var(--text-primary)]">Acessibilidade & Temas</h2>
          </div>
          <button class="p-2 rounded-lg hover:bg-[var(--border-subtle)] text-[var(--text-secondary)]" (click)="close.emit()">
            ✕
          </button>
        </div>

        <!-- Themes Section -->
        <div class="py-6 space-y-4">
          <h3 class="text-sm font-semibold tracking-wider text-[var(--text-secondary)] uppercase">Direção de Arte & Temas</h3>
          <div class="grid grid-cols-2 gap-3">
            @for (t of themes; track t.id) {
              <button
                class="p-4 rounded-xl border text-left transition-all flex flex-col gap-2 relative overflow-hidden"
                [class.border-[var(--accent)]]="themeService.theme() === t.id"
                [class.bg-[var(--border-subtle)]]="themeService.theme() === t.id"
                [class.border-[var(--border-subtle)]]="themeService.theme() !== t.id"
                (click)="themeService.setTheme(t.id)"
              >
                <div class="font-bold text-sm text-[var(--text-primary)]">{{ t.name }}</div>
                <div class="text-xs text-[var(--text-secondary)]">{{ t.desc }}</div>
                @if (themeService.theme() === t.id) {
                  <span class="absolute top-2 right-2 w-2 h-2 rounded-full bg-[var(--accent)]"></span>
                }
              </button>
            }
          </div>
        </div>

        <!-- Light / Dark Mode -->
        <div class="py-4 border-t border-[var(--border-subtle)] flex items-center justify-between">
          <div>
            <div class="font-semibold text-[var(--text-primary)]">Modo Escuro (Dark)</div>
            <div class="text-xs text-[var(--text-secondary)]">Alternar entre claro e escuro</div>
          </div>
          <button
            class="w-12 h-6 rounded-full transition-colors relative p-1"
            [class.bg-[var(--accent)]]="themeService.isDark()"
            [class.bg-zinc-300]="!themeService.isDark()"
            (click)="themeService.toggleDark()"
          >
            <div class="w-4 h-4 rounded-full bg-white transition-transform" [class.translate-x-6]="themeService.isDark()"></div>
          </button>
        </div>

        <!-- Blue Light Filter -->
        <div class="py-4 border-t border-[var(--border-subtle)] flex items-center justify-between">
          <div>
            <div class="font-semibold text-[var(--text-primary)]">Conforto Noturno (Luz Azul)</div>
            <div class="text-xs text-[var(--text-secondary)]">Filtro âmbar suave para leitura noturna</div>
          </div>
          <button
            class="px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all"
            [class.bg-[var(--accent)]]="themeService.accessibilityFilter() === 'blue-light'"
            [class.text-white]="themeService.accessibilityFilter() === 'blue-light'"
            [class.border-[var(--border-subtle)]]="themeService.accessibilityFilter() !== 'blue-light'"
            (click)="toggleBlueLight()"
          >
            {{ themeService.accessibilityFilter() === 'blue-light' ? 'Ativo' : 'Ativar' }}
          </button>
        </div>

        <!-- Color Blindness & Contrast -->
        <div class="py-6 border-t border-[var(--border-subtle)] space-y-3">
          <h3 class="text-sm font-semibold tracking-wider text-[var(--text-secondary)] uppercase">Filtros Visuais & Daltonismo</h3>
          <div class="grid grid-cols-2 gap-2">
            @for (f of filters; track f.id) {
              <button
                class="px-3 py-2.5 rounded-lg text-xs font-medium border text-left transition-all"
                [class.border-[var(--accent)]]="themeService.accessibilityFilter() === f.id"
                [class.bg-[var(--border-subtle)]]="themeService.accessibilityFilter() === f.id"
                [class.border-[var(--border-subtle)]]="themeService.accessibilityFilter() !== f.id"
                (click)="themeService.setAccessibility(f.id)"
              >
                {{ f.name }}
              </button>
            }
          </div>
        </div>

        <!-- Footer -->
        <div class="mt-auto pt-6 border-t border-[var(--border-subtle)] text-center text-xs text-[var(--text-secondary)]">
          Coreletter &bull; Editorial &bull; RN01-RN04 Conformidade
        </div>

      </div>
    </div>
  `
})
export class AccessibilityDrawerComponent {
  themeService = inject(ThemeService);
  @Output() close = new EventEmitter<void>();

  themes: { id: ThemeId; name: string; desc: string }[] = [
    { id: 'default', name: 'Editorial Moderno', desc: 'Off-white e cobalto limpo' },
    { id: 'old-newspaper', name: 'Jornal Antigo', desc: 'Pergaminho e serifas clássicas' },
    { id: 'nyt', name: 'Clássico NYT', desc: 'Alto contraste jornalístico' },
    { id: 'dynamic', name: 'Streaming / Feed', desc: 'Imersivo e moderno' }
  ];

  filters: { id: AccessibilityFilter; name: string }[] = [
    { id: 'normal', name: 'Normal (Padrão)' },
    { id: 'deuteranopia', name: 'Deuteranopia' },
    { id: 'protanopia', name: 'Protanopia' },
    { id: 'tritanopia', name: 'Tritanopia' },
    { id: 'high-contrast', name: 'Alto Contraste' }
  ];

  toggleBlueLight() {
    if (this.themeService.accessibilityFilter() === 'blue-light') {
      this.themeService.setAccessibility('normal');
    } else {
      this.themeService.setAccessibility('blue-light');
    }
  }
}
