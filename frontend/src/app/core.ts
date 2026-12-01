import { Injectable, inject, signal, effect, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface Item { id: string; sourceId: string; sourceName: string; topic: string; url: string; title: string; summary: string; publishedAt?: string | null; collectedAt: string }
export interface StoryDto { id: string; title: string; topic: string; sourceCount: number; lastPublishedAt: string; items: { id: string; sourceName: string; url: string; title: string }[] }
export type Status = 'concordante' | 'divergente' | 'unica_fonte' | 'evidencia_insuficiente';
export interface Claim { id: string; text: string; status: Status; evidence: { itemId: string; quote: string }[] }
export interface Comparison { simulated: boolean; sources: { itemId: string; sourceName: string }[]; claims: Claim[]; summary: { concordantes: number; divergentes: number; unicaFonte: number; evidenciaInsuficiente: number }; limitations: string[] }
export interface User { id: string; email: string; displayName: string; isAdmin: boolean }
export interface Usage { planId: string; planName: string; used: number; quota: number }
export interface PlanDto { id: string; name: string; monthlyPrice: number; monthlyComparisons: number }
export interface Page<T> { items: T[]; total: number }

export const TOPICS: [string, string][] = [['tecnologia', 'Tecnologia'], ['ia', 'IA'], ['ciencia', 'Ciência'], ['espaco', 'Espaço'], ['curiosidades', 'Curiosidades'], ['brasil-e-mundo', 'Brasil e mundo'], ['economia', 'Economia']];

const q = (o: Record<string, string | number>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v != null));

@Injectable({ providedIn: 'root' })
export class Api {
  private h = inject(HttpClient);
  news(topic = '') { return firstValueFrom(this.h.get<Page<Item>>('/api/news', { params: q({ topic, pageSize: 30 }) })); }
  stories(topic = '') { return firstValueFrom(this.h.get<Page<StoryDto>>('/api/stories', { params: q({ topic, minSources: 2, pageSize: 12 }) })); }
  // Comparação já feita é pública. Sem ela, só quem está logado pede uma nova (gasta 1 uso do plano). null = precisa entrar.
  async compare(id: string, logged: boolean): Promise<Comparison | null> {
    try { return (await firstValueFrom(this.h.get<{ comparison: Comparison }>(`/api/stories/${id}/comparison`))).comparison; }
    catch (e: any) { if (e.status !== 404) throw e; }
    if (!logged) return null;
    const r = await firstValueFrom(this.h.post<{ comparison: Comparison }>('/api/comparisons', { storyId: id }, { headers: { 'Idempotency-Key': crypto.randomUUID() } }));
    return r.comparison;
  }
  plans() { return firstValueFrom(this.h.get<{ plans: PlanDto[] }>('/api/plans')); }
  me() { return firstValueFrom(this.h.get<User>('/api/auth/me')); }
  usage() { return firstValueFrom(this.h.get<Usage>('/api/me/usage')); }
  auth(path: 'login' | 'register', body: object) { return firstValueFrom(this.h.post<User>(`/api/auth/${path}`, body)); }
  logout() { return firstValueFrom(this.h.post('/api/auth/logout', {})); }
}

@Injectable({ providedIn: 'root' })
export class Auth {
  private api = inject(Api);
  user = signal<User | null>(null);
  usage = signal<Usage | null>(null);
  // Resolve quando a sessão inicial (/auth/me) foi verificada. Telas que dependem do usuário aguardam isto.
  readonly ready: Promise<void>;
  constructor() { this.ready = this.refresh(); }
  async refresh() {
    try { this.user.set(await this.api.me()); this.usage.set(await this.api.usage().catch(() => null)); }
    catch { this.user.set(null); this.usage.set(null); }
  }
  async enter(path: 'login' | 'register', body: object) { this.user.set(await this.api.auth(path, body)); this.usage.set(await this.api.usage().catch(() => null)); }
  async leave() { await this.api.logout(); this.user.set(null); this.usage.set(null); }
}

