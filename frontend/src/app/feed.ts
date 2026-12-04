import { TopicIcon } from '../topic-icon';
import { Component, computed, inject, signal, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Api, Item, Saved, StoryDto, dayLabel } from './core';
import { StoryBlock } from './story';
import { LikeButton } from './like-button';
import { AbntReference } from './abnt-reference';

@Component({
  selector: 'app-feed', standalone: true, imports: [StoryBlock, DatePipe, TopicIcon, LikeButton, AbntReference],
  template: `
  <h1 class="text-3xl sm:text-5xl font-bold max-w-2xl"><span class="grad-text">A mesma notícia, vários veículos.</span></h1>
  <p class="mt-3 text-muted max-w-xl">Fontes escolhidas a dedo, lado a lado. Sem comentários e sem anúncios entre uma notícia e outra. A curtida é discreta e não muda a ordem do feed.</p>
  <div class="mt-5 -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto sm:flex-wrap pb-1 text-sm" role="group" aria-label="Filtrar por tema">
    <button (click)="pick('')" [attr.aria-pressed]="topic() === ''" [class]="chip(topic() === '')">Todos os temas</button>
    @for (t of topics(); track t[0]) { <button (click)="pick(t[0])" [attr.aria-pressed]="topic() === t[0]" [class]="chip(topic() === t[0])">{{ t[1] }}</button> }
  </div>
  @if (topicError()) { <p class="mt-2 text-sm text-muted" role="status">Não foi possível carregar os filtros. O feed geral continua disponível. <button class="underline min-h-11 px-2" (click)="loadTopics()">Tentar novamente</button></p> }
  @if (err()) { <p class="mt-8 p-4 rounded-card border border-diff text-diff" role="alert">{{ err() }}</p> }
  <div class="mt-4 min-h-6 text-sm text-muted" role="status" aria-live="polite">@if (loading()) { Buscando notícias no catálogo… }</div>
  @if (stories().length || news().length || !loading()) {
    <div class="min-h-[70vh] transition-opacity" [class.opacity-60]="loading()" [attr.aria-busy]="loading()">
    <section class="mt-8 max-w-3xl" aria-labelledby="h-fl">
      <h2 id="h-fl" class="text-xl font-bold">Linha do tempo</h2>
      @for (g of visibleGroups(); track g.label) {
        <h3 class="mt-6 mb-3 text-lg font-bold capitalize">{{ g.label }}</h3>
        <ul class="timeline-list border-l-2 border-line ml-1.5">
          @for (n of g.items; track n.id) {
            <li class="timeline-entry relative pl-5 pb-7">
              <span class="absolute -left-[7px] top-1.5 w-3 h-3 rounded-full bg-accent border-2 border-paper" aria-hidden="true"></span>
              <p class="text-sm text-muted flex items-center gap-2"><app-topic-icon [topic]="n.topic" /><span><b class="font-semibold text-ink">{{ n.sourceName }}</b> às {{ (n.publishedAt ?? n.collectedAt) | date:'HH:mm' }}</span></p>
              <a [href]="n.url" target="_blank" rel="noopener noreferrer" class="timeline-title block mt-1 font-serif text-xl sm:text-2xl font-bold leading-snug hover:underline">{{ n.title }}</a>
              <p class="mt-1 text-base opacity-80 line-clamp-3 sm:line-clamp-none">{{ n.summary }}</p>
              <div class="mt-2 flex flex-wrap items-center gap-2">
                <button (click)="saved.toggle(n)" [attr.aria-pressed]="saved.has(n.id)" class="min-h-11 px-4 text-sm rounded-ctl border border-line">{{ saved.has(n.id) ? 'Guardada' : 'Guardar para depois' }}</button>
                <app-like-button [kind]="'news'" [id]="n.id" subject="esta notícia" />
                <app-abnt-reference [itemId]="n.id" />
              </div>
            </li>
          }
        </ul>
      }
      @if (!news().length) { <p class="mt-4 text-muted">Nenhuma notícia neste tema ainda.</p> }
      @if (hasMoreTimeline()) {
        <button type="button" class="mt-2 min-h-11 px-4 text-sm rounded-ctl border border-line" (click)="toggleTimeline()" [attr.aria-expanded]="expandedTimeline()">
          {{ expandedTimeline() ? 'Mostrar menos notícias' : 'Ver mais notícias (' + (news().length - timelineLimit) + ')' }}
        </button>
      }
    </section>
    <section class="mt-12" aria-labelledby="h-st">
      <h2 id="h-st" class="text-xl font-bold mb-4">Contadas por 2 ou mais veículos</h2>
      <div class="story-grid grid md:grid-cols-2 gap-4 sm:gap-5 items-start">
        @for (s of stories(); track s.id; let i = $index) { <app-story [s]="s" [big]="i === 0" /> }
      </div>
      @if (!stories().length) { <p class="text-muted">Ainda não há histórias com duas fontes{{ topic() ? ' neste tema' : '' }}. O coletor roda a cada 3 horas.</p> }
    </section>
    </div>
  }`,
})
export class Feed implements OnInit {
  private api = inject(Api); saved = inject(Saved); topics = signal<[string, string][]>([]);
  topicError = signal(false);
  topic = signal(''); stories = signal<StoryDto[]>([]); news = signal<Item[]>([]); loading = signal(true); err = signal('');
  readonly timelineLimit = 8;
  expandedTimeline = signal(false);
  groups = computed(() => {
    const out: { label: string; items: Item[] }[] = [];
    for (const n of this.news()) {
      const label = dayLabel(new Date(n.publishedAt ?? n.collectedAt));
      let g = out[out.length - 1];
      if (!g || g.label !== label) { g = { label, items: [] }; out.push(g); }
      g.items.push(n);
    }
    return out;
  });
  visibleGroups = computed(() => {
    let remaining = this.expandedTimeline() ? Number.POSITIVE_INFINITY : this.timelineLimit;
    return this.groups().flatMap(group => {
      const items = group.items.slice(0, Math.max(0, remaining));
      remaining -= items.length;
      return items.length ? [{ ...group, items }] : [];
    });
  });
  hasMoreTimeline = computed(() => this.news().length > this.timelineLimit);
  chip = (on: boolean) => 'shrink-0 min-h-10 px-4 rounded-ctl border ' + (on ? 'bg-accent text-paper border-accent' : 'border-line');
  ngOnInit() { void this.load(); void this.loadTopics(); }
  async loadTopics() {
    this.topicError.set(false);
    try {
      const catalog = await this.api.topics();
      this.topics.set(catalog.items.map(item => [item.id, item.label]));
    } catch { this.topicError.set(true); }
  }
  pick(t: string) { this.topic.set(t); this.expandedTimeline.set(false); this.load(); }
  toggleTimeline() { this.expandedTimeline.update(expanded => !expanded); }
  private request = 0;
  async load() {
    const request = ++this.request;
    this.loading.set(true); this.err.set('');
    try {
      const [s, n] = await Promise.all([this.api.stories(this.topic()), this.api.news(this.topic())]);
      if (request !== this.request) return;
      this.stories.set(s.items); this.news.set(n.items);
    } catch { if (request !== this.request) return; this.err.set('Não foi possível carregar o feed. Confira se a API está no ar e atualize a página.'); }
    finally { if (request === this.request) this.loading.set(false); }
  }
}
