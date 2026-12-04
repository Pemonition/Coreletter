import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Auth } from './core';
import { LikeKind, LikeState, MAX_IDS, chunk, likeKey, toggled } from './like-utils';

interface LikeDto { id: string; count: number; liked: boolean }

/**
 * Curtidas (contrato "Curtidas v1" em API.md do backend).
 * - Os botões pedem o estado dos seus cards com `want()`; os pedidos são agrupados em um único
 *   GET /api/likes por tipo (máx. 50 ids), sem alterar nenhuma listagem existente.
 * - Curtir/descurtir é otimista (atualiza na hora) e volta ao valor anterior se a API falhar.
 * - Se a API ainda não tem o recurso (404), `available` vira false e os botões somem sem quebrar a tela.
 */
@Injectable({ providedIn: 'root' })
export class Likes {
  private http = inject(HttpClient);
  private auth = inject(Auth);
  private router = inject(Router);

  private states = signal<Record<string, LikeState>>({});
  available = signal(true);
  // Muda quando a sessão troca (entrar/sair): o campo "liked" depende de quem está logado.
  epoch = signal(0);
  // Chave da última escrita que falhou (o botão correspondente avisa por leitor de tela).
  failedKey = signal('');

  private requested = new Set<string>();
  private queue = new Map<LikeKind, Set<string>>();
  private scheduled = false;
  private busy = new Set<string>();
  private started = false;
  private lastUser: string | null = null;
  private failTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    void this.auth.ready.then(() => { this.lastUser = this.auth.user()?.id ?? null; this.started = true; });
    effect(() => {
      const id = this.auth.user()?.id ?? null;
      untracked(() => {
        if (!this.started || id === this.lastUser) return;
        this.lastUser = id;
        this.requested.clear();
        this.states.set({});
        this.epoch.update(n => n + 1);
      });
    });
  }

  get(kind: LikeKind, id: string): LikeState | undefined { return this.states()[likeKey(kind, id)]; }

  want(kind: LikeKind, id: string) {
    const key = likeKey(kind, id);
    if (!untracked(this.available) || this.requested.has(key) || key in untracked(this.states)) return;
    this.requested.add(key);
    let ids = this.queue.get(kind);
    if (!ids) { ids = new Set<string>(); this.queue.set(kind, ids); }
    ids.add(id);
    if (!this.scheduled) { this.scheduled = true; setTimeout(() => void this.flush(), 0); }
  }

  private async flush() {
    await this.auth.ready; // evita uma consulta de visitante logo antes de a sessão ser reconhecida
    this.scheduled = false;
    const batches = [...this.queue];
    this.queue.clear();
    for (const [kind, ids] of batches) {
      for (const part of chunk([...ids], MAX_IDS)) {
        try {
          const r = await firstValueFrom(this.http.get<{ items: LikeDto[] }>('/api/likes', { params: { kind, ids: part.join(',') } }));
          this.states.update(s => {
            const next = { ...s };
            for (const i of r.items) next[likeKey(kind, i.id)] = { count: i.count, liked: i.liked };
            return next;
          });
        } catch (e: any) {
          for (const id of part) this.requested.delete(likeKey(kind, id)); // permite nova tentativa
          if (e?.status === 404 || e?.status === 405) this.available.set(false);
        }
      }
    }
  }

  async toggle(kind: LikeKind, id: string) {
    if (!this.auth.user()) { await this.router.navigateByUrl('/entrar'); return; }
    const key = likeKey(kind, id);
    if (this.busy.has(key)) return;
    const previous = this.states()[key];
    if (!previous) return; // ainda carregando: o botão fica desabilitado nesse intervalo
    this.busy.add(key);
    this.failedKey.set('');
    this.set(key, toggled(previous));
    const url = `/api/likes/${kind}/${id}`;
    try {
      const dto = await firstValueFrom(previous.liked ? this.http.delete<LikeDto>(url) : this.http.put<LikeDto>(url, null));
      this.set(key, { count: dto.count, liked: dto.liked });
    } catch (e: any) {
      this.set(key, previous);
      if (e?.status === 401) await this.router.navigateByUrl('/entrar');
      else {
        this.failedKey.set(key);
        if (this.failTimer) clearTimeout(this.failTimer);
        this.failTimer = setTimeout(() => this.failedKey.set(''), 5000);
      }
    } finally { this.busy.delete(key); }
  }

  private set(key: string, state: LikeState) { this.states.update(s => ({ ...s, [key]: state })); }
}
