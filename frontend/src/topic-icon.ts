import { Component, computed, input } from '@angular/core';
import { newsVisual } from './news-visual';

/**
 * Ícone de tema compacto e decorativo (substitui a ilustração grande dos cards).
 * - Desenhado em grade 24x24 com traço fino (currentColor): continua nítido em qualquer tema e no modo escuro.
 * - Cores vêm das variáveis do tema (--accent, --surface), então Padrão, Jornal, Editorial e Streaming funcionam sem CSS extra.
 * - É decorativo (aria-hidden): o nome do tema já aparece em texto ao lado, então leitores de tela não leem duas vezes.
 */
@Component({
  selector: 'app-topic-icon',
  standalone: true,
  template: `
    <span class="chip" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" focusable="false">
        @switch (key()) {
          @case ('esportes') {
            <circle cx="12" cy="12" r="9"/><path d="m12 7 5 4-2 6H9l-2-6zM12 3v4M3.5 9 7 11M6 19l3-2M18 19l-3-2M20.5 9 17 11"/>
          }
          @case ('ia') {
            <rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/>
            <path d="M9 2v2M15 2v2M9 20v2M15 20v2M2 9h2M2 15h2M20 9h2M20 15h2"/>
          }
          @case ('tecnologia') {
            <rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20M9.5 8 7.5 10l2 2M14.5 8l2 2-2 2"/>
          }
          @case ('ciencia') {
            <path d="M9 3h6M10 3v6l-5.5 10a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3M7.5 15h9"/>
          }
          @case ('espaco') {
            <circle cx="12" cy="12" r="5"/><ellipse cx="12" cy="12" rx="10" ry="3.5" transform="rotate(-24 12 12)"/>
          }
          @case ('economia') {
            <path d="M4 20h16M7 17v-4M12 17V8M17 17v-7M5 8l5-3 4 2 5-4"/>
          }
          @case ('curiosidades') {
            <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>
          }
          @case ('brasil-e-mundo') {
            <circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>
          }
          @default {
            <rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>
          }
        }
      </svg>
    </span>
  `,
  styles: [`
    :host { display: inline-flex; flex: 0 0 auto; }
    .chip {
      display: inline-grid; place-items: center;
      width: 2rem; height: 2rem;
      color: var(--accent);
      background: color-mix(in srgb, var(--accent) 12%, var(--surface));
      border: 1px solid color-mix(in srgb, var(--accent) 22%, var(--line));
      border-radius: var(--radius-s, .5rem);
    }
    svg { width: 1.125rem; height: 1.125rem; display: block; }
  `],
})
export class TopicIcon {
  topic = input<string | null | undefined>('');
  key = computed(() => newsVisual(this.topic()).key);
}
