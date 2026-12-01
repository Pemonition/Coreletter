import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { AccessibilityDrawerComponent } from './accessibility-drawer';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, AccessibilityDrawerComponent],
  template: `
    <header class="sticky top-0 z-40 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] px-6 h-20 flex items-center justify-between shadow-sm">
      
      <!-- Brand & Links -->
      <div class="flex items-center gap-8">
        <a routerLink="/feed" class="flex items-center gap-2.5 text-decoration-none group">
          <div class="w-10 h-10 rounded-xl bg-[var(--accent)] text-white flex items-center justify-center font-bold text-lg shadow-md group-hover:scale-105 transition-transform">
            C
          </div>
          <div>
            <div class="font-heading font-extrabold text-lg text-[var(--text-primary)] tracking-tight">Coreletter</div>
            <div class="text-[10px] font-semibold uppercase tracking-widest text-[var(--text-secondary)]">Radar Plural</div>
          </div>
        </a>

        <nav class="hidden md:flex items-center gap-1 font-medium text-sm">
          <a routerLink="/feed" routerLinkActive="bg-[var(--border-subtle)] text-[var(--accent)]" class="px-4 py-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">Feed & Histórias</a>
          <a routerLink="/plans" routerLinkActive="bg-[var(--border-subtle)] text-[var(--accent)]" class="px-4 py-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">Planos & RN01</a>
          <a routerLink="/sources" routerLinkActive="bg-[var(--border-subtle)] text-[var(--accent)]" class="px-4 py-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">Fontes</a>
          <a routerLink="/insights" routerLinkActive="bg-[var(--border-subtle)] text-[var(--accent)]" class="px-4 py-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">Insights & Pulso</a>
        </nav>
      </div>

      <!-- Right Actions -->
      <div class="flex items-center gap-3">
        
        <!-- Usage Quota Badge (if logged in) -->
        @if (auth.usage(); as u) {
          <div class="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)]">
            <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>{{ u.planName }} &bull; {{ u.used }}/{{ u.quota }} usos</span>
          </div>
        }

        <!-- Accessibility / Theme Drawer Button -->
        <button 
          class="p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--border-subtle)] text-[var(--text-primary)] transition-all flex items-center gap-2 text-xs font-semibold"
          (click)="showA11y.set(true)"
          title="Temas e Acessibilidade"
        >
          <span>🎨 Temas & A11y</span>
        </button>

        <!-- Auth State -->
        @if (auth.currentUser(); as user) {
          <div class="flex items-center gap-3 pl-2 border-l border-[var(--border-subtle)]">
            <a routerLink="/profile" class="flex items-center gap-2.5 hover:opacity-80 transition-opacity">
              <div class="w-9 h-9 rounded-full bg-[var(--accent)] text-white font-bold flex items-center justify-center text-sm shadow">
                {{ user.displayName.charAt(0).toUpperCase() }}
              </div>
              <div class="hidden sm:block text-left">
                <div class="text-xs font-bold text-[var(--text-primary)]">{{ user.displayName }}</div>
                <div class="text-[10px] text-[var(--text-secondary)] uppercase">{{ user.planId || 'free' }}</div>
              </div>
            </a>
            <button 
              class="p-2 rounded-lg hover:bg-red-500/10 text-red-500 text-xs font-semibold transition-colors"
              (click)="auth.logout()"
              title="Sair da conta"
            >
              Sair
            </button>
          </div>
        } @else {
          <div class="flex items-center gap-2 pl-2 border-l border-[var(--border-subtle)]">
            <a routerLink="/login" class="px-4 py-2 rounded-xl text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--border-subtle)] transition-colors">Entrar</a>
            <a routerLink="/register" class="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--accent)] text-white shadow-md hover:opacity-90 transition-opacity">Criar Conta</a>
          </div>
        }

      </div>

    </header>

    @if (showA11y()) {
      <app-accessibility-drawer (close)="showA11y.set(false)" />
    }
  `
})
export class NavbarComponent {
  auth = inject(AuthService);
  showA11y = signal<boolean>(false);
}
