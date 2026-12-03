import { Component, inject, signal, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, Auth, PlanDto } from './core';

@Component({
  selector: 'app-plans', standalone: true, imports: [RouterLink],
  template: `
  <h1 class="text-4xl font-bold"><span class="grad-text">Planos</span></h1>
  <p class="mt-2 text-muted max-w-xl">Ler o feed e ver comparações já feitas é grátis. O plano define quantas comparações novas você pede por mês e quais temas visuais pode usar.</p>
  <p class="mt-3 p-3 rounded-card border border-line text-sm">Demonstração acadêmica: sem cobrança ou contratação. As comparações atuais são simuladas por regras, sem verificação factual por IA.</p>
  @if (auth.usage(); as usage) { <p class="mt-3 text-sm" role="status">Seu plano: {{ usage.planName }} · {{ usage.used }} de {{ usage.quota }} comparações usadas neste mês.</p> }
  @if (err()) { <p class="mt-6 text-diff" role="alert">Não foi possível carregar os planos agora. Atualize a página.</p> }
  <div class="mt-8 grid sm:grid-cols-2 gap-6">
    @for (p of plans(); track p.id) {
      <section class="border border-ink rounded-card p-6 flex flex-col" [class.bg-surface]="p.id === 'plus'">
        <h2 class="text-2xl font-bold">{{ p.name }}</h2>
        <p class="mt-2 font-serif text-3xl font-bold">{{ price(p.monthlyPrice) }}<span class="font-sans text-sm font-normal text-muted"> por mês</span></p>
        <div class="mt-4 flex-1 text-sm">
          @if (p.id === 'plus') {
            <p class="font-semibold">Tudo o que está incluso no Free +</p>
            <ul class="mt-2 space-y-2">
              <li>Limite ampliado para {{ p.monthlyComparisons }} comparações novas por mês</li>
              <li>Todos os temas visuais, incluindo os gradientes</li>
              <li>Gerador de referências ABNT com cópia e avisos para revisão</li>
            </ul>
          } @else {
            <ul class="space-y-2">
              <li>{{ p.monthlyComparisons }} comparações novas por mês</li>
              <li>Feed público, fontes e comparações já prontas sem consumir nova comparação</li>
              <li>Tema padrão com modos claro e escuro</li>
              <li>Filtros de acessibilidade</li>
            </ul>
          }
        </div>
        <div class="mt-6 text-sm">
          @if (current() === p.id) { <b>Seu plano atual</b> }
          @else if (!auth.user()) { <a routerLink="/entrar" class="inline-block px-4 py-2 rounded-ctl bg-accent text-paper font-medium">Criar conta</a> }
          @else if (p.monthlyPrice > 0) { <p class="text-muted">O pagamento ainda não está disponível nesta versão. Para testar o Plus, peça a um administrador que altere o seu plano.</p> }
        </div>
      </section>
    }
  </div>`,
})
export class Plans implements OnInit {
  private api = inject(Api); auth = inject(Auth);
  plans = signal<PlanDto[]>([]); err = signal(false);
  current = () => this.auth.usage()?.planId;
  price = (n: number) => (n === 0 ? 'R$ 0' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
  async ngOnInit() { try { this.plans.set((await this.api.plans()).plans); } catch { this.err.set(true); } }
}
