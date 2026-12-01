import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="min-h-[calc(100vh-80px)] flex items-center justify-center p-8">
      <div class="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-3xl p-8 shadow-sm space-y-6">
        <div class="space-y-2 text-center">
          <h2 class="text-2xl font-heading font-extrabold text-[var(--text-primary)]">Recuperar Senha</h2>
          <p class="text-xs text-[var(--text-secondary)]">Informe seu e-mail cadastrado para receber as instruções de recuperação.</p>
        </div>

        @if (submitted) {
          <div class="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 text-xs font-semibold text-center">
            Instruções enviadas para seu e-mail (caso exista no sistema).
          </div>
        } @else {
          <div class="space-y-4">
            <div>
              <label class="block text-xs font-bold text-[var(--text-primary)] mb-1">E-mail</label>
              <input type="email" [(ngModel)]="email" placeholder="seu@email.com" class="w-full px-4 py-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]" />
            </div>
            <button class="w-full py-3.5 rounded-xl bg-[var(--accent)] text-white text-xs font-bold shadow hover:opacity-95" (click)="submit()">
              Enviar Instruções
            </button>
          </div>
        }

        <div class="text-center text-xs pt-4 border-t border-[var(--border-subtle)]">
          <a routerLink="/login" class="font-bold text-[var(--accent)] hover:underline">&larr; Voltar para o login</a>
        </div>
      </div>
    </div>
  `
})
export class ForgotPasswordComponent {
  email = '';
  submitted = false;

  submit() {
    if (!this.email) return;
    this.submitted = true;
  }
}
