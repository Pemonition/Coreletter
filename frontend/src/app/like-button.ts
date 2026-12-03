import { Component, computed, effect, inject, input } from '@angular/core';
import { Auth } from './core';
import { LikeKind, formatLikes, likeKey } from './like-utils';
import { Likes } from './likes';

/**
 * Botão de curtir discreto: coração de contorno + contagem pequena (some quando é zero).
 * Tema: tudo vem das variáveis (--muted, --accent, --radius-s, --g1..--g3 via #like-grad em index.html),
 * então vale para Padrão, Jornal, Editorial, Streaming, Aurora, Oceano e Pôr do sol, claro e escuro.
 * Visitante vê a contagem; clicar leva para /entrar.
 */
@Component({
  selector: 'app-like-button',
  standalone: true,
  host: { '[class.hidden]': '!likes.available()' },
  template: `
    @if (likes.available()) {
      <button type="button" class="like" [class.on]="liked()" [attr.aria-pressed]="liked()" [attr.aria-label]="name()"
        [attr.title]="hint()" [disabled]="!state()" (click)="likes.toggle(kind(), id())">
        <svg class="heart" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
        </svg>
        <span class="count" aria-hidden="true">{{ text() }}</span>
      </button>
      @if (failed()) { <span class="sr-only" role="alert">Não foi possível atualizar a curtida. Tente de novo.</span> }
    }`,
  styles: [`
    :host { display: inline-flex; flex: 0 0 auto; }
    .like {
      display: inline-flex; align-items: center; gap: .375rem;
      min-height: 2.25rem; min-width: 2.25rem; padding: .25rem .625rem; justify-content: center;
      border: 1px solid transparent; border-radius: var(--radius-s, .5rem);
      background: transparent; color: var(--muted); font: inherit; font-size: .8125rem; line-height: 1; cursor: pointer;
      transition: background-color .15s, color .15s;
    }
    .like:hover:not(:disabled) { color: var(--accent); background: color-mix(in srgb, var(--accent) 9%, transparent); }
    .like:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .like:disabled { opacity: .55; cursor: default; }
    .like.on { color: var(--accent); }
    .heart { width: 1.125rem; height: 1.125rem; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
    /* Curtido: preenche com o gradiente do tema (nos temas sem gradiente as 3 paradas são a cor de destaque). */
    .like.on .heart { fill: currentColor; fill: url(#like-grad) currentColor; animation: like-pop .28s ease-out; }
    .count { min-width: .5rem; font-variant-numeric: tabular-nums; }
    @keyframes like-pop { 0% { transform: scale(.8); } 55% { transform: scale(1.22); } 100% { transform: scale(1); } }
    @media (pointer: coarse) { .like { min-height: 2.75rem; min-width: 2.75rem; } }
    @media (forced-colors: active) { .like { border-color: ButtonText; } .like.on { border-color: Highlight; } .like.on .heart { fill: Highlight; } }
  `],
})
export class LikeButton {
  likes = inject(Likes);
  private auth = inject(Auth);
  kind = input.required<LikeKind>();
  id = input.required<string>();
  // Complemento do nome acessível: "esta história", "esta notícia"...
  subject = input('este conteúdo');

  state = computed(() => this.likes.get(this.kind(), this.id()));
  liked = computed(() => !!this.state()?.liked);
  text = computed(() => formatLikes(this.state()?.count));
  failed = computed(() => this.likes.failedKey() === likeKey(this.kind(), this.id()));
  name = computed(() => {
    const n = this.state()?.count ?? 0;
    return `Curtir ${this.subject()}` + (n > 0 ? `, ${n} ${n === 1 ? 'curtida' : 'curtidas'}` : '');
  });
  hint = computed(() => (!this.auth.user() ? 'Entre para curtir' : this.liked() ? 'Remover curtida' : 'Curtir'));

  constructor() {
    // Pede o estado deste card (em lote com os demais) e de novo se a sessão mudar.
    effect(() => { this.likes.epoch(); this.likes.want(this.kind(), this.id()); });
  }
}
