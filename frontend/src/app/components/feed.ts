import { Component, signal, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NewsService, FeedItem, StoryItem, PostItem } from '../services/news.service';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-feed',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="max-w-7xl mx-auto px-6 py-8 space-y-8">

      <!-- Top Bar / Tabs & Topic Filters -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">

        <!-- Tab Switcher -->
        <div class="flex items-center gap-2 p-1 rounded-xl bg-[var(--border-subtle)]/50 border border-[var(--border-subtle)] w-fit">
          <button
            class="px-5 py-2 rounded-lg text-xs font-bold transition-all"
            [class.bg-[var(--bg-surface)]]="activeTab() === 'news'"
            [class.text-[var(--text-primary)]]="activeTab() === 'news'"
            [class.shadow-sm]="activeTab() === 'news'"
            [class.text-[var(--text-secondary)]]="activeTab() !== 'news'"
            (click)="activeTab.set('news')"
          >
            📰 Notícias Coletadas
          </button>
          <button
            class="px-5 py-2 rounded-lg text-xs font-bold transition-all"
            [class.bg-[var(--bg-surface)]]="activeTab() === 'stories'"
            [class.text-[var(--text-primary)]]="activeTab() === 'stories'"
            [class.shadow-sm]="activeTab() === 'stories'"
            [class.text-[var(--text-secondary)]]="activeTab() !== 'stories'"
            (click)="activeTab.set('stories')"
          >
            🔍 Histórias & Comparações
          </button>
          <button
            class="px-5 py-2 rounded-lg text-xs font-bold transition-all"
            [class.bg-[var(--bg-surface)]]="activeTab() === 'posts'"
            [class.text-[var(--text-primary)]]="activeTab() === 'posts'"
            [class.shadow-sm]="activeTab() === 'posts'"
            [class.text-[var(--text-secondary)]]="activeTab() !== 'posts'"
            (click)="activeTab.set('posts')"
          >
            💬 Comunidade & Posts
          </button>
        </div>

        <!-- Topic Filter -->
        <div class="flex items-center gap-2">
          <input
            type="text"
            [(ngModel)]="searchTopic"
            (keyup.enter)="loadData()"
            placeholder="Filtrar por tópico..."
            class="px-4 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          />
          <button class="px-4 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-bold shadow hover:opacity-90 transition-opacity" (click)="loadData()">
            Buscar
          </button>
        </div>

      </div>

      <!-- Loading State -->
      @if (loading()) {
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          @for (i of [1,2,3,4,5,6]; track i) {
            <div class="h-64 rounded-2xl bg-[var(--border-subtle)]/30 animate-pulse border border-[var(--border-subtle)]"></div>
          }
        </div>
      } @else {

        <!-- TAB 1: NEWS -->
        @if (activeTab() === 'news') {
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            @for (item of newsList(); track item.id) {
              <div class="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
                <div>
                  <div class="flex items-center justify-between gap-2 mb-3">
                    <span class="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-[var(--border-subtle)] text-[var(--text-secondary)]">
                      {{ item.sourceName }}
                    </span>
                    <span class="text-xs font-semibold text-[var(--accent)] uppercase">{{ item.topic }}</span>
                  </div>
                  <h3 class="font-heading font-bold text-base text-[var(--text-primary)] mb-2 line-clamp-2 hover:underline">
                    <a [href]="item.url" target="_blank">{{ item.title }}</a>
                  </h3>
                  <p class="text-xs text-[var(--text-secondary)] line-clamp-3 mb-4">{{ item.summary }}</p>
                </div>
                <div class="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span>{{ item.publishedAt ? (item.publishedAt | date:'short') : (item.collectedAt | date:'short') }}</span>
                  <a [href]="item.url" target="_blank" class="font-bold text-[var(--accent)] hover:underline flex items-center gap-1">
                    Ler original &rarr;
                  </a>
                </div>
              </div>
            } @empty {
              <div class="col-span-full py-16 text-center text-[var(--text-secondary)]">
                Nenhuma notícia encontrada com este filtro.
              </div>
            }
          </div>
        }

        <!-- TAB 2: STORIES & COMPARISONS -->
        @if (activeTab() === 'stories') {
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            @for (story of storiesList(); track story.id) {
              <div class="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 shadow-sm flex flex-col justify-between">
                <div>
                  <div class="flex items-center justify-between gap-2 mb-3">
                    <span class="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-indigo-500/10 text-[var(--accent)]">
                      {{ story.sourceCount }} fontes corroboram
                    </span>
                    <span class="text-xs font-semibold text-[var(--text-secondary)] uppercase">{{ story.topic }}</span>
                  </div>
                  <h3 class="font-heading font-bold text-lg text-[var(--text-primary)] mb-3">
                    {{ story.title }}
                  </h3>
                  <div class="space-y-2 mb-6">
                    @for (src of story.items; track src.id) {
                      <div class="text-xs flex items-center justify-between py-1.5 px-3 rounded-lg bg-[var(--border-subtle)]/30">
                        <span class="font-semibold text-[var(--text-primary)]">{{ src.sourceName }}</span>
                        <a [href]="src.url" target="_blank" class="text-[var(--accent)] hover:underline truncate max-w-[200px]">{{ src.title }}</a>
                      </div>
                    }
                  </div>
                </div>
                <div>
                  <button
                    class="w-full py-3 rounded-xl bg-[var(--accent)] text-white text-xs font-bold shadow hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
                    (click)="openComparison(story)"
                  >
                    🔍 Comparar Fontes com IA
                  </button>
                </div>
              </div>
            } @empty {
              <div class="col-span-full py-16 text-center text-[var(--text-secondary)]">
                Nenhuma história com múltiplas fontes no momento.
              </div>
            }
          </div>
        }

        <!-- TAB 3: COMMUNITY POSTS -->
        @if (activeTab() === 'posts') {
          <div class="space-y-6">

            <!-- Create Post Box -->
            @if (auth.currentUser()) {
              <div class="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 shadow-sm space-y-4">
                <h3 class="font-heading font-bold text-sm text-[var(--text-primary)]">Compartilhar Artigo ou Descoberta</h3>
                <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input type="text" [(ngModel)]="newPost.title" placeholder="Título atraente..." class="px-4 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]" />
                  <input type="text" [(ngModel)]="newPost.url" placeholder="URL https://..." class="px-4 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]" />
                  <input type="text" [(ngModel)]="newPost.topic" placeholder="Tema (ex: tecnologia)" class="px-4 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]" />
                </div>
                <textarea [(ngModel)]="newPost.comment" placeholder="Seu comentário ou resumo analítico..." class="w-full px-4 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] h-20 resize-none"></textarea>
                <button class="px-6 py-2.5 rounded-xl bg-[var(--accent)] text-white text-xs font-bold shadow hover:opacity-95 transition-opacity" (click)="submitPost()">
                  Publicar na Comunidade
                </button>
              </div>
            }

            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
              @for (post of postsList(); track post.id) {
                <div class="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 shadow-sm flex flex-col justify-between">
                  <div>
                    <div class="flex items-center justify-between gap-2 mb-3">
                      <span class="text-xs font-bold text-[var(--text-secondary)]">Por {{ post.authorName }}</span>
                      <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-[var(--border-subtle)] text-[var(--text-secondary)]">{{ post.topic }}</span>
                    </div>
                    <h3 class="font-heading font-bold text-base text-[var(--text-primary)] mb-2">
                      <a [href]="post.url" target="_blank" class="hover:underline">{{ post.title }}</a>
                    </h3>
                    <p class="text-xs text-[var(--text-secondary)] mb-4">{{ post.comment }}</p>
                  </div>
                  <div class="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                    <span class="text-[var(--text-secondary)]">{{ post.createdAt | date:'short' }}</span>
                    <button class="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-primary)] font-semibold hover:bg-[var(--border-subtle)] transition-all flex items-center gap-1.5" (click)="toggleSave(post)">
                      {{ post.isSaved ? '★ Salvo' : '☆ Salvar' }}
                    </button>
                  </div>
                </div>
              } @empty {
                <div class="col-span-full py-16 text-center text-[var(--text-secondary)]">
                  Nenhum post da comunidade encontrado.
                </div>
              }
            </div>
          </div>
        }

      }

      <!-- Comparison Modal -->
      @if (selectedStoryForComparison) {
        <div class="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn" (click)="selectedStoryForComparison = null">
          <div class="w-full max-w-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 shadow-2xl max-h-[85vh] overflow-y-auto" (click)="$event.stopPropagation()">
            <div class="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)] mb-6">
              <div>
                <h2 class="text-lg font-heading font-bold text-[var(--text-primary)]">Comparação de Fontes por IA</h2>
                <p class="text-xs text-[var(--text-secondary)]">{{ selectedStoryForComparison.title }}</p>
              </div>
              <button class="p-2 rounded-lg hover:bg-[var(--border-subtle)] text-[var(--text-secondary)]" (click)="selectedStoryForComparison = null">✕</button>
            </div>

            @if (comparisonLoading) {
              <div class="py-12 text-center text-xs text-[var(--text-secondary)] animate-pulse">
                Analisando divergências e consensos entre os veículos...
              </div>
            } @else if (comparisonResult) {
              <div class="space-y-6 text-xs text-[var(--text-primary)]">
                <div class="p-4 rounded-xl bg-[var(--border-subtle)]/30 border border-[var(--border-subtle)]">
                  <h4 class="font-bold text-[var(--accent)] mb-1 uppercase tracking-wider text-[10px]">Resumo Consensual</h4>
                  <p>{{ comparisonResult.summary || JSON.stringify(comparisonResult) }}</p>
                </div>
                <div class="flex justify-end">
                  <button class="px-5 py-2.5 rounded-xl bg-[var(--accent)] text-white font-bold shadow" (click)="selectedStoryForComparison = null">Fechar</button>
                </div>
              </div>
            }
          </div>
        </div>
      }

    </div>
  `
})
export class FeedComponent implements OnInit {
  newsService = inject(NewsService);
  auth = inject(AuthService);

  activeTab = signal<'news' | 'stories' | 'posts'>('news');
  searchTopic = '';
  loading = signal<boolean>(true);

  newsList = signal<FeedItem[]>([]);
  storiesList = signal<StoryItem[]>([]);
  postsList = signal<PostItem[]>([]);

  selectedStoryForComparison: StoryItem | null = null;
  comparisonLoading = false;
  comparisonResult: any = null;

  newPost = { title: '', url: '', topic: '', type: 'article', comment: '' };

  ngOnInit() {
    this.loadData();
  }

  async loadData() {
    this.loading.set(true);
    try {
      const [news, stories, posts] = await Promise.all([
        this.newsService.getNews(1, 20, this.searchTopic || undefined),
        this.newsService.getStories(1, 20, this.searchTopic || undefined, 2),
        this.newsService.getPosts(1, 20, this.searchTopic || undefined)
      ]);
      this.newsList.set(news.items);
      this.storiesList.set(stories.items);
      this.postsList.set(posts.items);
    } catch (e) {
      console.error(e);
    } finally {
      this.loading.set(false);
    }
  }

  async openComparison(story: StoryItem) {
    if (!this.auth.currentUser()) {
      alert('Você precisa entrar na sua conta para utilizar as comparações com IA.');
      return;
    }
    this.selectedStoryForComparison = story;
    this.comparisonLoading = true;
    this.comparisonResult = null;
    try {
      // First check existing comparison
      try {
        const existing = await this.newsService.getStoryComparison(story.id);
        if (existing && existing.comparison) {
          this.comparisonResult = existing.comparison;
          this.comparisonLoading = false;
          return;
        }
      } catch {}

      // Otherwise request new comparison
      const res: any = await this.newsService.compareStory(story.id);
      this.comparisonResult = res.comparison;
      await this.auth.loadUsage();
    } catch (e: any) {
      alert(e?.error?.error || 'Erro ao gerar comparação.');
      this.selectedStoryForComparison = null;
    } finally {
      this.comparisonLoading = false;
    }
  }

  async submitPost() {
    if (!this.newPost.title || !this.newPost.url || !this.newPost.topic) {
      alert('Preencha título, URL e tema.');
      return;
    }
    try {
      await this.newsService.createPost(this.newPost);
      this.newPost = { title: '', url: '', topic: '', type: 'article', comment: '' };
      await this.loadData();
    } catch (e: any) {
      alert(e?.error?.error || 'Erro ao publicar.');
    }
  }

  async toggleSave(post: PostItem) {
    try {
      if (post.isSaved) {
        await this.newsService.unsavePost(post.id);
        post.isSaved = false;
      } else {
        await this.newsService.savePost(post.id);
        post.isSaved = true;
      }
    } catch (e: any) {
      alert(e?.error?.error || 'Erro ao salvar.');
    }
  }

  JSON = JSON;
}
