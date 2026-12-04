// Funções puras da curtida (sem Angular): testáveis em Node (tests/likes.test.mjs).
export type LikeKind = 'story' | 'news' | 'post';
export interface LikeState { count: number; liked: boolean }
// Limite do GET /api/likes (RadarPlural.Api/Likes.cs, LikeEndpoints.MaxIds).
export const MAX_IDS = 50;

export const likeKey = (kind: LikeKind, id: string) => `${kind}:${id}`;

// Estado otimista: o que mostrar imediatamente ao clicar, antes de a API responder.
export function toggled(state: LikeState | undefined): LikeState {
  const cur = state ?? { count: 0, liked: false };
  return cur.liked ? { count: Math.max(0, cur.count - 1), liked: false } : { count: cur.count + 1, liked: true };
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

// Discreto: zero curtidas não mostra número. A partir de mil, formato compacto ("1,2 mil").
export function formatLikes(count: number | undefined): string {
  if (!count || count < 1) return '';
  if (count < 1000) return String(count);
  return new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(count);
}
