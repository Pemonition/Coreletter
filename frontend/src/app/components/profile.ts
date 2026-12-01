import { Component, signal, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from '../services/auth.service';
import { NewsService, PostItem } from '../services/news.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="max-w-4xl mx-auto px-6 py-12 space-y-8">
      @if (auth.currentUser(); as user) {
        <div class="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-8 shadow-sm flex flex-col md:flex-row items-center gap-6">
          <div class="w-24 h-24 rounded-2xl bg-[var(--accent)] text-white text-3xl font-bold flex items-center justify-center shadow-lg">
            {{ user.displayName.charAt(0).toUpperCase() }}
          </div>
          <div class="space-y-2 text-center md:text-left">
            <h1 class="text-2xl font-heading font-extrabold text-[var(--text-primary)]">{{ user.displayName }}</h1>
            <p class="text-xs text-[var(--text-secondary)]">{{ user.email }}</p>
            <div class="flex items-center justify-center md:justify-start gap-2 pt-2">
              <span class="px-3 py-1 rounded-full text-xs font-bold uppercase bg-[var(--accent)]/10 text-[var(--accent)]">
                Plano: {{ user.planId || 'free' }}
              </span>
              @if (user.isAdmin) {
                <span class="px-3 py-1 rounded-full text-xs font-bold uppercase bg-amber-500/10 text-amber-500">Administrador</span>
              }
            </div>
          </div>
        </div>

        <!-- Saved Posts -->
        <div class="space-y-4">
          <h2 class="text-xl font-heading font-bold text-[var(--text-primary)]">Itens Salvos nos Favoritos</h2>
          <div class="grid grid-cols-1 gap-4">
            @for (post of savedPosts(); track post.id) {
              <div class="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 shadow-sm flex items-center justify-between">
                <div>
                  <div class="text-[10px] font-bold uppercase text-[var(--accent)] mb-1">{{ post.topic }}</div>
                  <h3 class="font-heading font-bold text-base text-[var(--text-primary)] mb-1">
                    <a [href]="post.url" target="_blank" class="hover:underline">{{ post.title }}</a>
                  </h3>
                  <p class="text-xs text-[var(--text-secondary)]">{{ post.comment }}</p>
                </div>
                <button class="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold hover:bg-[var(--border-subtle)]" (click)="unsave(post.id)">
                  Remover
                </button>
              </div>
            } @empty {
              <div class="py-12 text-center text-xs text-[var(--text-secondary)] bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)]">
                Nenhum item salvo nos favoritos.
              </div>
            }
          </div>
        </div>
      }
    </div>
  `
})
export class ProfileComponent implements OnInit {
  auth = inject(AuthService);
  newsService = inject(NewsService);
  savedPosts = signal<PostItem[]>([]);

  async ngOnInit() {
    try {
      const res = await this.newsService.getSavedPosts();
      this.savedPosts.set(res.items);
    } catch {}
  }

  async unsave(postId: string) {
    try {
      await this.newsService.unsavePost(postId);
      this.savedPosts.update(list => list.filter(p => p.id !== postId));
    } catch {}
  }
}
