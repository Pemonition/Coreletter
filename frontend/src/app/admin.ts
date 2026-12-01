import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Auth } from './core';

export interface AdminMember { id: string; email: string; displayName: string; planId: string; planName: string; isAdmin: boolean; createdAt: string | null; usedThisMonth: number; quota: number; interests: number }
interface MembersPage { items: AdminMember[]; page: number; pageSize: number; total: number; month: string }
interface Day { date: string; count: number }
export interface AdminStats {
  generatedAt: string; days: number; month: string;
  members: { total: number; admins: number; newLast7Days: number; newLastDays: number; withoutSignupDate: number; withInterests: number; byPlan: { planId: string; planName: string; count: number }[] };
  revenue: { hypothetical: boolean; payingMembers: number; monthlyRecurring: number; estimatedVariableCost: number; estimatedMargin: number; breakEvenSubscribers: number };
  usage: { month: string; comparisonsUsed: number; quotaTotal: number; activeMembers: number; byPlan: { planId: string; planName: string; used: number; quota: number; activeMembers: number }[] };
  signupsByDay: Day[]; comparisonsByDay: Day[]; collectionByDay: { date: string; kept: number; discarded: number }[];
  content: { feedItemsLastDays: number; discardedLastDays: number; stories: number; corroboratedStories: number; comparisons: number; videosReady: number; lastCollectedAt: string | null };
  interests: { topic: string; label: string; members: number }[];
  newsByTopic: { topic: string; label: string; count: number }[];
  topSources: { sourceName: string; kept: number; discarded: number }[];
  community: { posts: number; hiddenPosts: number; openReports: number; savedPosts: number };
}

const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const num = (n: number) => n.toLocaleString('pt-BR');
const shortDay = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
// Escala "bonita" para o eixo: 1, 2, 5 × 10^n, nunca menor que 1.
const niceMax = (v: number) => { if (v <= 1) return 1; const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 5, 10].map(m => m * p).find(m => m >= v)!; };