export type FilterId = 'normal' | 'luz-azul' | 'deuteranopia' | 'protanopia' | 'tritanopia' | 'contraste';
export const THEMES: { id: string; name: string; desc: string; plus: boolean; swatch?: string[] }[] = [
  { id: 'padrao', name: 'Padrão', desc: 'Limpo e calmo, em azul-noite', plus: false },
  { id: 'jornal', name: 'Jornal antigo', desc: 'Papel envelhecido e serifa clássica', plus: true },
  { id: 'editorial', name: 'Editorial', desc: 'Preto no branco, linhas finas', plus: true },
  { id: 'streaming', name: 'Streaming', desc: 'Imersivo, com cores vivas', plus: true },
  { id: 'aurora', name: 'Aurora', desc: 'Gradiente violeta, rosa e laranja', plus: true, swatch: ['#6D28D9', '#BE185D', '#C2410C'] },
  { id: 'oceano', name: 'Oceano', desc: 'Gradiente azul profundo e verde-água', plus: true, swatch: ['#1D4ED8', '#0369A1', '#0F766E'] },
  { id: 'por-do-sol', name: 'Pôr do sol', desc: 'Gradiente vermelho, laranja e magenta', plus: true, swatch: ['#BE123C', '#C2410C', '#9D174D'] },
];
export const FILTERS: [FilterId, string][] = [['normal', 'Normal'], ['luz-azul', 'Conforto noturno (luz azul)'], ['deuteranopia', 'Deuteranopia'], ['protanopia', 'Protanopia'], ['tritanopia', 'Tritanopia'], ['contraste', 'Alto contraste']];

@Injectable({ providedIn: 'root' })
export class Theme {
  private auth = inject(Auth);
  dark = signal(localStorage.getItem('cl_dark') === '1');
  chosen = signal(localStorage.getItem('cl_theme') || 'padrao');
  filter = signal<FilterId>((localStorage.getItem('cl_filter') as FilterId) || 'normal');
  open = signal(false);
  isPlus = () => this.auth.usage()?.planId === 'plus';
  // RN01: no Free só o tema padrão; no Plus, todos. Se o plano cair, o tema escolhido fica guardado mas não é aplicado.
  locked = (id: string) => !!THEMES.find(t => t.id === id)?.plus && !this.isPlus();
  active = computed(() => (this.locked(this.chosen()) ? 'padrao' : this.chosen()));
  constructor() {
    effect(() => {
      const r = document.documentElement;
      r.dataset['theme'] = this.active();
      r.classList.toggle('dark', this.dark());
      for (const [f] of FILTERS) r.classList.toggle('f-' + f, this.filter() === f);
      localStorage.setItem('cl_dark', this.dark() ? '1' : '0');
      localStorage.setItem('cl_theme', this.chosen());
      localStorage.setItem('cl_filter', this.filter());
    });
  }
}

// A API só guarda "salvos" de posts da comunidade, não de notícias: por enquanto as guardadas ficam neste navegador.
@Injectable({ providedIn: 'root' })
export class Saved {
  items = signal<Item[]>(JSON.parse(localStorage.getItem('cl_saved') || '[]'));
  has = (id: string) => this.items().some(i => i.id === id);
  toggle(it: Item) {
    this.items.update(l => this.has(it.id) ? l.filter(i => i.id !== it.id) : [it, ...l]);
    localStorage.setItem('cl_saved', JSON.stringify(this.items()));
  }
}

export interface VideoRequest { title: string; url: string; durationSeconds?: number | null; transcript?: string | null }

// Estado do player em modal. O componente <app-video-modal> (montado uma vez no App) lê este sinal.
@Injectable({ providedIn: 'root' })
export class VideoPlayer {
  current = signal<VideoRequest | null>(null);
  private opener: HTMLElement | null = null;
  open(v: VideoRequest) {
    this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.current.set(v);
  }
  close() {
    this.current.set(null);
    // Devolve o foco ao botão que abriu o modal (acessibilidade por teclado/leitor de tela).
    const el = this.opener; this.opener = null;
    if (el?.isConnected) queueMicrotask(() => el.focus());
  }
}

export function ago(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return 'agora';
  if (m < 60) return `há ${m} min`;
  if (m < 1440) return `há ${Math.round(m / 60)} h`;
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}
export function dayLabel(d: Date) {
  const t = new Date(), y = new Date(); y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return 'Hoje';
  if (d.toDateString() === y.toDateString()) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });
}
