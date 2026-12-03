import { TopicIcon } from '../topic-icon';
import { LikeButton } from './like-button';
import { AbntReference } from './abnt-reference';
import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api, Auth, Comparison, Status, StoryDto, ago } from './core';

const ST: Record<Status, { icon: string; label: string; cls: string }> = {
  concordante: { icon: '✓', label: 'Concordam', cls: 'text-ok' },
  divergente: { icon: '⇄', label: 'Divergem', cls: 'text-diff' },
  unica_fonte: { icon: '◐', label: 'Só uma fonte diz', cls: 'text-one' },
  evidencia_insuficiente: { icon: '?', label: 'Evidência insuficiente', cls: 'text-muted' },
};

@Component({
  selector: 'app-story', standalone: true, imports: [TopicIcon, LikeButton, AbntReference],
  host: { '[class]': 'cls()' },
  template: `
  <article class="story-card bg-surface border border-line rounded-card shadow-card p-4 sm:p-6">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
      <app-topic-icon [topic]="s().topic" />
      <span class="flex -space-x-2">
        @for (r of rows().slice(0, 6); track r[0]) {
          <span class="w-7 h-7 rounded-full border-2 border-surface bg-accent text-paper grid place-items-center text-xs font-semibold" [title]="r[0]">{{ r[0][0] }}</span>
        }
      </span>
      <span>{{ s().sourceCount }} veículos, atualizada {{ when() }}</span>
      <app-like-button class="ml-auto" [kind]="'story'" [id]="s().id" subject="esta história" />
    </div>
    <h3 [class]="(big() ? 'text-2xl sm:text-3xl lg:text-4xl' : 'text-xl sm:text-2xl') + ' font-bold mt-3'">{{ s().title }}</h3>
    <details class="story-source-details mt-4">
      <summary class="min-h-11 flex items-center cursor-pointer text-sm text-muted">Ver {{ s().sourceCount }} veículos e manchetes</summary>
      <ul class="mt-1 divide-y divide-line">
        @for (r of rows(); track r[0]) {
          <li class="py-3 flex gap-3">
            <span class="w-6 h-6 mt-0.5 rounded-full bg-accent text-paper grid place-items-center text-xs font-semibold shrink-0" aria-hidden="true">{{ r[0][0] }}</span>
            <div class="min-w-0"><b class="text-sm font-semibold">{{ r[0] }}</b>
              @for (t of r[1]; track t.u) { <a [href]="t.u" target="_blank" rel="noopener noreferrer" class="block underline underline-offset-2 decoration-line hover:decoration-ink">{{ t.t }}</a><app-abnt-reference [itemId]="t.id" /> }
            </div>
          </li>
        }
      </ul>
    </details>
    <button (click)="toggle()" [disabled]="busy()" [attr.aria-expanded]="!!c()" class="mt-4 w-full sm:w-auto min-h-11 px-4 rounded-ctl border border-ink text-sm font-medium disabled:opacity-50">
      {{ busy() ? 'Comparando…' : c() ? 'Fechar comparação' : 'Comparar o que cada veículo diz' }}
    </button>
    @if (auth.usage(); as usage) { <p class="mt-2 text-xs text-muted">Nova comparação: usa 1 da quota mensal · {{ usage.used }}/{{ usage.quota }} usadas. Resultados já prontos podem ser lidos gratuitamente.</p> }
    @if (err()) { <p class="mt-3 text-sm text-diff" role="alert">{{ err() }}</p> }
    @if (c(); as c) {
      <section class="mt-5" aria-label="Comparação entre fontes">
        @if (c.simulated) { <p class="text-xs text-muted mb-2">Comparação simulada por regras, sem IA.</p> }
        <div class="flex h-2.5 rounded-full overflow-hidden bg-line" role="img" [attr.aria-label]="c.summary.concordantes + ' concordam, ' + c.summary.divergentes + ' divergem, ' + c.summary.unicaFonte + ' só uma fonte'">
          <span class="bg-ok" [style.flex-grow]="c.summary.concordantes"></span>
          <span class="bg-diff" [style.flex-grow]="c.summary.divergentes"></span>
          <span class="bg-one" [style.flex-grow]="c.summary.unicaFonte"></span>
        </div>
        <p class="mt-2 text-sm flex flex-wrap gap-x-5">
          <span class="text-ok">✓ {{ c.summary.concordantes }} concordam</span>
          <span class="text-diff">⇄ {{ c.summary.divergentes }} divergem</span>
          <span class="text-one">◐ {{ c.summary.unicaFonte }} só uma fonte</span>
        </p>
        <ul class="mt-4 space-y-4">
          @for (cl of c.claims; track cl.id) {
            <li class="pl-4 border-l-2 border-line">
              <p class="text-sm font-semibold" [class]="st(cl.status).cls">{{ st(cl.status).icon }} {{ st(cl.status).label }}</p>
              <p>{{ cl.text }}</p>
              @for (e of cl.evidence; track $index) { <p class="text-sm text-muted">{{ name(c, e.itemId) }}: “{{ e.quote }}”</p> }
            </li>
          }
        </ul>
        <details class="mt-4 text-sm text-muted"><summary class="cursor-pointer min-h-11 flex items-center">Limitações desta comparação</summary>
          <ul class="list-disc pl-5 mt-1">@for (l of c.limitations; track $index) { <li>{{ l }}</li> }</ul></details>
      </section>
    }
  </article>`,
})
export class StoryBlock {
  s = input.required<StoryDto>();
  big = input(false);
  private api = inject(Api); auth = inject(Auth); private router = inject(Router);
  c = signal<Comparison | null>(null); busy = signal(false); err = signal('');
  // Agrupa por veículo: "3 veículos" e 3 linhas, mesmo quando um veículo publicou duas manchetes.
  rows = computed(() => {
    const m = new Map<string, { id: string; t: string; u: string }[]>();
    for (const i of this.s().items) m.set(i.sourceName, [...(m.get(i.sourceName) ?? []), { id: i.id, t: i.title, u: i.url }]);
    return [...m];
  });
  when = () => ago(this.s().lastPublishedAt);
  cls = () => (this.big() || this.c() ? 'block story-feature' : 'block');
  st = (s: Status) => ST[s] ?? ST.evidencia_insuficiente;
  name = (c: Comparison, id: string) => c.sources.find(x => x.itemId === id)?.sourceName ?? 'Fonte';
  async toggle() {
    if (this.c()) { this.c.set(null); return; }
    this.busy.set(true); this.err.set('');
    try {
      const r = await this.api.compare(this.s().id, !!this.auth.user());
      if (!r) { this.router.navigateByUrl('/entrar'); return; }
      this.c.set(r); this.auth.refresh();
    } catch (e: any) { this.err.set(e?.error?.error ?? 'Não foi possível comparar agora. Tente de novo em instantes.'); }
    finally { this.busy.set(false); }
  }
}
