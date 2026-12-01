import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-share',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="max-w-3xl mx-auto px-6 py-16 space-y-8">
      <div class="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-8 shadow-sm space-y-6">
        <div class="flex items-center justify-between">
          <span class="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-[var(--accent)]/10 text-[var(--accent)]">
            Notícia Compartilhada &bull; Curadoria Coreletter
          </span>
          <span class="text-xs text-[var(--text-secondary)]">Link Público</span>
        </div>
        <h1 class="text-3xl font-heading font-extrabold text-[var(--text-primary)]">
          Inteligência Artificial e Jornalismo Plural: O Despertar de Novas Perspectivas
        </h1>
        <p class="text-sm text-[var(--text-secondary)] leading-relaxed">
          Esta é uma publicação compartilhada através do ecossistema Coreletter. As análises e comparações de fontes oferecem uma visão panorâmica e transparente de fatos noticiosos importantes.
        </p>
        <div class="pt-6 border-t border-[var(--border-subtle)] flex items-center justify-between">
          <span class="text-xs text-[var(--text-secondary)]">Acessos restantes garantidos pelo link</span>
          <a routerLink="/register" class="px-6 py-3 rounded-xl bg-[var(--accent)] text-white text-xs font-bold shadow hover:opacity-90">
            Criar Conta Gratuita &rarr;
          </a>
        </div>
      </div>
    </div>
  `
})
export class ShareComponent {}
