import { Component, ElementRef, OnDestroy, computed, effect, inject, signal, viewChild } from '@angular/core';
import { VideoPlayer } from './core';

/**
 * Modal (popup) com player HTML5 e controles acessíveis do tema para os vídeos de notícia.
 * Montado uma única vez no App (fora do .shell), então:
 *  - não é afetado pelos filtros de acessibilidade aplicados ao .shell (filter cria bloco de contenção para position:fixed);
 *  - fica abaixo do overlay de "luz azul" (z-50) e acima do cabeçalho (z-30);
 *  - herda as variáveis do tema (Padrão, Jornal, Editorial, Streaming, claro/escuro).
 * Acessibilidade: role=dialog + aria-modal, foco inicial no botão Fechar, foco preso no diálogo,
 * Esc e clique no fundo fecham, foco volta ao botão que abriu, rolagem da página travada enquanto aberto.
 */
@Component({
  selector: 'app-video-modal',
  standalone: true,
  host: { '(document:keydown.escape)': 'onEscape()' },
  template: `
  @if (player.current(); as v) {
    <div class="vm-backdrop fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/75" (click)="onBackdrop($event)">
      <div #dlg role="dialog" aria-modal="true" aria-labelledby="vm-title" tabindex="-1" (keydown)="trapFocus($event)"
        class="vm-panel relative w-full max-w-md max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] flex flex-col bg-surface text-ink border border-line rounded-card shadow-card overflow-hidden">
        <div class="flex items-start gap-3 p-4 pb-3">
          <h2 id="vm-title" class="grow min-w-0 text-lg sm:text-xl font-bold leading-snug break-words">{{ v.title }}</h2>
          <button #closeBtn type="button" (click)="close()" aria-label="Fechar vídeo"
            class="shrink-0 min-h-11 min-w-11 grid place-items-center rounded-ctl border border-line text-xl leading-none">
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <div class="min-h-0 overflow-y-auto overscroll-contain px-4 pb-4">
          <div class="vm-frame mx-auto overflow-hidden bg-black" [style]="frameStyle()">
            <video #vid [controls]="!customControls()" playsinline preload="metadata" class="block w-full h-full object-contain"
              [src]="v.url" [attr.aria-label]="'Vídeo de notícia: ' + v.title"
              (loadedmetadata)="onMeta($event)" (timeupdate)="syncMedia()" (durationchange)="syncMedia()" (play)="playing.set(true)" (pause)="playing.set(false)" (ended)="playing.set(false)" (error)="failed.set(true)"></video>
          </div>
          <div class="vm-controls mt-3" role="group" aria-label="Controles do vídeo">
            <div class="vm-timeline">
              <label class="sr-only" for="vm-seek">Posição do vídeo</label>
              <input id="vm-seek" type="range" min="0" [max]="duration() || 0" step="0.1" [value]="position()" [disabled]="!duration()" (input)="seek($event)" [attr.aria-valuetext]="clock(position()) + ' de ' + clock(duration())" />
              <span class="vm-time">{{clock(position())}} / {{clock(duration())}}</span>
            </div>
            <div class="vm-toolbar">
              <button type="button" (click)="togglePlayback()" [disabled]="failed()" [attr.aria-label]="playing() ? 'Pausar vídeo' : 'Reproduzir vídeo'">{{playing() ? 'Pausar' : 'Reproduzir'}}</button>
              <button type="button" (click)="toggleMute()" [attr.aria-label]="muted() ? 'Ativar som' : 'Silenciar vídeo'" [attr.aria-pressed]="muted()">{{muted() ? 'Sem som' : 'Som'}}</button>
              <label class="vm-volume">Volume<input type="range" min="0" max="1" step="0.05" [value]="volume()" aria-label="Volume" (input)="setVolume($event)" /></label>
              <label>Velocidade<select aria-label="Velocidade de reprodução" (change)="setRate($event)"><option value="0.75">0,75×</option><option value="1" selected>1×</option><option value="1.25">1,25×</option><option value="1.5">1,5×</option><option value="2">2×</option></select></label>
              @if (canFullscreen) { <button type="button" (click)="toggleFullscreen()">{{fullscreen() ? 'Sair da tela cheia' : 'Tela cheia'}}</button> }
            </div>
          </div>
          @if (failed()) { <p class="mt-3 text-sm text-diff" role="alert">Não foi possível carregar este vídeo agora. Feche e tente de novo em instantes; as fontes originais continuam disponíveis no card.</p> }
          @if (v.durationSeconds) { <p class="mt-3 text-xs text-muted">Vídeo de {{ v.durationSeconds }} segundos · baseado nas manchetes e fontes do card.</p> }
          @if (v.transcript) {
            <details class="mt-3 border-t border-line pt-3">
              <summary class="cursor-pointer min-h-11 flex items-center text-sm font-semibold text-accent">Ler transcrição da narração</summary>
              <p class="mt-1 text-sm text-muted leading-relaxed whitespace-pre-line">{{ v.transcript }}</p>
            </details>
          }
        </div>
      </div>
    </div>
  }`,
  styles: [`
    .vm-backdrop { overscroll-behavior: contain; animation: vm-fade .15s ease-out; }
    .vm-panel { animation: vm-pop .18s ease-out; }
    .vm-frame { border-radius: min(var(--radius-s, .5rem), .75rem); }
    .vm-controls { padding:.75rem; border:1px solid var(--line); border-radius:min(var(--radius-s), .75rem); background:var(--paper); color:var(--ink); }
    .vm-timeline { display:flex; align-items:center; gap:.6rem; }
    .vm-timeline input { flex:1; min-width:0; }
    .vm-time { font-size:.75rem; font-variant-numeric:tabular-nums; white-space:nowrap; }
    .vm-toolbar { display:flex; flex-wrap:wrap; align-items:center; gap:.5rem; margin-top:.5rem; }
    .vm-toolbar button,.vm-toolbar select { min-height:44px; border:1px solid var(--line); border-radius:min(var(--radius-s), .75rem); padding:.4rem .6rem; background:var(--surface); color:var(--ink); font:inherit; font-size:.8rem; }
    .vm-toolbar button:disabled { opacity:.5; cursor:not-allowed; }
    .vm-toolbar label { display:flex; align-items:center; gap:.4rem; font-size:.75rem; }
    input[type=range] { accent-color:var(--accent); min-height:44px; }
    .vm-volume input { width:70px; }
    .vm-panel:fullscreen { max-width:100%; max-height:100dvh; width:100%; height:100dvh; border-radius:0; justify-content:center; }
    @media (prefers-reduced-motion:reduce) { .vm-backdrop,.vm-panel { animation:none; } }
    @keyframes vm-fade { from { opacity: 0 } to { opacity: 1 } }
    @keyframes vm-pop { from { opacity: 0; transform: translateY(8px) scale(.98) } to { opacity: 1; transform: none } }
  `],
})
export class VideoModal implements OnDestroy {
  player = inject(VideoPlayer);
  private dlg = viewChild<ElementRef<HTMLElement>>('dlg');
  private closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');
  private vid = viewChild<ElementRef<HTMLVideoElement>>('vid');
  failed = signal(false);
  customControls = signal(false);
  playing = signal(false);
  position = signal(0);
  duration = signal(0);
  muted = signal(false);
  volume = signal(1);
  fullscreen = signal(false);
  canFullscreen = document.fullscreenEnabled;
  private fullscreenChanged = () => this.fullscreen.set(!!document.fullscreenElement);

