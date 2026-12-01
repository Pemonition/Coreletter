import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-insights',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="max-w-5xl mx-auto px-6 py-12 space-y-8">
      <div class="space-y-3">
        <span class="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-[var(--accent)]/10 text-[var(--accent)]">
          Analytics & Pulso da Comunidade
        </span>
        <h1 class="text-3xl font-heading font-extrabold text-[var(--text-primary)]">Relatórios & Insights</h1>
        <p class="text-xs text-[var(--text-secondary)]">
          Acompanhe suas métricas de leitura mensais e o pulso dos tópicos em alta na comunidade Coreletter.
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div class="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 shadow-sm space-y-2">
          <div class="text-xs text-[var(--text-secondary)] uppercase font-bold">Artigos Lidos</div>
          <div class="text-3xl font-extrabold text-[var(--text-primary)]">24</div>
          <div class="text-[10px] text-emerald-500 font-semibold">+18% que o mês anterior</div>
        </div>
        <div class="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 shadow-sm space-y-2">
          <div class="text-xs text-[var(--text-secondary)] uppercase font-bold">Tempo Estimado</div>
          <div class="text-3xl font-extrabold text-[var(--text-primary)]">3.5h</div>
          <div class="text-[10px] text-emerald-500 font-semibold">Leitura qualificada</div>
        </div>
        <div class="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 shadow-sm space-y-2">
          <div class="text-xs text-[var(--text-secondary)] uppercase font-bold">Comparações com IA</div>
          <div class="text-3xl font-extrabold text-[var(--text-primary)]">4</div>
          <div class="text-[10px] text-[var(--accent)] font-semibold">Plano ativo</div>
        </div>
      </div>
    </div>
  `
})
export class InsightsComponent {}
