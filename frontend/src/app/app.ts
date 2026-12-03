import { Component, inject } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router, NavigationEnd } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { Auth, Theme, Saved } from './core';
import { Look } from './look';
import { VideoModal } from './video-modal';
import { QuickStart, QuickStartDialog } from './quick-start';

@Component({
  selector: 'app-root', standalone: true, imports: [RouterOutlet, RouterLink, RouterLinkActive, Look, VideoModal, QuickStartDialog],
  template: `
  <div class="shell min-h-screen bg-paper text-ink">
    <header class="sticky top-0 z-30 bg-paper border-b border-line pt-[env(safe-area-inset-top)]">
      <div class="max-w-5xl mx-auto px-4 sm:px-6 flex flex-wrap items-center gap-x-5">
        <a routerLink="/" class="order-1 py-3 font-serif text-xl sm:text-2xl font-bold tracking-tight"><span class="grad-text">Coreletter</span></a>
        <div class="order-2 md:order-3 ml-auto flex items-center gap-2 text-sm">
          @if (auth.usage(); as u) { <span class="text-muted hidden lg:inline">{{ u.planName }}: {{ u.used }} de {{ u.quota }} comparações</span> }
          <button class="min-h-10 px-3 rounded-ctl border border-line" (click)="theme.open.set(true)">Aparência</button>
          <button id="quick-start-trigger" class="min-h-10 px-3 rounded-ctl border border-line whitespace-nowrap" aria-haspopup="dialog" [attr.aria-expanded]="guide.open()" (click)="guide.show()">Como usar</button>
          @if (auth.user(); as u) { <button (click)="auth.leave()" class="min-h-10 px-2 underline underline-offset-4">Sair<span class="hidden sm:inline"> ({{ u.displayName }})</span></button> }
          @else { <a routerLink="/entrar" class="min-h-10 px-4 inline-flex items-center rounded-ctl bg-accent text-paper font-medium">Entrar</a> }
        </div>
        <nav class="order-3 md:order-2 w-full md:w-auto flex gap-6 overflow-x-auto h-11 md:h-auto items-center text-sm" aria-label="Principal">
          <a routerLink="/" routerLinkActive="font-semibold underline underline-offset-8" [routerLinkActiveOptions]="{exact:true}">Hoje</a>
          <a routerLink="/personalizado" class="whitespace-nowrap">Meu radar e comunidade</a>
          <a routerLink="/guardadas" routerLinkActive="font-semibold underline underline-offset-8">Guardadas ({{ saved.items().length }})</a>
          <a routerLink="/planos" routerLinkActive="font-semibold underline underline-offset-8">Planos</a>
          @if (auth.user()?.isAdmin) { <a routerLink="/admin" routerLinkActive="font-semibold underline underline-offset-8">Painel admin</a> }
        </nav>
      </div>
    </header>
    <main class="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8"><router-outlet /></main>
    <footer class="max-w-5xl mx-auto px-4 sm:px-6 pb-10 text-xs text-muted">Concordância entre veículos não prova que a informação é correta, e divergência não prova que alguém errou. O Coreletter mostra as fontes lado a lado; a conclusão é sua.</footer>
  </div>
  @if (theme.filter() === 'luz-azul') { <div class="fixed inset-0 z-50 pointer-events-none" style="background:rgba(245,158,11,.14)"></div> }
  @if (theme.open()) { <app-look /> }
  @if (guide.open()) { <app-quick-start /> }
  <app-video-modal />`,
})
export class App {
  auth = inject(Auth); theme = inject(Theme); saved = inject(Saved); guide = inject(QuickStart);
  constructor() {
    inject(Router).events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(event => this.guide.offer(event.urlAfterRedirects));
  }
}
