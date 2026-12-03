import { AfterViewInit, Component, ElementRef, Injectable, OnDestroy, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from './core';

export const QUICK_START_KEY = 'cl_quick_start_v1';

@Injectable({ providedIn: 'root' })
export class QuickStart {
  open = signal(false);
  private offered = false;

  offer(url: string) {
    if (this.offered || url.split(/[?#]/)[0] !== '/') return;
    this.offered = true;
    try { if (localStorage.getItem(QUICK_START_KEY) === 'seen') return; } catch { /* Optional preference. */ }
    this.open.set(true);
  }
  show() { this.open.set(true); }
  dismiss() {
    this.offered = true;
    try { localStorage.setItem(QUICK_START_KEY, 'seen'); } catch { /* Closing always works. */ }
    this.open.set(false);
  }
}

@Component({
  selector: 'app-quick-start', standalone: true, imports: [RouterLink],
  template: `
  <dialog #dialog class="quick-start-dialog bg-surface text-ink border-line" aria-labelledby="quick-start-title" aria-describedby="quick-start-description"
    (cancel)="close()" (close)="guide.dismiss()" (click)="onBackdrop($event)">
    <div class="flex items-start justify-between gap-4">
      <div><p class="text-sm font-semibold text-accent">BEM-VINDO AO CORELETTER</p><h2 id="quick-start-title" class="mt-2 text-2xl sm:text-3xl font-bold">Seu radar começa aqui</h2></div>
      <button autofocus type="button" (click)="close()" class="min-h-11 min-w-11 px-3 rounded-ctl border border-line shrink-0" aria-label="Fechar guia">Fechar</button>
    </div>
    <p id="quick-start-description" class="mt-3 text-muted">Acompanhe seus interesses e consulte diferentes fontes sobre a mesma notícia.</p>
    <ol class="mt-6 grid gap-4 quick-start-steps">
      <li><span class="quick-start-number" aria-hidden="true">1</span><h3 class="text-lg font-bold">Explore Hoje</h3><p class="mt-1 text-sm text-muted">Escolha um assunto nos filtros, como Tecnologia ou Esportes. Abra a notícia no site da fonte para ler o conteúdo completo.</p></li>
      <li><span class="quick-start-number" aria-hidden="true">2</span><h3 class="text-lg font-bold">Monte seu radar</h3><p class="mt-1 text-sm text-muted">Entre ou crie uma conta e escolha seus interesses em Meu radar e comunidade. Você pode mudar essa seleção depois.</p></li>
      <li><span class="quick-start-number" aria-hidden="true">3</span><h3 class="text-lg font-bold">Compare as fontes</h3><p class="mt-1 text-sm text-muted">Abra as fontes de uma história. Se houver vídeo pronto, use Assistir. A comparação atual é simulada e não determina se a notícia é verdadeira.</p></li>
    </ol>
    <p class="mt-5 text-sm text-muted">Quer compartilhar um link? No Meu radar, abra Feed da comunidade. Notícias e vídeos são preparados periodicamente; escolher um tema não gera um vídeo na hora.</p>
    <div class="mt-6 flex flex-wrap gap-3">
      <a [routerLink]="auth.user() ? '/personalizado' : '/entrar'" (click)="close()" class="min-h-11 inline-flex items-center px-4 py-2 rounded-ctl bg-accent font-semibold">{{ auth.user() ? 'Abrir Meu radar' : 'Criar conta ou entrar' }}</a>
      <a routerLink="/" (click)="close()" class="min-h-11 inline-flex items-center px-4 py-2 rounded-ctl border border-line">Explorar Hoje</a>
      <button type="button" (click)="close()" class="min-h-11 px-3 underline underline-offset-4">Agora não</button>
    </div>
    <p class="mt-4 text-xs text-muted">Você pode reabrir este guia em Como usar. A preferência de fechamento fica somente neste navegador.</p>
  </dialog>`,
  styles: [`
    .quick-start-dialog{position:fixed;inset:0;margin:auto;width:min(calc(100% - 1.5rem),48rem);max-width:100%;max-height:calc(100dvh - 1.5rem);padding:clamp(1rem,3vw,2rem);border-width:1px;border-radius:var(--radius);overflow-y:auto;overscroll-behavior:contain;overflow-wrap:anywhere}
    .quick-start-dialog::backdrop{background:rgba(0,0,0,.5)}
    .quick-start-steps{list-style:none;padding:0}
    .quick-start-steps li{position:relative;padding:1rem;border:1px solid var(--line);border-radius:var(--radius)}
    .quick-start-number{display:inline-grid;place-items:center;width:2rem;height:2rem;margin-bottom:.75rem;border:1px solid var(--accent);border-radius:50%;font-weight:600;color:var(--accent)}
    .quick-start-dialog :focus-visible{outline:revert;outline-offset:3px}
    @media(min-width:640px){.quick-start-steps{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @media(forced-colors:active){.quick-start-dialog :focus-visible{outline:2px solid Highlight}}
  `],
})
export class QuickStartDialog implements AfterViewInit, OnDestroy {
  guide = inject(QuickStart); auth = inject(Auth);
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private opener: HTMLElement | null = null;
  ngAfterViewInit() {
    const active = document.activeElement;
    this.opener = active instanceof HTMLElement && active !== document.body ? active : document.getElementById('quick-start-trigger');
    this.dialog().nativeElement.showModal();
  }
  ngOnDestroy() {
    this.dialog().nativeElement.close();
    if (this.opener?.isConnected) this.opener.focus({ preventScroll: true });
  }
  close() { this.dialog().nativeElement.close(); this.guide.dismiss(); }
  onBackdrop(e: MouseEvent) {
    const dialog = this.dialog().nativeElement;
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) this.close();
  }
}
