import { TopicIcon } from '../topic-icon';
import { LikeButton } from './like-button';
import { AbntReference } from './abnt-reference';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Saved } from './core';

@Component({
  selector: 'app-saved', standalone: true, imports: [RouterLink, TopicIcon, LikeButton, AbntReference],
  template: `
  <h1 class="text-4xl font-bold">Guardadas</h1>
  <p class="mt-2 text-sm text-muted">Ficam salvas neste navegador. Para levá-las a outros aparelhos, a API precisa de um endpoint de favoritos para notícias.</p>
  <ul class="mt-8">
    @for (n of saved.items(); track n.id) {
      <li class="border-t border-line py-4 flex gap-4">
        <div class="grow"><p class="text-sm text-muted flex items-center gap-2"><app-topic-icon [topic]="n.topic" />{{ n.sourceName }}</p>
          <a [href]="n.url" target="_blank" rel="noopener noreferrer" class="font-serif text-xl font-bold hover:underline">{{ n.title }}</a>
          <p class="text-sm mt-1">{{ n.summary }}</p><app-abnt-reference [itemId]="n.id" /></div>
        <div class="self-start flex items-center gap-1"><app-like-button [kind]="'news'" [id]="n.id" subject="esta notícia" /><button (click)="saved.toggle(n)" class="text-sm px-2 py-1 rounded-ctl border border-line">Remover</button></div>
      </li>
    } @empty { <li class="border-t border-line py-6">Nada guardado ainda. Toque em “Guardar” numa notícia em <a routerLink="/" class="underline">Hoje</a> para lê-la depois.</li> }
  </ul>`,
})
export class SavedPage { saved = inject(Saved); }