  // Proporção do vídeo: começa em 9:16 (vertical, o formato gerado hoje) e se ajusta quando os metadados chegam.
  private vw = signal(9); private vh = signal(16);
  frameStyle = computed(() => `aspect-ratio:${this.vw()} / ${this.vh()};width:min(100%, calc(68dvh * ${this.vw()} / ${this.vh()}));`);

  constructor() {
    document.addEventListener("fullscreenchange", this.fullscreenChanged);
    effect(() => {
      const open = !!this.player.current();
      document.documentElement.classList.toggle('modal-open', open);
      if (!open) return;
      this.failed.set(false); this.vw.set(9); this.vh.set(16); this.customControls.set(false); this.position.set(0); this.duration.set(0); this.playing.set(false); this.muted.set(false); this.volume.set(1);
      // Espera o Angular renderizar o diálogo; depois leva o foco para dentro e começa a tocar.
      // Reprodução só acontece porque a pessoa acabou de pedir o vídeo; se o navegador bloquear, os controles continuam disponíveis.
      setTimeout(() => {
        this.closeBtn()?.nativeElement.focus();
        this.vid()?.nativeElement.play().catch(() => {});
      });
    });
  }
  ngOnDestroy() { document.documentElement.classList.remove('modal-open'); document.removeEventListener('fullscreenchange', this.fullscreenChanged); }

