import { AfterViewInit, Component, ElementRef, inject, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FILTERS, THEMES, Theme } from './core';

@Component({
  selector: 'app-look', standalone: true, imports: [RouterLink],
  template: `
  <div class="fixed inset-0 z-40 bg-black/40" (click)="close()"></div>
  <aside #p tabindex="-1" role="dialog" aria-modal="true" aria-label="Aparência e acessibilidade" (keydown.escape)="close()"
    class="fixed right-0 top-0 bottom-0 z-40 w-full max-w-sm bg-surface text-ink border-l border-line p-6 overflow-y-auto">
    <div class="flex items-center justify-between"><h2 class="text-2xl font-bold">Aparência</h2><button (click)="close()" class="px-2 py-1 rounded-ctl border border-line text-sm">Fechar</button></div>
    <h3 class="mt-6 text-lg font-bold">Tema</h3>
    <div class="mt-2 grid gap-2">
      @for (x of themes; track x.id) {
        @if (!t.locked(x.id)) {
          <button (click)="pick(x.id)" [attr.aria-pressed]="t.active() === x.id" [class]="'text-left p-3 rounded-card border ' + (t.active() === x.id ? 'border-accent border-2' : 'border-line')">
            @if (x.swatch) { <span class="block h-2 mb-2 rounded-full" aria-hidden="true" [style.background]="'linear-gradient(120deg,' + x.swatch.join(',') + ')'"></span> }
            <span class="font-semibold">{{ x.name }}</span>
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
    <h3 class="mt-6 text-lg font-bold">Modo</h3>
    <div class="mt-2 flex gap-2">
      <button (click)="t.dark.set(false)" [attr.aria-pressed]="!t.dark()" [class]="btn(!t.dark())">Claro</button>
      <button (click)="t.dark.set(true)" [attr.aria-pressed]="t.dark()" [class]="btn(t.dark())">Escuro</button>
    </div>
    <h3 class="mt-6 text-lg font-bold">Visão e leitura</h3>
    <div class="mt-2 grid gap-2">
      @for (f of filters; track f[0]) { <button (click)="t.filter.set(f[0])" [attr.aria-pressed]="t.filter() === f[0]" [class]="btn(t.filter() === f[0]) + ' text-left'">{{ f[1] }}</button> }
    </div>
  </aside>`,
})
export class Look implements AfterViewInit {
  t = inject(Theme); private router = inject(Router);
  themes = THEMES; filters = FILTERS;
  p = viewChild.required<ElementRef<HTMLElement>>('p');
  ngAfterViewInit() { this.p().nativeElement.focus(); }
  close() { this.t.open.set(false); }
  btn = (on: boolean) => 'px-3 py-2 rounded-ctl border text-sm ' + (on ? 'border-accent border-2 font-semibold' : 'border-line');
  pick(id: string) { if (this.t.locked(id)) { this.close(); this.router.navigateByUrl('/planos'); } else this.t.chosen.set(id); }
}
