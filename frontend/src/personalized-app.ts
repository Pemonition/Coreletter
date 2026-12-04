import { TopicIcon } from './topic-icon';
import { LikeButton } from './app/like-button';
import { AbntReference } from './app/abnt-reference';
import { Component, ElementRef, effect, inject, signal, untracked, viewChild } from "@angular/core";
import { Router } from "@angular/router";
import { Auth, VideoPlayer } from "./app/core";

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
  moderationStatus?: string;
  moderationReason?: string | null;
  hidden?: boolean;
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
  imports: [CommonModule, FormsModule, ComparisonPanel, TopicIcon, LikeButton, AbntReference],
  templateUrl: "./app.html",
  styleUrls: ["./personalized-styles.css"],
})
export class PersonalizedApp {
  private auth = inject(Auth);
  private router = inject(Router);
  private video = inject(VideoPlayer);
  // Sessão única do app: o cabeçalho global (Entrar/Sair) e esta tela leem o mesmo estado.
  user = this.auth.user;
  results = viewChild<ElementRef<HTMLElement>>("results");
  // View cujos dados estão na tela agora. Enquanto for diferente de `view`, mostramos o esqueleto;
  // se for a mesma (filtro/paginação), mantemos o conteúdo antigo na tela até o novo chegar (sem piscar).
  dataView = signal("");
  private request = 0;
  posts = signal<Post[]>([]);
  reports = signal<Report[]>([]);
  submissions = signal<Post[]>([]);
  reviewReasons: Record<string, string> = {};
  reviewing = signal("");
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
  shareOpen = false;
  view = "stories";
  topic = "";
  storyTopic = "";
  get storyTopics() {
    return this.topicOptions().map(t => ({ value: t.id, label: t.label }));
  }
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
    // Se a pessoa sair pelo cabeçalho global enquanto está numa aba que exige login, volta para a aba pública.
    effect(() => {
      const user = this.user();
      untracked(() => {
        if (!user && ["personalized", "interests", "moderation", "saved", "mine"].includes(this.view)) {
          this.view = "stories";
          this.page = 1;
          this.personalizedFeed.set(null);
          void this.load();
        }
      });
    });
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
    await this.auth.ready;
    if (this.user()) {
      try {
        await this.loadInterestOptions();
        this.view = this.selectedTopics.length ? "personalized" : "interests";
      } catch (e) {
        this.fail(e);
      }
    } else {
      try {
        const catalog = await this.api<{ items: TopicOption[] }>("/topics");
        this.topicOptions.set(catalog.items);
      } catch (e) { this.fail(e); }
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
  isReady() {
    return this.dataView() === this.view;
  }
  async load(opts: { scroll?: boolean } = {}) {
    const id = ++this.request;
    const view = this.view;
    const box = this.results()?.nativeElement;
    // Trava a altura atual da área de resultados durante o carregamento: a página não encolhe,
    // então a barra de rolagem e a posição de rolagem não "piscam" nem voltam ao topo.
    if (box && this.isReady()) box.style.minHeight = box.offsetHeight + "px";
    this.loading.set(true);
    this.error.set("");
    try {
      await this.fetchView(view, id);
      if (id !== this.request) return;
      this.dataView.set(view);
    } catch (e) {
      if (id !== this.request) return;
      this.fail(e);
      // Mesmo com erro, deixa a tela renderizar a aba (com a mensagem de erro) em vez de esqueleto eterno.
      this.dataView.set(view);
    } finally {
      if (id === this.request) {
        this.loading.set(false);
        const release = () => {
          if (box) box.style.minHeight = "";
          if (opts.scroll) this.scrollToResults();
        };
        requestAnimationFrame(() => requestAnimationFrame(release));
      }
    }
  }
  private scrollToResults() {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.results()?.nativeElement.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }
  private async fetchView(view: string, id: number) {
    if (view === "stories") {
      const params = new URLSearchParams({
        minSources: "2",
        page: String(this.page),
        pageSize: String(this.pageSize),
      });
      if (this.storyTopic) params.set("topic", this.storyTopic);
      const result = await this.api<{ items: Story[]; total: number }>("/stories?" + params);
      if (id !== this.request) return;
      this.stories.set(result.items);
      this.total = result.total;
      if (this.user()) void this.loadUsage();
      return;
    }
    if (view === "moderation") {
      const [reports, submissions] = await Promise.all([
        this.api<Report[]>("/moderation/reports"),
        this.api<{ items: Post[] }>("/moderation/submissions"),
      ]);
      if (id === this.request) { this.reports.set(reports); this.submissions.set(submissions.items); }
      return;
    }
    if (view === "interests") {
      await this.loadInterestOptions();
      return;
    }
    if (view === "personalized") {
      const params = new URLSearchParams({
        page: String(this.page),
        pageSize: String(this.pageSize),
      });
      const feed = await this.api<PersonalizedFeed>("/me/feed?" + params);
      if (id === this.request) this.personalizedFeed.set(feed);
      return;
    }
    const path =
      view === "saved"
        ? "/posts/saved"
        : view === "mine" ? "/posts/mine?" + new URLSearchParams({page: String(this.page), pageSize: String(this.pageSize)})
        : "/posts?" +
          new URLSearchParams({
            page: String(this.page),
            pageSize: String(this.pageSize),
            topic: this.topic,
            type: this.type,
          });
    const result = await this.api<{ items: Post[]; total: number }>(path);
    if (id !== this.request) return;
    this.posts.set(result.items);
    this.total = result.total;
  }
  fail(e: unknown) {
    this.error.set(
      e instanceof Error ? e.message : "Ocorreu um erro inesperado.",
    );
  }
  // Login/cadastro vivem numa única tela (/entrar); aqui só encaminhamos.
  askLogin() {
    void this.router.navigateByUrl("/entrar");
  }
  openVideo(item: PersonalizedStory) {
    if (!item.video.url) return;
    this.video.open({
      title: item.title,
      url: item.video.url,
      durationSeconds: item.video.durationSeconds,
      transcript: item.video.transcript,
    });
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
          this.askLogin();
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
      this.askLogin();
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
    void this.load({ scroll: true });
  }
  share() {
    if (!this.user()) {
      this.askLogin();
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
      this.notice.set("Recebemos sua descoberta. Ela ficará visível na comunidade após aprovação da moderação.");
      this.select("mine");
    } catch (e) {
      this.fail(e);
    } finally {
      this.busy.set(false);
    }
  }
  async save(post: Post) {
    if (!this.user()) {
      this.askLogin();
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
      this.askLogin();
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
  moderationLabel(status?: string) {
    return status === "approved" ? "Aprovada" : status === "rejected" ? "Recusada" : "Pendente de revisão";
  }
  async decide(post: Post, decision: "approved" | "rejected") {
    const reason = this.reviewReasons[post.id]?.trim() ?? "";
    if (decision === "rejected" && (reason.length < 5 || reason.length > 1000)) {
      this.error.set("Informe o motivo da recusa com 5 a 1000 caracteres."); return;
    }
    this.reviewing.set(post.id); this.error.set("");
    try {
      await this.api(`/moderation/submissions/${post.id}/decision`, { method: "PUT", body: JSON.stringify({decision, reason}) });
      delete this.reviewReasons[post.id];
      this.notice.set(decision === "approved" ? "Publicação aprovada e liberada na comunidade." : "Publicação recusada; o autor pode consultar a justificativa.");
      await this.load();
    } catch (e) { this.fail(e); }
    finally { this.reviewing.set(""); }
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
