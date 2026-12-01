import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Auth } from './core';

@Component({
  selector: 'app-login', standalone: true, imports: [FormsModule],
  template: `
  <div class="max-w-sm">
    <h1 class="text-4xl font-bold">{{ reg() ? 'Criar conta' : 'Entrar' }}</h1>
    <p class="mt-2 text-sm text-muted">Comece criando sua conta. Depois, no Meu radar, escolha seus interesses para ver notícias e vídeos disponíveis. Ler o feed público não exige conta.</p>
    <form class="mt-6 space-y-4" (ngSubmit)="go()">
      @if (reg()) { <label class="block text-sm">Seu nome<input name="n" [(ngModel)]="name" required maxlength="80" class="mt-1 w-full px-3 py-2 rounded-ctl border border-line bg-surface" autocomplete="name"></label> }
      <label class="block text-sm">E-mail<input name="e" type="email" [(ngModel)]="email" required class="mt-1 w-full px-3 py-2 rounded-ctl border border-line bg-surface" autocomplete="email"></label>
      <label class="block text-sm">Senha{{ reg() ? ' (mínimo de 10 caracteres)' : '' }}<input name="p" type="password" [(ngModel)]="pass" required [minlength]="reg() ? 10 : 1" class="mt-1 w-full px-3 py-2 rounded-ctl border border-line bg-surface" [attr.autocomplete]="reg() ? 'new-password' : 'current-password'"></label>
      @if (err()) { <p class="text-sm text-diff" role="alert">{{ err() }}</p> }
      <button class="w-full py-2.5 rounded-ctl bg-accent text-paper font-medium disabled:opacity-50" [disabled]="busy()">{{ busy() ? 'Aguarde…' : reg() ? 'Criar conta' : 'Entrar' }}</button>
    </form>
    <button class="mt-4 text-sm underline underline-offset-4" (click)="reg.set(!reg()); err.set('')">{{ reg() ? 'Já tenho conta' : 'Quero criar uma conta' }}</button>
  </div>`,
})
export class Login {
  private auth = inject(Auth); private router = inject(Router);
  reg = signal(false); busy = signal(false); err = signal('');
  name = ''; email = ''; pass = '';
  async go() {
    this.busy.set(true); this.err.set('');
    try {
      await this.auth.enter(this.reg() ? 'register' : 'login', this.reg() ? { email: this.email, password: this.pass, displayName: this.name } : { email: this.email, password: this.pass });
      this.router.navigateByUrl('/personalizado');
    } catch (e: any) { this.err.set(e?.error?.error ?? 'Não foi possível entrar. Confira e-mail e senha.'); }
    finally { this.busy.set(false); }
  }
}
