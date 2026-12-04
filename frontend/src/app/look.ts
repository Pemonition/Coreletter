import { AfterViewInit, Component, ElementRef, OnDestroy, inject, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FILTERS, THEMES, Theme } from './core';

@Component({
  selector: 'app-look', standalone: true, imports: [RouterLink],
  template: `
  <dialog #p class="appearance-dialog bg-surface text-ink border-line" aria-labelledby="appearance-title" aria-describedby="appearance-description"
    (cancel)="close()" (close)="t.open.set(false)" (click)="onBackdrop($event)">
    <div class="flex items-center justify-between gap-3"><h2 id="appearance-title" class="text-2xl font-bold">Aparência</h2><button autofocus type="button" (click)="close()" class="min-h-11 px-3 shrink-0 rounded-ctl border border-line text-sm">Fechar</button></div>
    <p id="appearance-description" class="mt-3 text-sm text-muted">Personalize sua leitura. As escolhas são salvas neste navegador.</p>
    <p class="mt-2 text-sm font-semibold">{{ t.isPlus() ? 'Plus: todos os temas disponíveis' : 'Free: tema Padrão, modos e filtros disponíveis' }}</p>
    <h3 id="appearance-theme" class="mt-6 text-lg font-bold">Tema</h3>
    <div class="mt-2 grid gap-2" role="group" aria-labelledby="appearance-theme">
      @for (x of themes; track x.id) {
        @if (!t.locked(x.id)) {
          <button (click)="pick(x.id)" [attr.aria-pressed]="t.active() === x.id" [class]="'text-left p-3 rounded-card border ' + (t.active() === x.id ? 'border-accent border-2' : 'border-line')">
            @if (x.swatch) { <span class="block h-2 mb-2 rounded-full" aria-hidden="true" [style.background]="'linear-gradient(120deg,' + x.swatch.join(',') + ')'"></span> }
            <span class="font-semibold">{{ x.name }}</span>
            @if (t.active() === x.id) { <span class="ml-2 text-xs font-semibold">✓ Selecionado</span> }
            <span class="block text-sm text-muted">{{ x.desc }}</span>
          </button>
        }
      }
    </div>
    @if (!t.isPlus()) {
      <details class="mt-3 text-sm text-muted"><summary class="cursor-pointer min-h-11 flex items-center">Conhecer temas do Plus</summary>
        <p>Jornal antigo, Editorial, Streaming e os temas com gradiente (Aurora, Oceano e Pôr do sol) fazem parte do Plus. Claro, escuro e acessibilidade continuam disponíveis no Free.</p>
        <a routerLink="/planos" (click)="close()" class="underline inline-block py-2">Comparar planos e limites</a>
      </details>
    }
    <h3 id="appearance-mode" class="mt-6 text-lg font-bold">Modo</h3>
    <div class="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="appearance-mode">
      <button (click)="t.dark.set(false)" [attr.aria-pressed]="!t.dark()" [class]="btn(!t.dark())">Claro{{ !t.dark() ? ' · Selecionado' : '' }}</button>
      <button (click)="t.dark.set(true)" [attr.aria-pressed]="t.dark()" [class]="btn(t.dark())">Escuro{{ t.dark() ? ' · Selecionado' : '' }}</button>
    </div>
    <h3 id="appearance-reading" class="mt-6 text-lg font-bold">Visão e leitura</h3>
    <div class="mt-2 grid gap-2" role="group" aria-labelledby="appearance-reading">
      @for (f of filters; track f[0]) { <button (click)="t.filter.set(f[0])" [attr.aria-pressed]="t.filter() === f[0]" [class]="btn(t.filter() === f[0]) + ' text-left'">{{ f[1] }}{{ t.filter() === f[0] ? ' · Selecionado' : '' }}</button> }
    </div>
  </dialog>`,
})
export class Look implements AfterViewInit, OnDestroy {
  t = inject(Theme); private router = inject(Router);
  themes = THEMES; filters = FILTERS;
  p = viewChild.required<ElementRef<HTMLDialogElement>>('p');
  private opener: HTMLElement | null = null;
  ngAfterViewInit() {
    this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.p().nativeElement.showModal();
  }
  ngOnDestroy() {
    this.p().nativeElement.close();
    if (this.opener?.isConnected) this.opener.focus({ preventScroll: true });
  }
  close() { this.p().nativeElement.close(); this.t.open.set(false); }
  onBackdrop(e: MouseEvent) {
    if (e.target !== this.p().nativeElement) return;
    const r = this.p().nativeElement.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) this.close();
  }
  btn = (on: boolean) => 'min-h-11 px-3 py-2 rounded-ctl border text-sm ' + (on ? 'border-accent border-2 font-semibold' : 'border-line');
  pick(id: string) { if (this.t.locked(id)) { this.close(); this.router.navigateByUrl('/planos'); } else this.t.chosen.set(id); }
}
