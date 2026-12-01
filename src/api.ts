import { API_URL, backendReady } from './backend';
import { getKeys } from './keys';

export const REGION = 'BR';
const LANG = 'pt-BR';
const TMDB = 'https://api.themoviedb.org/3';
export const IMG = 'https://image.tmdb.org/t/p';

export type MediaType = 'movie' | 'tv';

// Formato comum para filmes e séries.
export type MovieSummary = {
  id: number;
  media_type: MediaType;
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

export type CastMember = { id: number; name: string; character?: string; profile_path?: string | null };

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
  runtimeText?: string;
  backdrop_path?: string | null;
  genres?: { id: number; name: string }[];
  imdb_id?: string | null;
  creditLine?: string;
  cast: CastMember[];
  videos: Video[];
  where?: RegionProviders;
};

export type ImdbInfo = { rating?: string; votes?: string; rottenTomatoes?: string; metacritic?: string };

export class MissingKeyError extends Error {
  constructor() {
    super('Chave da TMDB não configurada');
  }
}

async function tmdb<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const key = getKeys().tmdb;
  const qs = new URLSearchParams({ language: LANG });
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') qs.set(k, String(v));
  let res: Response;
  if (!key) {
    // Sem chave no aparelho: usa a ponte do servidor, que guarda a chave.
    if (!backendReady) throw new MissingKeyError();
    res = await fetch(`${API_URL}/tmdb${path}?${qs.toString()}`);
  } else {
    // Aceita "API Key" (v3) ou "API Read Access Token" (v4, começa com eyJ).
    const isBearer = key.startsWith('eyJ');
    if (!isBearer) qs.set('api_key', key);
    res = await fetch(`${TMDB}${path}?${qs.toString()}`, {
      headers: isBearer ? { Authorization: `Bearer ${key}`, accept: 'application/json' } : { accept: 'application/json' },
    });
  }
  if (res.status === 401) throw new Error('A chave da TMDB foi recusada. Confira em Configurar chaves.');
  if (!res.ok) throw new Error(`Erro ${res.status} ao falar com a TMDB`);
  return res.json() as Promise<T>;
}

type RawItem = {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  vote_average?: number;
};

function normalize(r: RawItem, type?: MediaType): MovieSummary {
  const media_type = (type ?? (r.media_type === 'tv' ? 'tv' : 'movie')) as MediaType;
  return {
    id: r.id,
    media_type,
    title: r.title ?? r.name ?? '',
    original_title: r.original_title ?? r.original_name,
    release_date: r.release_date || r.first_air_date,
    poster_path: r.poster_path,
    vote_average: r.vote_average,
  };
}

function mapPage(p: Page<RawItem>, type?: MediaType): Page<MovieSummary> {
  return {
    page: p.page,
    total_pages: Math.min(p.total_pages, 500),
    results: p.results
      .filter((r) => !r.media_type || r.media_type === 'movie' || r.media_type === 'tv')
      .map((r) => normalize(r, type)),
  };
}

export async function search(query: string, type: MediaType, page = 1) {
  const p = await tmdb<Page<RawItem>>(`/search/${type}`, { query, page, include_adult: 'false' });
  return mapPage(p, type);
}

export async function trending(type: MediaType, page = 1) {
  return mapPage(await tmdb<Page<RawItem>>(`/trending/${type}/week`, { page }), type);
}

export type SortMode = 'popular' | 'new';

// Tudo o que está num serviço de streaming no Brasil.
export async function onProvider(type: MediaType, providerIds: number[], sort: SortMode, page = 1) {
  const today = new Date().toISOString().slice(0, 10);
  const dateField = type === 'movie' ? 'primary_release_date' : 'first_air_date';
  const p = await tmdb<Page<RawItem>>(`/discover/${type}`, {
    page,
    watch_region: REGION,
    with_watch_providers: providerIds.join('|'),
    with_watch_monetization_types: 'flatrate|free|ads',
    sort_by: sort === 'popular' ? 'popularity.desc' : `${dateField}.desc`,
    [`${dateField}.lte`]: sort === 'new' ? today : undefined,
    'vote_count.gte': sort === 'new' ? 5 : undefined,
  });
  return mapPage(p, type);
}

export async function regionProviders(type: MediaType = 'movie'): Promise<Provider[]> {
  const data = await tmdb<{ results: (Provider & { display_priorities?: Record<string, number> })[] }>(
    `/watch/providers/${type}`,
    { watch_region: REGION },
  );
  return data.results
    .map((p) => ({ ...p, display_priority: p.display_priorities?.[REGION] ?? p.display_priority ?? 999 }))
    .sort((a, b) => (a.display_priority ?? 999) - (b.display_priority ?? 999));
}

