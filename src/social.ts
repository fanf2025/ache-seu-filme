import type { MediaType, MovieSummary } from './api';
import { api } from './backend';

export type Comment = { id: number; body: string; created_at: string; user_id: number; username: string };

export type List = {
  id: number;
  user_id: number;
  name: string;
  description: string | null;
  is_public: boolean;
  created_at: string;
  username: string;
  count: number;
  covers: string[];
};

export type ListItem = MovieSummary & { added_at: string };

// ---------- Comentários ----------

export async function getComments(type: MediaType, id: number) {
  return (await api<{ comments: Comment[] }>(`/comments?type=${type}&id=${id}`)).comments;
}

export const addComment = (type: MediaType, id: number, body: string) =>
  api('/comments', { method: 'POST', body: { type, id, body: body.trim() } });

export const deleteComment = (id: number) => api(`/comments/${id}`, { method: 'DELETE' });

// ---------- Listas ----------

export async function myLists() {
  return (await api<{ lists: List[] }>('/lists/mine')).lists;
}

export async function publicLists() {
  return (await api<{ lists: List[] }>('/lists/public')).lists;
}

type RawItem = {
  media_type: MediaType;
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  release_date: string | null;
  added_at: string;
};

export async function getList(id: number): Promise<{ list: List; items: ListItem[] }> {
  const r = await api<{ list: List; items: RawItem[] }>(`/lists/${id}`);
  return {
    list: r.list,
    items: r.items.map((i) => ({
      id: i.tmdb_id,
      media_type: i.media_type,
      title: i.title,
      poster_path: i.poster_path,
      release_date: i.release_date ?? undefined,
      added_at: i.added_at,
    })),
  };
}

export async function createList(name: string, isPublic: boolean, description?: string) {
  return (await api<{ id: number }>('/lists', { method: 'POST', body: { name, is_public: isPublic, description } })).id;
}

export const updateList = (id: number, fields: Partial<Pick<List, 'name' | 'is_public' | 'description'>>) =>
  api(`/lists/${id}`, { method: 'PATCH', body: fields });

export const deleteList = (id: number) => api(`/lists/${id}`, { method: 'DELETE' });

export const addToList = (listId: number, m: MovieSummary) =>
  api(`/lists/${listId}/items`, {
    method: 'POST',
    body: {
      media_type: m.media_type,
      tmdb_id: m.id,
      title: m.title,
      poster_path: m.poster_path ?? null,
      release_date: m.release_date ?? null,
    },
  });

export const removeFromList = (listId: number, type: MediaType, id: number) =>
  api(`/lists/${listId}/items/${type}/${id}`, { method: 'DELETE' });

export async function listsContaining(type: MediaType, id: number): Promise<Set<number>> {
  return new Set((await api<{ ids: number[] }>(`/lists/containing?type=${type}&id=${id}`)).ids);
}

export function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'agora';
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  if (s < 86400 * 30) return `há ${Math.floor(s / 86400)} d`;
  return new Date(iso).toLocaleDateString('pt-BR');
}
