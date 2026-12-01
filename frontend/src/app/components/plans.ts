import { Component, signal, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NewsService, PlanDto } from '../services/news.service';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-plans',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="max-w-6xl mx-auto px-6 py-12 space-y-12">

      <!-- Heading -->
      <div class="text-center space-y-3">
        <span class="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-[var(--accent)]/10 text-[var(--accent)]">
          Regra de Rentabilidade RN01
        </span>
        <h1 class="text-3xl md:text-4xl font-heading font-extrabold text-[var(--text-primary)]">
          Planos Transparentes & Sustentáveis
        </h1>
        <p class="text-sm text-[var(--text-secondary)] max-w-2xl mx-auto">
          Nenhum plano oferecido gera prejuízo no pior caso. Garantia de margem operacional estrita para sustentabilidade contínua do Coreletter.
        </p>
      </div>

      <!-- Plans Grid -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-8">
        @for (plan of plans(); track plan.id) {
          <div
            class="rounded-3xl bg-[var(--bg-surface)] border p-8 flex flex-col justify-between shadow-sm relative transition-all hover:shadow-md"
            [class.border-[var(--accent)]]="plan.monthlyPrice > 0"
            [class.border-[var(--border-subtle)]]="plan.monthlyPrice === 0"
            [class.ring-2]="plan.monthlyPrice > 0"
            [class.ring-[var(--accent)]]="plan.monthlyPrice > 0"
          >
            @if (plan.monthlyPrice > 0) {
              <div class="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-[var(--accent)] text-white text-[10px] font-extrabold uppercase tracking-wider">
                Recomendado
              </div>
            }

            <div class="space-y-6">
              <div>
                <h3 class="font-heading font-extrabold text-xl text-[var(--text-primary)] mb-1">{{ plan.name }}</h3>
                <div class="text-3xl font-extrabold text-[var(--text-primary)] flex items-baseline gap-1">
                  @if (plan.monthlyPrice === 0) {
                    <span>Grátis</span>
                  } @else {
                    <span>R$ {{ plan.monthlyPrice }}</span>
                    <span class="text-xs font-normal text-[var(--text-secondary)]">/mês</span>
                  }
                </div>
              </div>

              <div class="space-y-3 pt-4 border-t border-[var(--border-subtle)] text-xs text-[var(--text-primary)]">
                <div class="flex items-center justify-between">
                  <span class="text-[var(--text-secondary)]">Comparações com IA:</span>
                  <span class="font-bold">{{ plan.monthlyComparisons }} / mês</span>
                </div>
                <div class="flex items-center justify-between">
                  <span class="text-[var(--text-secondary)]">Custo Máx. Variável:</span>
                  <span class="font-bold">R$ {{ plan.maxVariableCost.toFixed(2) }}</span>
                </div>
                <div class="flex items-center justify-between">
                  <span class="text-[var(--text-secondary)]">Margem Mínima:</span>
                  <span class="font-bold">{{ (plan.margin * 100).toFixed(0) }}%</span>
                </div>
                @if (plan.minimumPrice) {
                  <div class="flex items-center justify-between">
                    <span class="text-[var(--text-secondary)]">Preço Mínimo Teórico:</span>
                    <span class="font-bold">R$ {{ plan.minimumPrice.toFixed(2) }}</span>
                  </div>
                }
              </div>
            </div>

            <div class="pt-8">
              @if (auth.currentUser()) {
                <button
                  class="w-full py-3.5 rounded-2xl font-bold text-xs transition-all shadow"
                  [class.bg-[var(--accent)]]="plan.monthlyPrice > 0"
                  [class.text-white]="plan.monthlyPrice > 0"
                  [class.bg-[var(--border-subtle)]]="plan.monthlyPrice === 0"
                  [class.text-[var(--text-primary)]]="plan.monthlyPrice === 0"
                  (click)="selectPlan(plan.id)"
                >
                  {{ auth.currentUser()?.planId === plan.id ? 'Plano Atual' : 'Selecionar Plano' }}
                </button>
              } @else {
                <a routerLink="/register" class="block w-full py-3.5 rounded-2xl text-center font-bold text-xs bg-[var(--accent)] text-white shadow">
                  Criar Conta Gratuita
                </a>
              }
            </div>

          </div>
        }
      </div>

      <!-- Assumptions Footnote -->
      @if (assumptions) {
        <div class="rounded-2xl bg-[var(--border-subtle)]/30 border border-[var(--border-subtle)] p-6 text-xs text-[var(--text-secondary)] space-y-2">
          <div class="font-bold text-[var(--text-primary)] uppercase tracking-wider text-[10px]">Premissas Financeiras (RN01)</div>
          <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>Custo por Comparação: <strong>R$ {{ assumptions.costPerComparison }}</strong></div>
            <div>Custo de Entrega: <strong>R$ {{ assumptions.deliveryCostPerPaid }}</strong></div>
            <div>Margem Mínima: <strong>{{ assumptions.minimumMargin * 100 }}%</strong></div>
            <div>Custo Fixo Mensal: <strong>R$ {{ assumptions.fixedMonthlyCost }}</strong></div>
          </div>
        </div>
      }

    </div>
  `
})
export class PlansComponent implements OnInit {
  newsService = inject(NewsService);
  auth = inject(AuthService);

  plans = signal<PlanDto[]>([]);
  assumptions: any = null;

  async ngOnInit() {
    try {
      const res = await this.newsService.getPlans();
      this.plans.set(res.plans);
      this.assumptions = res.assumptions;
    } catch (e) {
      console.error(e);
    }
  }

  async selectPlan(planId: string) {
    alert(`No TCC sem pagamento real, o plano pode ser alterado ou demonstrado pelo painel de administrador. ID selecionado: ${planId}`);
  }
}
