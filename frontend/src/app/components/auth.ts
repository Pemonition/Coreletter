import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="min-h-[calc(100vh-80px)] grid grid-cols-1 lg:grid-cols-2">

      <!-- Left Showcase -->
      <div class="hidden lg:flex flex-col justify-between p-16 bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] relative overflow-hidden">
        <div class="space-y-4 relative z-10">
          <span class="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-[var(--accent)]/10 text-[var(--accent)]">
            Coreletter Ecosystem
          </span>
          <h1 class="text-4xl font-heading font-extrabold text-[var(--text-primary)] max-w-md">
            Jornalismo Plural, Transparente & Inteligente
          </h1>
          <p class="text-sm text-[var(--text-secondary)] max-w-sm">
            Compare divergências entre veículos, explore curadoria de IA e desfrute de temas editoriais sofisticados.
          </p>
        </div>
        <div class="text-xs text-[var(--text-secondary)] relative z-10">
          &copy; 2026 Coreletter. Todos os direitos reservados.
        </div>
      </div>

      <!-- Right Form -->
      <div class="flex items-center justify-center p-8 lg:p-16">
        <div class="w-full max-w-md space-y-6">
          <div class="space-y-2 text-center lg:text-left">
            <h2 class="text-2xl font-heading font-extrabold text-[var(--text-primary)]">
              {{ isRegister ? 'Criar sua conta' : 'Entrar na sua conta' }}
            </h2>
            <p class="text-xs text-[var(--text-secondary)]">
              {{ isRegister ? 'Preencha os dados abaixo para começar.' : 'Informe seu e-mail e senha.' }}
            </p>
          </div>

          @if (errorMessage) {
            <div class="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-xs font-semibold">
              {{ errorMessage }}
            </div>
          }

          <div class="space-y-4">
            @if (isRegister) {
              <div>
                <label class="block text-xs font-bold text-[var(--text-primary)] mb-1">Nome Completo</label>
                <input type="text" [(ngModel)]="displayName" placeholder="Seu nome" class="w-full px-4 py-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]" />
              </div>
            }

            <div>
              <label class="block text-xs font-bold text-[var(--text-primary)] mb-1">E-mail</label>
              <input type="email" [(ngModel)]="email" placeholder="seu@email.com" class="w-full px-4 py-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]" />
            </div>

            <div>
              <label class="block text-xs font-bold text-[var(--text-primary)] mb-1">Senha (mínimo 10 caracteres)</label>
              <input type="password" [(ngModel)]="password" placeholder="••••••••••••" class="w-full px-4 py-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]" />
            </div>

            <button class="w-full py-3.5 rounded-xl bg-[var(--accent)] text-white text-xs font-bold shadow-md hover:opacity-95 transition-opacity" (click)="submit()">
              {{ isRegister ? 'Cadastrar e Entrar' : 'Entrar' }}
            </button>
            @if (!isRegister) {
              <div class="text-right">
                <a routerLink="/forgot-password" class="text-xs text-[var(--accent)] font-semibold hover:underline">Esqueceu sua senha?</a>
              </div>
            }
          </div>

          <div class="text-center text-xs text-[var(--text-secondary)] pt-4 border-t border-[var(--border-subtle)]">
            @if (isRegister) {
              Já tem uma conta? <a routerLink="/login" class="font-bold text-[var(--accent)] hover:underline">Entrar</a>
            } @else {
              Não tem uma conta? <a routerLink="/register" class="font-bold text-[var(--accent)] hover:underline">Criar conta gratuita</a>
            }
          </div>
        </div>
      </div>

    </div>
  `
})
export class AuthComponent {
  auth = inject(AuthService);
  router = inject(Router);

  isRegister = window.location.pathname.includes('register');
  email = '';
  password = '';
  displayName = '';
  errorMessage = '';

  async submit() {
    this.errorMessage = '';
    try {
      if (this.isRegister) {
        if (!this.displayName || !this.email || !this.password) {
          this.errorMessage = 'Preencha todos os campos.';
          return;
        }
        await this.auth.register(this.email, this.password, this.displayName);
      } else {
        if (!this.email || !this.password) {
          this.errorMessage = 'Preencha e-mail e senha.';
          return;
        }
        await this.auth.login(this.email, this.password);
      }
      this.router.navigate(['/feed']);
    } catch (e: any) {
      this.errorMessage = e?.error?.error || 'Erro na autenticação. Verifique os dados.';
    }
  }
}
