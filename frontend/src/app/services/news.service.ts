import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface FeedItem {
  id: string;
  sourceId: string;
  sourceName: string;
  topic: string;
  url: string;
  title: string;
  summary: string;
  publishedAt?: string;
  collectedAt: string;
}

export interface StoryItem {
  id: string;
  title: string;
  topic: string;
  status: string;
  sourceCount: number;
  itemCount: number;
  firstPublishedAt: string;
  lastPublishedAt: string;
  items: {
    id: string;
    sourceId: string;
    sourceName: string;
    url: string;
    title: string;
    publishedAt?: string;
  }[];
}

export interface PostItem {
  id: string;
  url: string;
  title: string;
  topic: string;
  type: string;
  comment: string;
  authorId: string;
  authorName: string;
  createdAt: string;
  isSaved?: boolean;
}

export interface PlanDto {
  id: string;
  name: string;
  monthlyPrice: number;
  monthlyComparisons: number;
  maxVariableCost: number;
  margin: number;
  minimumPrice?: number;
  breakEvenSubscribers?: number;
}

@Injectable({
  providedIn: 'root'
})
export class NewsService {
  private http = inject(HttpClient);

  async getNews(page = 1, pageSize = 20, topic?: string, source?: string) {
    let url = `/api/news?page=${page}&pageSize=${pageSize}`;
    if (topic) url += `&topic=${encodeURIComponent(topic)}`;
    if (source) url += `&source=${encodeURIComponent(source)}`;
    return firstValueFrom(this.http.get<{ items: FeedItem[]; page: number; pageSize: number; total: number }>(url));
  }

  async getStories(page = 1, pageSize = 20, topic?: string, minSources = 1) {
    let url = `/api/stories?page=${page}&pageSize=${pageSize}&minSources=${minSources}`;
    if (topic) url += `&topic=${encodeURIComponent(topic)}`;
    return firstValueFrom(this.http.get<{ items: StoryItem[]; page: number; pageSize: number; total: number }>(url));
  }

  async getPosts(page = 1, pageSize = 20, topic?: string, type?: string) {
    let url = `/api/posts?page=${page}&pageSize=${pageSize}`;
    if (topic) url += `&topic=${encodeURIComponent(topic)}`;
    if (type) url += `&type=${encodeURIComponent(type)}`;
    return firstValueFrom(this.http.get<{ items: PostItem[]; page: number; pageSize: number; total: number }>(url));
  }

  async getSavedPosts() {
    return firstValueFrom(this.http.get<{ items: PostItem[]; page: number; pageSize: number; total: number }>('/api/posts/saved'));
  }

  async createPost(input: { url: string; title: string; topic: string; type: string; comment?: string }) {
    return firstValueFrom(this.http.post<PostItem>('/api/posts', input));
  }

  async deletePost(id: string) {
    return firstValueFrom(this.http.delete(`/api/posts/${id}`));
  }

  async savePost(id: string) {
    return firstValueFrom(this.http.put(`/api/posts/${id}/save`, {}));
  }

  async unsavePost(id: string) {
    return firstValueFrom(this.http.delete(`/api/posts/${id}/save`));
  }

  async reportPost(id: string, reason: string) {
    return firstValueFrom(this.http.post(`/api/posts/${id}/reports`, { reason }));
  }

  async getPlans() {
    return firstValueFrom(this.http.get<{ assumptions: any; plans: PlanDto[] }>('/api/plans'));
  }

  async getStoryComparison(storyId: string) {
    return firstValueFrom(this.http.get<{ comparison: any; outdated: boolean }>(`/api/stories/${storyId}/comparison`));
  }

  async compareStory(storyId: string, idempotencyKey?: string) {
    const headers: Record<string, string> = idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {};
    return firstValueFrom(this.http.post<{ comparison: any; usage: { units: number; fromCache: boolean } }>('/api/comparisons', { storyId }, { headers }));
  }
}
