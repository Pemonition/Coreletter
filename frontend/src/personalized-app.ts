import { NewsIllustration } from './news-illustration';
import { Component, effect, inject, signal } from "@angular/core";
import { Auth } from "./app/core";

import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { Comparison } from "./comparison";
import { ComparisonPanel } from "./comparison-panel";

interface User {
  id: string;
  email: string;
  displayName: string;
  isAdmin: boolean;
}
interface Post {
  id: string;
  url: string;
  title: string;
  topic: string;
  type: string;
  comment: string;
  authorId: string;
  authorName: string;
  createdAt: string;
  isSaved: boolean;
}
// Histórias: a mesma notícia em veículos diferentes (GET /api/stories). Comparação: contrato v1 (docs/contratos).
interface StorySource {
  id: string;
  sourceId: string;
  sourceName: string;
  url: string;
  title: string;
  publishedAt: string | null;
}
interface Story {
  id: string;
  title: string;
  topic: string;
  sourceCount: number;
  itemCount: number;
  lastPublishedAt: string;
  items: StorySource[];
}
interface TopicOption {
  id: string;
  label: string;
}
interface PersonalizedStory {
  id: string;
  title: string;
  topic: string;
  sourceCount: number;
  itemCount: number;
  firstPublishedAt: string;
  lastPublishedAt: string;
  sources: StorySource[];
  video: {
    status: "not_generated" | "queued" | "processing" | "ready" | "failed";
    url: string | null;
    durationSeconds: number | null;
    transcript: string | null;
    generatedAt: string | null;
  };
}
interface PersonalizedFeed {
  mode: "interests" | "general";
  topics: string[];
  items: PersonalizedStory[];
  page: number;
  pageSize: number;
  total: number;
}

