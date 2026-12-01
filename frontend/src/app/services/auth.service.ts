import { Injectable, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface UserDto {
  id: string;
  email: string;
  displayName: string;
  isAdmin: boolean;
  planId?: string;
}

export interface UserUsage {
  planId: string;
  planName: string;
  month: string;
  used: number;
  quota: number;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);

  currentUser = signal<UserDto | null>(null);
  usage = signal<UserUsage | null>(null);
  loading = signal<boolean>(true);

  constructor() {
    this.checkSession();
  }

  async checkSession() {
    try {
      this.loading.set(true);
      const user = await firstValueFrom(this.http.get<UserDto>('/api/auth/me'));
      this.currentUser.set(user);
      await this.loadUsage();
    } catch {
      this.currentUser.set(null);
      this.usage.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  async loadUsage() {
    try {
      const u = await firstValueFrom(this.http.get<UserUsage>('/api/me/usage'));
      this.usage.set(u);
    } catch {
      this.usage.set(null);
    }
  }

  async login(email: string, password: string) {
    const user = await firstValueFrom(this.http.post<UserDto>('/api/auth/login', { email, password }));
    this.currentUser.set(user);
    await this.loadUsage();
    return user;
  }

  async register(email: string, password: string, displayName: string) {
    const user = await firstValueFrom(this.http.post<UserDto>('/api/auth/register', { email, password, displayName }));
    this.currentUser.set(user);
    await this.loadUsage();
    return user;
  }

  async logout() {
    await firstValueFrom(this.http.post('/api/auth/logout', {}));
    this.currentUser.set(null);
    this.usage.set(null);
  }
}
