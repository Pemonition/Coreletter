import { Component, effect, inject, input, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Auth } from './core';
import { copyReference, localAccessDate } from './reference-copy';

interface ReferenceResult {
  text: string;
  standard: string;
  needsReview: boolean;
  missingFields: string[];
  warnings: string[];
}

let nextReferenceId = 0;

@Component({
  selector: 'app-abnt-reference', standalone: true, imports: [RouterLink],
  template: `
    @if (isPlus()) {
      <button type="button" class="reference-trigger" (click)="toggle()" [attr.aria-expanded]="open()" [attr.aria-controls]="panelId">Referência ABNT · Plus</button>
      @if (open()) {
        <section [id]="panelId" class="reference-panel" aria-label="Gerar referência da notícia">
          <p>Confirme a data em que você acessou a fonte original.</p>
          <label [for]="panelId + '-date'">Data de acesso à fonte</label>
          <input [id]="panelId + '-date'" type="date" [value]="accessedOn()" [max]="today" (input)="changeDate($any($event.target).value)" />
          <button type="button" (click)="generate()" [disabled]="busy() || !accessedOn()">{{ busy() ? 'Gerando…' : 'Gerar referência' }}</button>
          <small>Não usa a quota de comparações. Confira os dados antes de entregar seu trabalho.</small>
          @if (result(); as reference) {
            <p class="reference-notice"><strong>Rascunho para revisão · {{ reference.standard }}</strong></p>
            <ul>@for (warning of reference.warnings; track $index) { <li>{{ warning }}</li> }</ul>
            <label [for]="panelId + '-text'">Texto da referência (selecione para copiar manualmente)</label>
            <textarea [id]="panelId + '-text'" readonly rows="6" [value]="reference.text"></textarea>
            <button type="button" (click)="copy()" [disabled]="copying()">{{ copying() ? 'Copiando…' : 'Copiar referência' }}</button>
          }
        </section>
      }
    } @else {
      <a routerLink="/planos" class="reference-trigger" aria-label="Referências ABNT disponíveis no Plus: conhecer planos">Referência ABNT · Plus ↗</a>
    }
    <p class="reference-feedback" role="status" aria-live="polite">{{ feedback() }}</p>
  `,
  styles: [`
    :host { display:block; min-width:0; max-width:100%; font-size:.875rem; }
    .reference-trigger, button { min-height:44px; display:inline-flex; align-items:center; padding:.45rem .7rem; border:1px solid var(--line); border-radius:var(--radius-s, .5rem); color:var(--ink); background:var(--surface); font:inherit; text-align:left; }
    .reference-trigger:hover, button:hover { border-color:var(--accent); }
    button:disabled { opacity:.65; cursor:wait; }
    button:focus-visible, a:focus-visible, input:focus-visible, textarea:focus-visible { outline:2px solid var(--accent); outline-offset:3px; }
    .reference-panel { margin-top:.5rem; padding:.8rem; border:1px solid var(--line); border-radius:var(--radius-s, .5rem); background:var(--surface); color:var(--ink); overflow-wrap:anywhere; }
    label, small { display:block; margin:.65rem 0 .3rem; }
    input, textarea { color:var(--ink); background:var(--paper); border:1px solid var(--line); border-radius:var(--radius-s, .5rem); padding:.6rem; font:inherit; max-width:100%; box-sizing:border-box; }
    input { display:block; margin-bottom:.6rem; min-height:44px; }
    textarea { width:100%; resize:vertical; margin-bottom:.5rem; }
    ul { padding-left:1.2rem; list-style:disc; }
    .reference-notice { margin:.8rem 0 .3rem; }
    .reference-feedback { margin-top:.2rem; overflow-wrap:anywhere; }
    .reference-feedback:empty { display:none; }
    @media (forced-colors:active) { button, a, input, textarea { border-color:ButtonText; } }
  `],
})
export class AbntReference {
  itemId = input.required<string>();
  private auth = inject(Auth);
  private http = inject(HttpClient);
  readonly panelId = `abnt-reference-${++nextReferenceId}`;
  readonly today = localAccessDate();
  readonly accessedOn = signal(this.today);
  readonly open = signal(false);
  readonly busy = signal(false);
  readonly copying = signal(false);
  readonly feedback = signal('');
  readonly result = signal<ReferenceResult | null>(null);
  private request = 0;
  isPlus = () => !!this.auth.user() && this.auth.usage()?.planId === 'plus';

  constructor() {
    effect(() => {
      this.itemId();
      this.auth.user();
      this.auth.usage();
      this.request++;
      this.result.set(null);
      this.open.set(false);
      this.busy.set(false);
      this.feedback.set('');
    });
  }

  toggle() { this.open.update(value => !value); }
  changeDate(date: string) {
    this.accessedOn.set(date); this.result.set(null); this.feedback.set(''); this.request++; this.busy.set(false);
  }
  async generate() {
    if (!this.isPlus() || this.busy()) return;
    const request = ++this.request;
    this.result.set(null); this.feedback.set(''); this.busy.set(true);
    try {
      const params = new HttpParams().set('accessedOn', this.accessedOn());
      const reference = await firstValueFrom(this.http.get<ReferenceResult>(`/api/news/${encodeURIComponent(this.itemId())}/reference`, { params }));
      if (request === this.request && this.isPlus()) this.result.set(reference);
    } catch (error: any) {
      if (request !== this.request) return;
      this.feedback.set(error?.error?.error ?? 'Não foi possível gerar a referência. Tente novamente.');
      if (error?.status === 401 || error?.status === 403) void this.auth.refresh();
    } finally { if (request === this.request) this.busy.set(false); }
  }
  async copy() {
    const reference = this.result();
    if (!reference || !this.isPlus() || this.copying()) return;
    this.copying.set(true);
    const request = this.request;
    const feedback = await copyReference(reference.text, navigator.clipboard);
    if (request === this.request) this.feedback.set(feedback);
    this.copying.set(false);
  }
}