interface Usage {
  planName: string;
  used: number;
  quota: number;
}
interface Report {
  id: string;
  postId: string;
  reason: string;
  createdAt: string;
}
@Component({
  selector: "app-personalized",
  standalone: true,
  imports: [CommonModule, FormsModule, ComparisonPanel, NewsIllustration],
  templateUrl: "./app.html",
  styleUrls: ["./personalized-styles.css"],
})
export class PersonalizedApp {
  user = signal<User | null>(null);
  // Sessão compartilhada com o cabeçalho principal: o "Sair" de lá limpa esta tela, e entrar aqui atualiza o nome lá.
  private auth = inject(Auth);
  private syncLogout = effect(() => {
    if (this.auth.user() === null && this.user()) this.resetAfterLogout();
  });
  posts = signal<Post[]>([]);
  reports = signal<Report[]>([]);
  stories = signal<Story[]>([]);
  topicOptions = signal<TopicOption[]>([]);
  selectedTopics: string[] = [];
  personalizedFeed = signal<PersonalizedFeed | null>(null);
  comparisons = signal<Record<string, Comparison>>({});
  comparing = signal("");
  usage = signal<Usage | null>(null);
  loading = signal(false);
  busy = signal(false);
  error = signal("");
  notice = signal("");
  authOpen = false;
  register = false;
  shareOpen = false;
  view = "stories";
  email = "";
  password = "";
  displayName = "";
  topic = "";
  storyTopic = "";
  storyTopics = [
  { value: "tecnologia", label: "Tecnologia" },
  { value: "ia", label: "Inteligência artificial" },
  { value: "ciencia", label: "Ciência" },
  { value: "espaco", label: "Espaço" },
  { value: "economia", label: "Economia" },
  { value: "brasil-e-mundo", label: "Brasil e mundo" },
  { value: "curiosidades", label: "Curiosidades" },
  ];
  type = "";
  page = 1;
  total = 0;
  pageSize = 12;
  draft = {
    url: "",
    title: "",
    topic: "Tecnologia e IA",
    type: "article",
    comment: "",
  };
  constructor() {
    void this.init();
  }
  async api<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
      response = await fetch("/api" + path, {
        ...init,
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", ...init.headers },
      });
    } catch {
      throw new Error(
        "Não foi possível conectar à API. Verifique se o backend está em execução.",
      );
    }
    if (!response.ok) {
      let body: any;
      try {
        body = await response.json();
      } catch {}
      throw new Error(
        body?.error ||
          (response.status === 401
            ? "Entre na sua conta para continuar."
            : "Não foi possível concluir a solicitação."),
      );
    }
    return response.status === 204 ? (undefined as T) : response.json();
  }
  async init() {
    try {
      this.user.set(await this.api<User>("/auth/me"));
    } catch {}
    if (this.user()) {
      try {
        await this.loadInterestOptions();
        this.view = this.selectedTopics.length ? "personalized" : "interests";
      } catch (e) {
        this.fail(e);
      }
    }
    await this.load();
  }
  async loadInterestOptions() {
    const [catalog, interests] = await Promise.all([
      this.api<{ items: TopicOption[] }>("/topics"),
      this.api<{ topics: string[] }>("/me/interests"),
    ]);
    this.topicOptions.set(catalog.items);
    this.selectedTopics = interests.topics;
  }
  async load() {
    this.loading.set(true);
    this.error.set("");
    try {

      if (this.view === "stories") {
  const params = new URLSearchParams({
    minSources: "2",
    page: String(this.page),
    pageSize: String(this.pageSize),
  });
  if (this.storyTopic) params.set("topic", this.storyTopic);

  const result = await this.api<{ items: Story[]; total: number }>("/stories?" + params);

  this.stories.set(result.items);
  this.total = result.total;
  if (this.user()) void this.loadUsage();
  return;
}
      if (this.view === "moderation") {
        this.reports.set(await this.api<Report[]>("/moderation/reports"));
        return;
      }
      if (this.view === "interests") {
        await this.loadInterestOptions();
        return;
      }
      if (this.view === "personalized") {
        const params = new URLSearchParams({
          page: String(this.page),
          pageSize: String(this.pageSize),
        });
        this.personalizedFeed.set(
          await this.api<PersonalizedFeed>("/me/feed?" + params),
        );
        return;
      }
      const path =
        this.view === "saved"
          ? "/posts/saved"
          : "/posts?" +
            new URLSearchParams({
              page: String(this.page),
              pageSize: String(this.pageSize),
              topic: this.topic,
              type: this.type,
            });
      const result = await this.api<{ items: Post[]; total: number }>(path);
      this.posts.set(result.items);
      this.total = result.total;
    } catch (e) {
      this.fail(e);
    } finally {
      this.loading.set(false);
    }
  }
  fail(e: unknown) {
    this.error.set(
      e instanceof Error ? e.message : "Ocorreu um erro inesperado.",
    );
  }
  async authenticate() {
    this.busy.set(true);
    this.error.set("");
    try {
      const wasRegistering = this.register;
      this.user.set(
        await this.api<User>(
          "/auth/" + (this.register ? "register" : "login"),
          {
            method: "POST",
            body: JSON.stringify({
              email: this.email,
              password: this.password,
              displayName: this.displayName,
            }),
          },
        ),
      );
      this.password = "";
      this.authOpen = false;
      void this.auth.refresh();
      await this.loadInterestOptions();
      this.view = wasRegistering || !this.selectedTopics.length ? "interests" : "personalized";
      this.page = 1;
      this.notice.set(
        this.view === "interests"
          ? "Conta pronta. Escolha alguns temas para montar seu feed."
          : "Bem-vindo de volta ao seu feed.",
      );
      await this.load();
    } catch (e) {
      this.fail(e);
    } finally {
      this.busy.set(false);
    }
  }
  async logout() {
    try {
      await this.api("/auth/logout", { method: "POST" });
      await this.auth.refresh();
      await this.resetAfterLogout();
    } catch (e) {
      this.fail(e);
    }
  }
  private async resetAfterLogout() {
    this.user.set(null);
    this.view = "feed";
    this.personalizedFeed.set(null);
    this.usage.set(null);
    await this.load();
  }
  async loadUsage() {
    try {
      this.usage.set(await this.api<Usage>("/me/usage"));
    } catch {
      this.usage.set(null);
    }
  }
  // Primeiro tenta a comparação já pronta (pública, não gasta quota). Só pede uma nova se não houver.
  async compare(story: Story) {
    if (this.comparisons()[story.id]) {
      this.comparisons.update((all) => {
        const { [story.id]: _, ...rest } = all;
        return rest;
      });
      return;
    }
    this.comparing.set(story.id);
    this.error.set("");
    this.notice.set("");
    try {
      let comparison: Comparison | null = null;
      try {
        comparison = (await this.api<{ comparison: Comparison }>(`/stories/${story.id}/comparison`)).comparison;
      } catch {}
      if (!comparison) {
        if (!this.user()) {
          this.authOpen = true;
          this.notice.set("Entre na sua conta para pedir uma comparação.");
          return;
        }
        const result = await this.api<{ comparison: Comparison; usage: { units: number; fromCache: boolean } }>("/comparisons", {
          method: "POST",
          headers: { "Idempotency-Key": crypto.randomUUID() },
          body: JSON.stringify({ storyId: story.id }),
        });
        comparison = result.comparison;
        if (result.usage.units > 0) this.notice.set("Comparação feita: 1 uso do seu plano neste mês.");
        void this.loadUsage();
      }
      this.comparisons.update((all) => ({ ...all, [story.id]: comparison! }));
    } catch (e) {
      this.fail(e);
    } finally {
      this.comparing.set("");
    }
  }

  select(view: string) {
    if (!["feed", "stories"].includes(view) && !this.user()) {
      this.authOpen = true;
      return;
    }
    this.view = view;
    this.page = 1;
    void this.load();
  }
  toggleTopic(topic: string) {
    this.selectedTopics = this.selectedTopics.includes(topic)
      ? this.selectedTopics.filter((selected) => selected !== topic)
      : [...this.selectedTopics, topic];
  }
  async saveInterests() {
    this.busy.set(true);
    this.error.set("");
    try {
      const result = await this.api<{ topics: string[] }>("/me/interests", {
        method: "PUT",
        body: JSON.stringify({ topics: this.selectedTopics }),
      });
      this.selectedTopics = result.topics;
      this.view = "personalized";
      this.page = 1;
      this.notice.set(
        result.topics.length
          ? "Interesses salvos. Seu feed usa esses temas e mostra vídeos quando estiverem prontos."
          : "Preferências limpas. Seu feed vai mostrar todas as histórias corroboradas.",
      );
      await this.load();
    } catch (e) {
      this.fail(e);
    } finally {
      this.busy.set(false);
    }
  }
  filter() {
    this.page = 1;
    void this.load();
  }
  move(delta: number) {
    this.page += delta;
    void this.load();
  }
  share() {
    if (!this.user()) {
      this.authOpen = true;
      return;
    }
    this.shareOpen = true;
  }
  async publish() {
    this.busy.set(true);
    this.error.set("");
    try {
      const url = new URL(this.draft.url);
      if (!["https:", "http:"].includes(url.protocol))
        throw new Error("Informe um link http ou https.");
      await this.api("/posts", {
        method: "POST",
        body: JSON.stringify(this.draft),
      });
      this.shareOpen = false;
      this.draft = {
        url: "",
        title: "",
        topic: "Tecnologia e IA",
        type: "article",
        comment: "",
      };
      this.notice.set("Sua descoberta foi publicada na comunidade.");
      this.select("feed");
    } catch (e) {
      this.fail(e);
    } finally {
      this.busy.set(false);
    }
  }
  async save(post: Post) {
    if (!this.user()) {
      this.authOpen = true;
      return;
    }
    try {
      await this.api("/posts/" + post.id + "/save", {
        method: post.isSaved ? "DELETE" : "PUT",
      });
      if (this.view === "saved") await this.load();
      else
        this.posts.update((items) =>
          items.map((p) =>
            p.id === post.id ? { ...p, isSaved: !p.isSaved } : p,
          ),
        );
    } catch (e) {
      this.fail(e);
    }
  }
  async remove(post: Post) {
    if (!confirm("Excluir esta publicação?")) return;
    try {
      await this.api("/posts/" + post.id, { method: "DELETE" });
      await this.load();
    } catch (e) {
      this.fail(e);
    }
  }
  async report(post: Post) {
    if (!this.user()) {
      this.authOpen = true;
      return;
    }
    const reason = prompt(
      "Descreva o motivo da denúncia (mínimo 5 caracteres):",
    );
    if (!reason) return;
    if (reason.trim().length < 5) {
      this.error.set("Descreva o motivo em pelo menos 5 caracteres.");
      return;
    }
    try {
      await this.api("/posts/" + post.id + "/reports", {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
      this.notice.set("Denúncia enviada para análise.");
    } catch (e) {
      this.fail(e);
    }
  }
  async hide(id: string) {
    if (!confirm("Ocultar esta publicação do feed?")) return;
    try {
      await this.api("/moderation/posts/" + id + "/hide", { method: "PUT" });
      this.notice.set("Publicação ocultada.");
      await this.load();
    } catch (e) {
      this.fail(e);
    }
  }
  label(type: string) {
    return (
      (
        { article: "Notícia", podcast: "Podcast", music: "Música" } as Record<
          string,
          string
        >
      )[type] || type
    );
  }
  topicName(topic: string) {
    return this.topicOptions().find((option) => option.id === topic)?.label ?? topic;
  }
  domain(url: string) {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return "Fonte externa";
    }
  }
  safeUrl(url: string) {
    try {
      const parsed = new URL(url);
      return ["https:", "http:"].includes(parsed.protocol) ? parsed.href : null;
    } catch {
      return null;
    }
  }
}
