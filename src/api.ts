import { getKeys } from './keys';

export const REGION = 'BR';
const LANG = 'pt-BR';
const TMDB = 'https://api.themoviedb.org/3';
export const IMG = 'https://image.tmdb.org/t/p';

export type MovieSummary = {
  id: number;
  title: string;
  original_title?: string;
  release_date?: string;
  poster_path?: string | null;
  vote_average?: number;
};

export type Page<T> = { page: number; total_pages: number; results: T[] };

export type Provider = {
  provider_id: number;
  provider_name: string;
  logo_path: string;
  display_priority?: number;
};

export type CastMember = {
  id: number;
  name: string;
  character?: string;
  profile_path?: string | null;
};

export type Video = { key: string; site: string; type: string; name: string; iso_639_1?: string; official?: boolean };

export type RegionProviders = {
  link?: string;
  flatrate?: Provider[];
  free?: Provider[];
  ads?: Provider[];
  rent?: Provider[];
  buy?: Provider[];
};

export type MovieDetails = MovieSummary & {
  overview?: string;
  runtime?: number | null;
  backdrop_path?: string | null;
  tagline?: string;
  genres?: { id: number; name: string }[];
  imdb_id?: string | null;
  credits?: { cast: CastMember[]; crew: { job: string; name: string }[] };
  videos?: { results: Video[] };
  'watch/providers'?: { results: Record<string, RegionProviders> };
};

export type ImdbInfo = {
  rating?: string;
  votes?: string;
  rottenTomatoes?: string;
  metacritic?: string;
};

export class MissingKeyError extends Error {
  constructor() {
    super('Chave da TMDB não configurada');
  }
}

async function tmdb<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const key = getKeys().tmdb;
  if (!key) throw new MissingKeyError();

  // Aceita os dois formatos da TMDB: "API Key" (v3, 32 caracteres)
  // ou "API Read Access Token" (v4, começa com eyJ...).
  const isBearer = key.startsWith('eyJ');
  const qs = new URLSearchParams({ language: LANG });
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') qs.set(k, String(v));
  if (!isBearer) qs.set('api_key', key);

  const res = await fetch(`${TMDB}${path}?${qs.toString()}`, {
    headers: isBearer ? { Authorization: `Bearer ${key}`, accept: 'application/json' } : { accept: 'application/json' },
  });
  if (res.status === 401) throw new Error('A chave da TMDB foi recusada. Confira em Configurar chaves.');
  if (!res.ok) throw new Error(`Erro ${res.status} ao falar com a TMDB`);
  return res.json() as Promise<T>;
}

export function searchMovies(query: string, page = 1) {
  return tmdb<Page<MovieSummary>>('/search/movie', { query, page, include_adult: 'false', region: REGION });
}

export function trendingMovies(page = 1) {
  return tmdb<Page<MovieSummary>>('/trending/movie/week', { page });
}

// Todos os filmes de um serviço de streaming (ex.: tudo da Netflix no Brasil).
export function moviesOnProvider(providerId: number, page = 1) {
  return tmdb<Page<MovieSummary>>('/discover/movie', {
    page,
    watch_region: REGION,
    with_watch_providers: providerId,
    with_watch_monetization_types: 'flatrate|free|ads',
    sort_by: 'popularity.desc',
  });
}

// Serviços disponíveis no Brasil, ordenados pela relevância que a TMDB/JustWatch dá.
export async function regionProviders(): Promise<Provider[]> {
  const data = await tmdb<{ results: (Provider & { display_priorities?: Record<string, number> })[] }>(
    '/watch/providers/movie',
    { watch_region: REGION },
  );
  return data.results
    .map((p) => ({ ...p, display_priority: p.display_priorities?.[REGION] ?? p.display_priority ?? 999 }))
    .sort((a, b) => (a.display_priority ?? 999) - (b.display_priority ?? 999));
}

export function movieDetails(id: number) {
  return tmdb<MovieDetails>(`/movie/${id}`, {
    append_to_response: 'credits,videos,watch/providers',
    // Traz trailers em português e, se não houver, em inglês.
    include_video_language: 'pt,en,null',
  });
}

export function pickTrailer(videos: Video[] = []): Video | undefined {
  const yt = videos.filter((v) => v.site === 'YouTube');
  const score = (v: Video) =>
    (v.type === 'Trailer' ? 100 : v.type === 'Teaser' ? 50 : 0) +
    (v.iso_639_1 === 'pt' ? 20 : 0) +
    (v.official ? 5 : 0);
  return yt.sort((a, b) => score(b) - score(a))[0];
}

// Nota do IMDb vem da OMDb (a TMDB não tem a nota do IMDb, só o código).
export async function imdbInfo(imdbId: string): Promise<ImdbInfo | null> {
  const key = getKeys().omdb;
  if (!key || !imdbId) return null;
  try {
    const res = await fetch(`https://www.omdbapi.com/?i=${encodeURIComponent(imdbId)}&apikey=${encodeURIComponent(key)}`);
    const data = await res.json();
    if (data.Response === 'False') return null;
    const from = (src: string) => data.Ratings?.find((r: { Source: string }) => r.Source === src)?.Value;
    return {
      rating: data.imdbRating !== 'N/A' ? data.imdbRating : undefined,
      votes: data.imdbVotes !== 'N/A' ? data.imdbVotes : undefined,
      rottenTomatoes: from('Rotten Tomatoes'),
      metacritic: from('Metacritic'),
    };
  } catch {
    return null;
  }
}

export const year = (date?: string) => (date ? date.slice(0, 4) : '');
