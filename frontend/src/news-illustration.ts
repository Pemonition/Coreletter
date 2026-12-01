import { Component, computed, input } from '@angular/core';
import { newsVisual } from './news-visual';

@Component({
  selector: 'app-news-illustration',
  standalone: true,
  template: `
    <figure>
      <svg viewBox="0 0 640 300" role="img" [attr.aria-label]="'Ilustração temática de ' + visual().label + ': ' + title()" focusable="false">
        <rect width="640" height="300" rx="22" fill="var(--surface, #e9f0ec)"/>
        <circle cx="490" cy="85" r="110" fill="currentColor" opacity=".05"/>
        <circle cx="160" cy="255" r="140" fill="currentColor" opacity=".05"/>
        <g fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
          @switch (visual().key) {
            @case ('ia') {
              <rect x="238" y="68" width="164" height="164" rx="26"/>
              <path d="M275 68V42m45 26V42m45 26V42M275 232v26m45-26v26m45-26v26M238 104h-26m26 46h-26m26 46h-26M402 104h26m-26 46h26m-26 46h26"/>
              <circle cx="291" cy="133" r="10"/><circle cx="349" cy="133" r="10"/><path d="M285 181q35 28 70 0"/>
            }
            @case ('tecnologia') {
              <rect x="205" y="62" width="230" height="155" rx="12"/><path d="M180 237h280M287 113l-25 25 25 25m66-50 25 25-25 25m-20-63-25 78"/>
            }
            @case ('ciencia') {
              <path d="M292 48h56m-44 0v82l-70 104q-9 18 13 18h146q22 0 13-18l-70-104V48M267 195h106"/>
              <circle cx="305" cy="215" r="5"/><circle cx="337" cy="181" r="5"/>
            }
            @case ('espaco') {
              <circle cx="320" cy="150" r="70"/><ellipse cx="320" cy="150" rx="145" ry="35" transform="rotate(-24 320 150)"/><path d="M458 56v22m-11-11h22M197 217v22m-11-11h22"/>
            }
            @case ('economia') {
              <path d="M215 240h215M240 218v-62h40v62m28 0V111h40v107m28 0V66h40v152M230 111l65-42 45 17 64-48"/>
            }
            @case ('brasil-e-mundo') {
              <circle cx="320" cy="150" r="103"/><ellipse cx="320" cy="150" rx="46" ry="103"/><path d="M217 150h206M231 97h178M231 203h178"/>
            }
            @case ('curiosidades') {
              <path d="M278 203q-7-23-22-43a76 76 0 1 1 128 0q-15 20-22 43zm5 24h74m-63 23h52M320 17V5M207 55l-15-15m241 15 15-15"/>
            }
            @default {
              <rect x="211" y="57" width="218" height="187" rx="12"/><path d="M241 91h158M241 121h65v65h-65zm96 0h62m-62 30h62m-62 30h62M241 215h158"/>
            }
          }
        </g>
        <text x="28" y="274" font-family="system-ui, sans-serif" font-size="16" fill="currentColor">{{ visual().label }}</text>
      </svg>
      <figcaption>Ilustração temática original · não é fotografia do acontecimento</figcaption>
    </figure>
  `,
  styles: [`
    :host { display: block; margin: 0 0 1rem; color: var(--accent, #176b59); }
    figure { margin: 0; }
    svg { display: block; width: 100%; height: auto; max-height: 220px; border-radius: 14px; background: #edf2f0; }
    figcaption { margin-top: .35rem; font: 11px/1.5 system-ui, sans-serif; color: var(--muted, #52625d); }
  `],
})
export class NewsIllustration {
  topic = input<string | null | undefined>('');
  title = input('');
  visual = computed(() => newsVisual(this.topic()));
}
