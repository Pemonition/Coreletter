import { Component, ElementRef, OnDestroy, computed, effect, inject, signal, viewChild } from '@angular/core';
import { VideoPlayer } from './core';

/**
 * Modal (popup) com player HTML5 nativo para os vídeos de notícia.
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
            <video #vid controls playsinline preload="metadata" class="block w-full h-full object-contain"
              [src]="v.url" [attr.aria-label]="'Vídeo de notícia: ' + v.title"
              (loadedmetadata)="onMeta($event)" (error)="failed.set(true)"></video>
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
  // Proporção do vídeo: começa em 9:16 (vertical, o formato gerado hoje) e se ajusta quando os metadados chegam.
  private vw = signal(9); private vh = signal(16);
  frameStyle = computed(() => `aspect-ratio:${this.vw()} / ${this.vh()};width:min(100%, calc(68dvh * ${this.vw()} / ${this.vh()}));`);

  constructor() {
    effect(() => {
      const open = !!this.player.current();
      document.documentElement.classList.toggle('modal-open', open);
      if (!open) return;
      this.failed.set(false); this.vw.set(9); this.vh.set(16);
      // Espera o Angular renderizar o diálogo; depois leva o foco para dentro e começa a tocar.
      // Reprodução só acontece porque a pessoa acabou de pedir o vídeo; se o navegador bloquear, os controles continuam disponíveis.
      setTimeout(() => {
        this.closeBtn()?.nativeElement.focus();
        this.vid()?.nativeElement.play().catch(() => {});
      });
    });
  }
  ngOnDestroy() { document.documentElement.classList.remove('modal-open'); }

  onMeta(e: Event) {
    const v = e.target as HTMLVideoElement;
    if (v.videoWidth > 0 && v.videoHeight > 0) { this.vw.set(v.videoWidth); this.vh.set(v.videoHeight); }
  }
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
    const items = [...root.querySelectorAll<HTMLElement>('button, summary, video[controls], a[href], [tabindex]:not([tabindex="-1"])')].filter(el => !el.hasAttribute('disabled'));
    if (!items.length) { e.preventDefault(); return; }
    const first = items[0], last = items[items.length - 1], active = document.activeElement;
    if (e.shiftKey && (active === first || active === root)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
  }
}