// Os serviços que aparecem como atalho na tela inicial.
export type Service = { key: string; name: string; ids: number[]; match: RegExp; logo?: string };
export const SERVICES: Service[] = [
  { key: 'netflix', name: 'Netflix', ids: [8], match: /netflix/i },
  { key: 'prime', name: 'Prime Video', ids: [119], match: /amazon prime video/i },
  { key: 'max', name: 'HBO Max', ids: [1899, 384], match: /^(hbo max|max)( amazon channel)?$/i },
  { key: 'disney', name: 'Disney+', ids: [337], match: /disney ?(\+|plus)/i },
  { key: 'crunchyroll', name: 'Crunchyroll', ids: [283], match: /crunchyroll/i },
];

// Junta os códigos fixos com os que a TMDB usa hoje (ex.: planos com anúncios).
export async function resolveServices(type: MediaType): Promise<Service[]> {
  let list: Provider[] = [];
  try {
    list = await regionProviders(type);
  } catch {
    return SERVICES;
  }
  return SERVICES.map((s) => {
    const found = list.filter((p) => s.ids.includes(p.provider_id) || s.match.test(p.provider_name));
    const ids = Array.from(new Set([...s.ids, ...found.map((p) => p.provider_id)]));
    return { ...s, ids, logo: found[0]?.logo_path };
  });
}

type RawDetails = RawItem & {
  overview?: string;
  runtime?: number | null;
  episode_run_time?: number[];
  number_of_seasons?: number;
  backdrop_path?: string | null;
  genres?: { id: number; name: string }[];
  imdb_id?: string | null;
  external_ids?: { imdb_id?: string | null };
  created_by?: { name: string }[];
  credits?: { cast: CastMember[]; crew: { job: string; name: string }[] };
  aggregate_credits?: { cast: (CastMember & { roles?: { character: string }[] })[] };
  videos?: { results: Video[] };
  'watch/providers'?: { results: Record<string, RegionProviders> };
};

export async function details(type: MediaType, id: number): Promise<MovieDetails> {
  const d = await tmdb<RawDetails>(`/${type}/${id}`, {
    append_to_response:
      type === 'movie' ? 'credits,videos,watch/providers' : 'aggregate_credits,videos,watch/providers,external_ids',
    include_video_language: 'pt,en,null',
  });
  const base = normalize(d, type);
  let runtimeText = '';
  let creditLine = '';
  let cast: CastMember[] = [];
  if (type === 'movie') {
    if (d.runtime) runtimeText = `${Math.floor(d.runtime / 60)}h ${d.runtime % 60}min`;
    const dir = d.credits?.crew.find((c) => c.job === 'Director')?.name;
    if (dir) creditLine = `Direção: ${dir}`;
    cast = d.credits?.cast ?? [];
  } else {
    if (d.number_of_seasons) runtimeText = `${d.number_of_seasons} temporada${d.number_of_seasons > 1 ? 's' : ''}`;
    if (d.created_by?.length) creditLine = `Criação: ${d.created_by.map((c) => c.name).join(', ')}`;
    cast = (d.aggregate_credits?.cast ?? []).map((c) => ({ ...c, character: c.roles?.[0]?.character }));
  }
  return {
    ...base,
    overview: d.overview,
    runtimeText,
    backdrop_path: d.backdrop_path,
    genres: d.genres,
    imdb_id: d.imdb_id ?? d.external_ids?.imdb_id ?? null,
    creditLine,
    cast: cast.slice(0, 20),
    videos: d.videos?.results ?? [],
    where: d['watch/providers']?.results?.[REGION],
  };
}

export function pickTrailer(videos: Video[] = []): Video | undefined {
  const yt = videos.filter((v) => v.site === 'YouTube');
  const score = (v: Video) =>
    (v.type === 'Trailer' ? 100 : v.type === 'Teaser' ? 50 : 0) + (v.iso_639_1 === 'pt' ? 20 : 0) + (v.official ? 5 : 0);
  return yt.sort((a, b) => score(b) - score(a))[0];
}

// Nota do IMDb vem da OMDb (a TMDB só tem o código do IMDb).
export async function imdbInfo(imdbId: string): Promise<ImdbInfo | null> {
  const key = getKeys().omdb;
  if (!imdbId || (!key && !backendReady)) return null;
  try {
    const res = await fetch(
      key
        ? `https://www.omdbapi.com/?i=${encodeURIComponent(imdbId)}&apikey=${encodeURIComponent(key)}`
        : `${API_URL}/omdb?i=${encodeURIComponent(imdbId)}`,
    );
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