@Component({
  selector: 'app-admin', standalone: true, imports: [FormsModule, RouterLink],
  styles: [`
    /* Cores só dos gráficos (paleta de referência validada para daltonismo). Trocar aqui quando a paleta oficial chegar. */
    :host { --chart-1: #257de0; --chart-2: #f47230; --chart-3: #00b894; }
    :host-context(html.dark) { --chart-1: #338ced; --chart-2: #e76624; --chart-3: #00a888; }
    .bar { background: var(--chart-1); border-radius: 4px 4px 0 0; }
    .bar-2 { background: var(--chart-2); }
    .hbar { background: var(--chart-1); border-radius: 0 4px 4px 0; }
    .swatch { display: inline-block; width: .7rem; height: .7rem; border-radius: 2px; vertical-align: -1px; }
    .col:hover .bar, .col:focus-visible .bar { filter: brightness(1.12); }
    .tip { pointer-events: none; }
    .col:hover .tip, .col:focus-visible .tip { opacity: 1; }
  `],
  template: `
  @if (!auth.user()) {
    <h1 class="text-4xl font-bold">Painel administrativo</h1>
    <p class="mt-3 text-muted">Entre com uma conta administradora para ver o painel.</p>
    <a routerLink="/entrar" class="mt-4 inline-flex min-h-10 px-4 items-center rounded-ctl bg-accent font-medium">Entrar</a>
  } @else if (!auth.user()!.isAdmin) {
    <h1 class="text-4xl font-bold">Painel administrativo</h1>
    <p class="mt-3 text-muted" role="alert">Sua conta não tem acesso de administrador. Peça a um administrador para promovê-la.</p>
  } @else {
  <div class="flex flex-wrap items-end gap-4 justify-between">
    <div>
      <h1 class="text-4xl font-bold">Painel administrativo</h1>
      <p class="mt-2 text-muted text-sm max-w-2xl">Membros, planos, uso e coleta em um só lugar. A receita é hipotética: não há cobrança real nesta versão; o plano é trocado aqui pelo administrador.</p>
    </div>
    <div class="flex gap-1 p-1 rounded-ctl border border-line bg-surface text-sm" role="tablist" aria-label="Seções do painel">
      <button role="tab" [attr.aria-selected]="tab() === 'overview'" class="min-h-10 px-4 rounded-ctl" [class.bg-accent]="tab() === 'overview'" (click)="tab.set('overview')">Visão geral</button>
      <button role="tab" [attr.aria-selected]="tab() === 'members'" class="min-h-10 px-4 rounded-ctl" [class.bg-accent]="tab() === 'members'" (click)="openMembers()">Membros</button>
      <a routerLink="/personalizado" class="min-h-10 px-4 inline-flex items-center rounded-ctl">Moderação ↗</a>
    </div>
  </div>

  @if (tab() === 'overview') {
    <div class="mt-6 flex flex-wrap items-center gap-3 text-sm">
      <span class="text-muted">Período dos gráficos:</span>
      @for (d of [7, 30, 90]; track d) {
        <button class="min-h-9 px-3 rounded-ctl border border-line" [class.bg-accent]="days() === d" [attr.aria-pressed]="days() === d" (click)="setDays(d)">{{ d }} dias</button>
      }
      <button class="min-h-9 px-3 rounded-ctl border border-line ml-auto" (click)="loadStats()" [disabled]="loading()">{{ loading() ? 'Atualizando…' : 'Atualizar' }}</button>
    </div>
    @if (statsErr()) { <p class="mt-6 text-diff" role="alert">{{ statsErr() }}</p> }
    @if (stats(); as s) {
      <section class="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3" aria-label="Indicadores principais">
        <div class="p-4 rounded-card border border-line bg-surface">
          <p class="text-xs text-muted">Membros</p><p class="mt-1 font-serif text-3xl font-bold">{{ n(s.members.total) }}</p>
          <p class="text-xs text-muted">+{{ n(s.members.newLast7Days) }} em 7 dias · {{ n(s.members.admins) }} admin</p>
        </div>
        <div class="p-4 rounded-card border border-line bg-surface">
          <p class="text-xs text-muted">Assinantes Plus</p><p class="mt-1 font-serif text-3xl font-bold">{{ n(s.revenue.payingMembers) }}</p>
          <p class="text-xs text-muted">{{ pct(s.revenue.payingMembers, s.members.total) }} dos membros · equilíbrio com {{ n(s.revenue.breakEvenSubscribers) }}</p>
        </div>
        <div class="p-4 rounded-card border border-line bg-surface">
          <p class="text-xs text-muted">Receita mensal (hipotética)</p><p class="mt-1 font-serif text-3xl font-bold">{{ money(s.revenue.monthlyRecurring) }}</p>
          <p class="text-xs text-muted">Margem estimada {{ money(s.revenue.estimatedMargin) }}</p>
        </div>
        <div class="p-4 rounded-card border border-line bg-surface">
          <p class="text-xs text-muted">Comparações em {{ s.usage.month }}</p><p class="mt-1 font-serif text-3xl font-bold">{{ n(s.usage.comparisonsUsed) }}</p>
          <p class="text-xs text-muted">de {{ n(s.usage.quotaTotal) }} disponíveis · {{ n(s.usage.activeMembers) }} membro(s) ativo(s)</p>
        </div>
        <div class="p-4 rounded-card border border-line bg-surface">
          <p class="text-xs text-muted">Notícias coletadas ({{ s.days }} dias)</p><p class="mt-1 font-serif text-3xl font-bold">{{ n(s.content.feedItemsLastDays) }}</p>
          <p class="text-xs text-muted">{{ n(s.content.discardedLastDays) }} descartadas na triagem</p>
        </div>
        <div class="p-4 rounded-card border border-line bg-surface">
          <p class="text-xs text-muted">Histórias com 2+ fontes</p><p class="mt-1 font-serif text-3xl font-bold">{{ n(s.content.corroboratedStories) }}</p>
          <p class="text-xs text-muted">de {{ n(s.content.stories) }} histórias · {{ n(s.content.videosReady) }} vídeos prontos</p>
        </div>
        <div class="p-4 rounded-card border border-line bg-surface">
          <p class="text-xs text-muted">Membros com interesses</p><p class="mt-1 font-serif text-3xl font-bold">{{ n(s.members.withInterests) }}</p>
          <p class="text-xs text-muted">{{ pct(s.members.withInterests, s.members.total) }} concluíram o onboarding</p>
        </div>
        <div class="p-4 rounded-card border border-line bg-surface">
          <p class="text-xs text-muted">Denúncias abertas</p><p class="mt-1 font-serif text-3xl font-bold">{{ n(s.community.openReports) }}</p>
          <p class="text-xs text-muted">{{ n(s.community.posts) }} publicações · {{ n(s.community.hiddenPosts) }} ocultas</p>
        </div>
      </section>

      <div class="mt-6 grid lg:grid-cols-2 gap-4">
        <section class="p-4 rounded-card border border-line bg-surface">
          <h2 class="text-lg font-bold">Novos cadastros por dia</h2>
          <p class="text-xs text-muted">Últimos {{ s.days }} dias, horário de Brasília. Total no período: {{ n(s.members.newLastDays) }}.</p>
          <div class="mt-4 relative h-40 flex items-end gap-[2px] border-b border-line" role="img" [attr.aria-label]="'Cadastros por dia, máximo ' + maxOf(s.signupsByDay)">
            @for (d of s.signupsByDay; track d.date) {
              <div class="col relative flex-1 h-full flex items-end" tabindex="0" [attr.aria-label]="day(d.date) + ': ' + d.count + ' cadastros'">
                <div class="bar w-full" [style.height.%]="h(d.count, s.signupsByDay)" [style.min-height.px]="d.count ? 2 : 0"></div>
                <span class="tip absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs px-2 py-1 rounded-ctl bg-ink text-paper opacity-0 z-10">{{ day(d.date) }}: {{ d.count }}</span>
              </div>
            }
          </div>
          <div class="mt-1 flex justify-between text-xs text-muted"><span>{{ day(s.signupsByDay[0].date) }}</span><span>máx. {{ maxOf(s.signupsByDay) }}</span><span>{{ day(s.signupsByDay[s.signupsByDay.length - 1].date) }}</span></div>
          @if (s.members.withoutSignupDate) { <p class="mt-2 text-xs text-muted">{{ n(s.members.withoutSignupDate) }} contas foram criadas antes do registro da data de cadastro e não aparecem no gráfico.</p> }
        </section>

        <section class="p-4 rounded-card border border-line bg-surface">
          <h2 class="text-lg font-bold">Comparações geradas por dia</h2>
          <p class="text-xs text-muted">Comparações salvas (sob demanda e pela auditoria automática). Total geral: {{ n(s.content.comparisons) }}.</p>
          <div class="mt-4 relative h-40 flex items-end gap-[2px] border-b border-line" role="img" [attr.aria-label]="'Comparações por dia, máximo ' + maxOf(s.comparisonsByDay)">
            @for (d of s.comparisonsByDay; track d.date) {
              <div class="col relative flex-1 h-full flex items-end" tabindex="0" [attr.aria-label]="day(d.date) + ': ' + d.count + ' comparações'">
                <div class="bar w-full" [style.height.%]="h(d.count, s.comparisonsByDay)" [style.min-height.px]="d.count ? 2 : 0"></div>
                <span class="tip absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs px-2 py-1 rounded-ctl bg-ink text-paper opacity-0 z-10">{{ day(d.date) }}: {{ d.count }}</span>
              </div>
            }
          </div>
          <div class="mt-1 flex justify-between text-xs text-muted"><span>{{ day(s.comparisonsByDay[0].date) }}</span><span>máx. {{ maxOf(s.comparisonsByDay) }}</span><span>{{ day(s.comparisonsByDay[s.comparisonsByDay.length - 1].date) }}</span></div>
        </section>

        <section class="p-4 rounded-card border border-line bg-surface lg:col-span-2">
          <div class="flex flex-wrap items-baseline gap-x-4">
            <h2 class="text-lg font-bold">Coleta de notícias por dia</h2>
            <p class="text-xs"><span class="swatch" style="background:var(--chart-1)"></span> Aprovadas na triagem &nbsp; <span class="swatch" style="background:var(--chart-2)"></span> Descartadas</p>
          </div>
          <p class="text-xs text-muted">Última coleta: {{ s.content.lastCollectedAt ? when(s.content.lastCollectedAt) : 'nenhuma' }}.</p>
          <div class="mt-4 relative h-44 flex items-end gap-[2px] border-b border-line" role="img" aria-label="Notícias coletadas por dia, aprovadas e descartadas">
            @for (d of s.collectionByDay; track d.date) {
              <div class="col relative flex-1 h-full flex flex-col justify-end" tabindex="0" [attr.aria-label]="day(d.date) + ': ' + d.kept + ' aprovadas e ' + d.discarded + ' descartadas'">
                <div class="bar bar-2 w-full" [style.height.%]="hc(d.discarded, s)" [style.min-height.px]="d.discarded ? 2 : 0" style="margin-bottom:2px"></div>
                <div class="bar w-full" style="border-radius:0" [style.height.%]="hc(d.kept, s)" [style.min-height.px]="d.kept ? 2 : 0"></div>
                <span class="tip absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs px-2 py-1 rounded-ctl bg-ink text-paper opacity-0 z-10">{{ day(d.date) }}: {{ d.kept }} / {{ d.discarded }}</span>
              </div>
            }
          </div>
          <div class="mt-1 flex justify-between text-xs text-muted"><span>{{ day(s.collectionByDay[0].date) }}</span><span>{{ day(s.collectionByDay[s.collectionByDay.length - 1].date) }}</span></div>
        </section>

        <section class="p-4 rounded-card border border-line bg-surface">
          <h2 class="text-lg font-bold">Interesses dos membros</h2>
          <p class="text-xs text-muted">Quantos membros escolheram cada tema no onboarding.</p>
          <ul class="mt-3 space-y-2">
            @for (t of s.interests; track t.topic) {
              <li class="grid grid-cols-[minmax(7rem,11rem)_1fr_2.5rem] items-center gap-2 text-sm">
                <span class="truncate">{{ t.label }}</span>
                <span class="h-3 rounded-sm" style="background:color-mix(in srgb, var(--line) 50%, transparent)"><span class="hbar block h-3" [style.width.%]="w(t.members, maxMembers(s))"></span></span>
                <span class="text-right tabular-nums">{{ t.members }}</span>
              </li>
            }
          </ul>
        </section>

        <section class="p-4 rounded-card border border-line bg-surface">
          <h2 class="text-lg font-bold">Notícias aprovadas por tema</h2>
          <p class="text-xs text-muted">Oferta de conteúdo nos últimos {{ s.days }} dias. Compare com os interesses ao lado.</p>
          <ul class="mt-3 space-y-2">
            @for (t of s.newsByTopic; track t.topic) {
              <li class="grid grid-cols-[minmax(7rem,11rem)_1fr_3rem] items-center gap-2 text-sm">
                <span class="truncate">{{ t.label }}</span>
                <span class="h-3 rounded-sm" style="background:color-mix(in srgb, var(--line) 50%, transparent)"><span class="hbar block h-3" [style.width.%]="w(t.count, s.newsByTopic[0].count)"></span></span>
                <span class="text-right tabular-nums">{{ n(t.count) }}</span>
              </li>
            } @empty { <li class="text-sm text-muted">Nenhuma notícia no período.</li> }
          </ul>
        </section>

        <section class="p-4 rounded-card border border-line bg-surface">
          <h2 class="text-lg font-bold">Fontes que mais publicaram</h2>
          <p class="text-xs text-muted">Aprovadas e descartadas por fonte, últimos {{ s.days }} dias.</p>
          <table class="mt-3 w-full text-sm">
            <thead><tr class="text-left text-xs text-muted"><th class="font-normal py-1">Fonte</th><th class="font-normal text-right">Aprovadas</th><th class="font-normal text-right">Descartadas</th></tr></thead>
            <tbody>
              @for (src of s.topSources; track src.sourceName) {
                <tr class="border-t border-line"><td class="py-1.5">{{ src.sourceName }}</td><td class="text-right tabular-nums">{{ n(src.kept) }}</td><td class="text-right tabular-nums">{{ n(src.discarded) }}</td></tr>
              } @empty { <tr><td colspan="3" class="py-2 text-muted">Nenhuma coleta no período.</td></tr> }
            </tbody>
          </table>
        </section>

        <section class="p-4 rounded-card border border-line bg-surface">
          <h2 class="text-lg font-bold">Planos e uso no mês</h2>
          <p class="text-xs text-muted">Uso da quota de comparações por plano em {{ s.usage.month }}.</p>
          <table class="mt-3 w-full text-sm">
            <thead><tr class="text-left text-xs text-muted"><th class="font-normal py-1">Plano</th><th class="font-normal text-right">Membros</th><th class="font-normal text-right">Ativos</th><th class="font-normal text-right">Uso / quota</th></tr></thead>
            <tbody>
              @for (p of s.usage.byPlan; track p.planId) {
                <tr class="border-t border-line">
                  <td class="py-1.5">{{ p.planName }}</td>
                  <td class="text-right tabular-nums">{{ n(planCount(s, p.planId)) }}</td>
                  <td class="text-right tabular-nums">{{ n(p.activeMembers) }}</td>
                  <td class="text-right tabular-nums">{{ n(p.used) }} / {{ n(p.quota) }} <span class="text-muted">({{ pct(p.used, p.quota) }})</span></td>
                </tr>
              }
            </tbody>
          </table>
          <p class="mt-3 text-xs text-muted">Custo variável estimado no mês: {{ money(s.revenue.estimatedVariableCost) }} (hipótese de custo por comparação em docs/RENTABILIDADE.md).</p>
        </section>
      </div>
      <p class="mt-4 text-xs text-muted">Gerado em {{ when(s.generatedAt) }}. Os números vêm direto do banco; nenhum dado pessoal aparece nos gráficos.</p>
    } @else if (loading()) { <p class="mt-6 text-muted" role="status">Carregando indicadores…</p> }
  }

  @if (tab() === 'members') {
    <form class="mt-6 flex flex-wrap gap-3 items-end text-sm" (ngSubmit)="search(1)">
      <label class="block">Buscar por nome ou e-mail<input name="q" [(ngModel)]="q" class="mt-1 block w-64 max-w-full px-3 py-2 rounded-ctl border border-line bg-surface"></label>
      <label class="block">Plano<select name="plan" [(ngModel)]="plan" (change)="search(1)" class="mt-1 block px-3 py-2 rounded-ctl border border-line bg-surface"><option value="">Todos</option><option value="free">Grátis</option><option value="plus">Plus</option></select></label>
      <label class="block">Acesso<select name="adm" [(ngModel)]="adminFilter" (change)="search(1)" class="mt-1 block px-3 py-2 rounded-ctl border border-line bg-surface"><option value="">Todos</option><option value="true">Administradores</option><option value="false">Membros comuns</option></select></label>
      <button class="min-h-10 px-4 rounded-ctl bg-accent font-medium">Buscar</button>
      <button type="button" class="min-h-10 px-4 rounded-ctl border border-line ml-auto" (click)="exportCsv()" [disabled]="exporting()">{{ exporting() ? 'Exportando…' : 'Exportar CSV' }}</button>
    </form>
    @if (msg()) { <p class="mt-4 text-sm" role="status">{{ msg() }}</p> }
    @if (membersErr()) { <p class="mt-4 text-sm text-diff" role="alert">{{ membersErr() }}</p> }
    <div class="mt-4 overflow-x-auto rounded-card border border-line bg-surface">
      <table class="w-full text-sm min-w-[46rem]">
        <thead><tr class="text-left text-xs text-muted border-b border-line">
          <th class="font-normal p-3">Membro</th><th class="font-normal p-3">Cadastro</th><th class="font-normal p-3">Uso no mês</th><th class="font-normal p-3">Plano</th><th class="font-normal p-3">Administrador</th>
        </tr></thead>
        <tbody>
          @for (m of members(); track m.id) {
            <tr class="border-t border-line align-middle">
              <td class="p-3"><b class="font-medium">{{ m.displayName }}</b><br><span class="text-muted">{{ m.email }}</span>@if (m.id === auth.user()!.id) { <span class="ml-1 text-xs text-muted">(você)</span> }</td>
              <td class="p-3 whitespace-nowrap">{{ m.createdAt ? when(m.createdAt) : '—' }}</td>
              <td class="p-3 whitespace-nowrap tabular-nums">{{ m.usedThisMonth }} de {{ m.quota }}<br><span class="text-xs text-muted">{{ m.interests }} interesses</span></td>
              <td class="p-3">
                <label class="sr-only" [attr.for]="'plan-' + m.id">Plano de {{ m.displayName }}</label>
                <select [id]="'plan-' + m.id" class="px-2 py-1.5 rounded-ctl border border-line bg-surface" [ngModel]="m.planId" (ngModelChange)="setPlan(m, $event)" [disabled]="busy() === m.id">
                  <option value="free">Grátis</option><option value="plus">Plus (pagante)</option>
                </select>
              </td>
              <td class="p-3">
                <label class="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" [checked]="m.isAdmin" (change)="setAdmin(m, $any($event.target).checked, $event)" [disabled]="busy() === m.id || m.id === auth.user()!.id">
                  {{ m.isAdmin ? 'Sim' : 'Não' }}
                </label>
              </td>
            </tr>
          } @empty { <tr><td colspan="5" class="p-4 text-muted">{{ loading() ? 'Carregando…' : 'Nenhum membro encontrado.' }}</td></tr> }
        </tbody>
      </table>
    </div>
    <div class="mt-3 flex items-center gap-3 text-sm">
      <span class="text-muted">{{ total() }} membro(s) · página {{ page() }} de {{ pages() }}</span>
      <button class="min-h-9 px-3 rounded-ctl border border-line disabled:opacity-50" [disabled]="page() <= 1" (click)="search(page() - 1)">Anterior</button>
      <button class="min-h-9 px-3 rounded-ctl border border-line disabled:opacity-50" [disabled]="page() >= pages()" (click)="search(page() + 1)">Próxima</button>
    </div>
    <p class="mt-4 text-xs text-muted max-w-2xl">Trocar o plano libera ou retira na hora a quota e os temas do Plus. Remover o acesso de administrador vale imediatamente; para ganhar acesso, a pessoa precisa sair e entrar de novo. Você não pode remover o seu próprio acesso.</p>
  }
  }`,
})
export class AdminPage implements OnInit {
  auth = inject(Auth);
  private http = inject(HttpClient);
  tab = signal<'overview' | 'members'>('overview');
  days = signal(30);
  stats = signal<AdminStats | null>(null);
  statsErr = signal('');
  loading = signal(false);
  members = signal<AdminMember[]>([]);
  total = signal(0); page = signal(1); pageSize = 25;
  pages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize)));
  membersErr = signal(''); msg = signal(''); busy = signal(''); exporting = signal(false);
  q = ''; plan = ''; adminFilter = '';

  n = num; money = brl; day = shortDay;
  when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0) + '%';
  maxOf = (d: Day[]) => Math.max(0, ...d.map(x => x.count));
  h = (v: number, d: Day[]) => (v / niceMax(this.maxOf(d))) * 100;
  hc = (v: number, s: AdminStats) => (v / niceMax(Math.max(0, ...s.collectionByDay.map(x => x.kept + x.discarded)))) * 96;
  w = (v: number, max: number) => (max ? (v / max) * 100 : 0);
  maxMembers = (s: AdminStats) => Math.max(0, ...s.interests.map(x => x.members));
  planCount = (s: AdminStats, id: string) => s.members.byPlan.find(p => p.planId === id)?.count ?? 0;

  async ngOnInit() {
    await this.auth.refresh();
    if (this.auth.user()?.isAdmin) await this.loadStats();
  }

  setDays(d: number) { this.days.set(d); this.loadStats(); }

  async loadStats() {
    this.loading.set(true); this.statsErr.set('');
    try { this.stats.set(await firstValueFrom(this.http.get<AdminStats>('/api/admin/stats', { params: { days: this.days() } }))); }
    catch (e: any) { this.statsErr.set(e?.status === 403 ? 'Seu acesso de administrador foi removido. Saia e entre novamente.' : 'Não foi possível carregar os indicadores. Tente atualizar.'); }
    finally { this.loading.set(false); }
  }

  openMembers() { this.tab.set('members'); if (!this.members().length) this.search(1); }

  private params(page: number, pageSize = this.pageSize) {
    const p: Record<string, string | number> = { page, pageSize };
    if (this.q.trim()) p['search'] = this.q.trim();
    if (this.plan) p['plan'] = this.plan;
    if (this.adminFilter) p['isAdmin'] = this.adminFilter;
    return p;
  }

  async search(page: number) {
    this.loading.set(true); this.membersErr.set('');
    try {
      const r = await firstValueFrom(this.http.get<MembersPage>('/api/admin/members', { params: this.params(page) }));
      this.members.set(r.items); this.total.set(r.total); this.page.set(r.page);
    } catch { this.membersErr.set('Não foi possível carregar os membros.'); }
    finally { this.loading.set(false); }
  }

  async setPlan(m: AdminMember, planId: string) {
    if (planId === m.planId) return;
    this.busy.set(m.id); this.msg.set(''); this.membersErr.set('');
    try {
      await firstValueFrom(this.http.put(`/api/admin/members/${m.id}/plan`, { planId }));
      this.msg.set(`${m.displayName} agora está no plano ${planId === 'plus' ? 'Plus' : 'Grátis'}.`);
      if (m.id === this.auth.user()?.id) await this.auth.refresh();
      await this.search(this.page());
    } catch { this.membersErr.set('Não foi possível alterar o plano.'); await this.search(this.page()); }
    finally { this.busy.set(''); }
  }

  async setAdmin(m: AdminMember, isAdmin: boolean, ev: Event) {
    const action = isAdmin ? `Dar acesso de administrador a ${m.displayName}?` : `Remover o acesso de administrador de ${m.displayName}?`;
    if (!confirm(action)) { (ev.target as HTMLInputElement).checked = m.isAdmin; return; }
    this.busy.set(m.id); this.msg.set(''); this.membersErr.set('');
    try {
      await firstValueFrom(this.http.put(`/api/admin/members/${m.id}/admin`, { isAdmin }));
      this.msg.set(isAdmin ? `${m.displayName} agora é administrador(a). Peça para sair e entrar de novo.` : `${m.displayName} não é mais administrador(a).`);
      await this.search(this.page());
    } catch (e: any) { this.membersErr.set(e?.error?.error ?? 'Não foi possível alterar o acesso.'); await this.search(this.page()); }
    finally { this.busy.set(''); }
  }

  // Exporta todos os membros do filtro atual. Contém e-mails: guarde só onde a equipe autorizar (LGPD).
  async exportCsv() {
    this.exporting.set(true); this.membersErr.set('');
    try {
      const all: AdminMember[] = [];
      for (let page = 1; page <= 200; page++) {
        const r = await firstValueFrom(this.http.get<MembersPage>('/api/admin/members', { params: this.params(page, 100) }));
        all.push(...r.items);
        if (all.length >= r.total || !r.items.length) break;
      }
      const esc = (v: unknown) => { const s = String(v ?? ''); return /^[=+\-@]/.test(s) ? `"'${s.replace(/"/g, '""')}"` : `"${s.replace(/"/g, '""')}"`; };
      const lines = [['nome', 'email', 'plano', 'administrador', 'cadastro', 'uso_no_mes', 'quota', 'interesses'].join(';'),
        ...all.map(m => [m.displayName, m.email, m.planId, m.isAdmin ? 'sim' : 'nao', m.createdAt ?? '', m.usedThisMonth, m.quota, m.interests].map(esc).join(';'))];
      const url = URL.createObjectURL(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a'); a.href = url; a.download = `coreletter-membros-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
      URL.revokeObjectURL(url);
    } catch { this.membersErr.set('Não foi possível exportar.'); }
    finally { this.exporting.set(false); }
  }
}
