import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-sources',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="max-w-5xl mx-auto px-6 py-12 space-y-8">
      <div class="space-y-3">
        <span class="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-[var(--accent)]/10 text-[var(--accent)]">
          Catálogo Oficial & Fontes Externas
        </span>
        <h1 class="text-3xl font-heading font-extrabold text-[var(--text-primary)]">Gestão de Fontes e RSS</h1>
        <p class="text-xs text-[var(--text-secondary)]">
          Gerencie os slots de fontes padrão e adicione feeds RSS externos com rotulagem obrigatória conforme as regras do seu plano.
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div class="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 shadow-sm space-y-4">
          <h3 class="font-heading font-bold text-base text-[var(--text-primary)]">Fontes Oficiais Ativas</h3>
          <div class="space-y-2 text-xs">
            <div class="flex items-center justify-between p-3 rounded-xl bg-[var(--border-subtle)]/30">
              <span class="font-bold">Agência Brasil</span>
              <span class="text-emerald-500 font-semibold">Ativo (RSS)</span>
            </div>
            <div class="flex items-center justify-between p-3 rounded-xl bg-[var(--border-subtle)]/30">
              <span class="font-bold">BBC News Brasil</span>
              <span class="text-emerald-500 font-semibold">Ativo (RSS)</span>
            </div>
            <div class="flex items-center justify-between p-3 rounded-xl bg-[var(--border-subtle)]/30">
              <span class="font-bold">G1 Tecnologia</span>
              <span class="text-emerald-500 font-semibold">Ativo (RSS)</span>
            </div>
          </div>
        </div>

        <div class="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 shadow-sm space-y-4">
          <h3 class="font-heading font-bold text-base text-[var(--text-primary)]">Adicionar Fonte Externa RSS</h3>
          <div class="space-y-3 text-xs">
            <input type="text" placeholder="Nome do Veículo..." class="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)]" />
            <input type="text" placeholder="URL do Feed RSS https://..." class="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)]" />
            <input type="text" placeholder="Tag / Rótulo obrigatório..." class="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-primary)]" />
            <button class="w-full py-3 rounded-xl bg-[var(--accent)] text-white font-bold shadow">
              Cadastrar Fonte Externa
            </button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class SourcesComponent {}