  onMeta(e: Event) {
    const v = e.target as HTMLVideoElement;
    this.customControls.set(true); this.syncMedia();
    if (v.videoWidth > 0 && v.videoHeight > 0) { this.vw.set(v.videoWidth); this.vh.set(v.videoHeight); }
  }
  syncMedia() { const v = this.vid()?.nativeElement; if (!v) return; this.position.set(v.currentTime || 0); this.duration.set(Number.isFinite(v.duration) ? v.duration : 0); }
  clock(seconds: number) { const n = Math.max(0, Math.floor(seconds)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; }
  togglePlayback() { const v = this.vid()?.nativeElement; if (!v) return; if (v.paused) void v.play().catch(() => { this.playing.set(false); }); else v.pause(); }
  seek(e: Event) { const v = this.vid()?.nativeElement; if (v && this.duration()) { v.currentTime = Math.min(this.duration(), Math.max(0, Number((e.target as HTMLInputElement).value))); this.syncMedia(); } }
  toggleMute() { const v = this.vid()?.nativeElement; if (v) { v.muted = !v.muted; this.muted.set(v.muted); } }
  setVolume(e: Event) { const v = this.vid()?.nativeElement; if (v) { v.volume = Number((e.target as HTMLInputElement).value); v.muted = v.volume === 0; this.volume.set(v.volume); this.muted.set(v.muted); } }
  setRate(e: Event) { const v = this.vid()?.nativeElement; if (v) v.playbackRate = Number((e.target as HTMLSelectElement).value); }
  async toggleFullscreen() { try { if (document.fullscreenElement) await document.exitFullscreen(); else await this.dlg()?.nativeElement.requestFullscreen(); } catch { /* Browser permissions may refuse fullscreen; playback remains available. */ } }
  onBackdrop(e: MouseEvent) { if (e.target === e.currentTarget) this.close(); }
  onEscape() { if (this.player.current()) this.close(); }
  close() {
    // Interrompe a reprodução e libera a conexão com o arquivo de vídeo antes de desmontar.
    const v = this.vid()?.nativeElement;
    if (v) { v.pause(); v.removeAttribute('src'); v.load(); }
    this.player.close();
  }
  // Mantém o Tab dentro do diálogo (modal de verdade: o fundo não recebe foco).
  trapFocus(e: KeyboardEvent) {
    if (e.key !== 'Tab') return;
    const root = this.dlg()?.nativeElement; if (!root) return;
    const items = [...root.querySelectorAll<HTMLElement>('button, input, select, summary, video[controls], a[href], [tabindex]:not([tabindex="-1"])')].filter(el => !el.hasAttribute('disabled'));
    if (!items.length) { e.preventDefault(); return; }
    const first = items[0], last = items[items.length - 1], active = document.activeElement;
    if (e.shiftKey && (active === first || active === root)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
  }
}
