import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { IMG, ImdbInfo, imdbInfo, MovieDetails, movieDetails, pickTrailer, Provider, REGION, year } from '../api';
import { colors } from '../theme';

type Props = { id: number; onBack: () => void };

const GROUPS: { key: 'flatrate' | 'free' | 'ads' | 'rent' | 'buy'; label: string }[] = [
  { key: 'flatrate', label: 'Incluso na assinatura' },
  { key: 'free', label: 'Grátis' },
  { key: 'ads', label: 'Grátis com anúncios' },
  { key: 'rent', label: 'Alugar' },
  { key: 'buy', label: 'Comprar' },
];

export default function MovieScreen({ id, onBack }: Props) {
  const { width } = useWindowDimensions();
  const contentWidth = Math.min(width, 900);
  const [movie, setMovie] = useState<MovieDetails | null>(null);
  const [imdb, setImdb] = useState<ImdbInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setMovie(null);
    setImdb(null);
    setError(null);
    movieDetails(id)
      .then((m) => {
        if (!alive) return;
        setMovie(m);
        if (m.imdb_id) imdbInfo(m.imdb_id).then((r) => alive && setImdb(r));
      })
      .catch((e) => alive && setError((e as Error).message));
    return () => {
      alive = false;
    };
  }, [id]);

  if (error) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.error}>{error}</Text>
        <Pressable onPress={onBack} style={styles.button}>
          <Text style={styles.buttonText}>Voltar</Text>
        </Pressable>
      </View>
    );
  }

  if (!movie) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  const trailer = pickTrailer(movie.videos?.results);
  const where = movie['watch/providers']?.results?.[REGION];
  const groups = GROUPS.map((g) => ({ ...g, items: where?.[g.key] ?? [] })).filter((g) => g.items.length > 0);
  const director = movie.credits?.crew.find((c) => c.job === 'Director')?.name;
  const cast = (movie.credits?.cast ?? []).slice(0, 20);
  const runtime = movie.runtime ? `${Math.floor(movie.runtime / 60)}h ${movie.runtime % 60}min` : '';
  const meta = [year(movie.release_date), runtime, movie.genres?.map((g) => g.name).join(', ')]
    .filter(Boolean)
    .join('  ·  ');
  const openWhere = () => where?.link && Linking.openURL(where.link);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ alignItems: 'center', paddingBottom: 48 }}>
      <View style={{ width: contentWidth }}>
        <View>
          {movie.backdrop_path ? (
            <Image
              source={{ uri: `${IMG}/w780${movie.backdrop_path}` }}
              style={{ width: contentWidth, height: contentWidth * 0.56 }}
            />
          ) : (
            <View style={{ width: contentWidth, height: 120, backgroundColor: colors.card }} />
          )}
          <View style={styles.backdropShade} />
          <Pressable onPress={onBack} style={styles.back} hitSlop={10} accessibilityLabel="Voltar">
            <Text style={styles.backText}>‹ Voltar</Text>
          </Pressable>
        </View>

        <View style={styles.body}>
          <View style={styles.titleRow}>
            {movie.poster_path && (
              <Image source={{ uri: `${IMG}/w342${movie.poster_path}` }} style={styles.poster} />
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{movie.title}</Text>
              {movie.original_title && movie.original_title !== movie.title && (
                <Text style={styles.original}>{movie.original_title}</Text>
              )}
              <Text style={styles.meta}>{meta}</Text>
              {director && <Text style={styles.meta}>Direção: {director}</Text>}
            </View>
          </View>

          {/* Notas */}
          <View style={styles.ratings}>
            <Pressable
              style={[styles.rating, styles.imdb]}
              onPress={() => movie.imdb_id && Linking.openURL(`https://www.imdb.com/title/${movie.imdb_id}/`)}
            >
              <Text style={styles.imdbLogo}>IMDb</Text>
              <Text style={styles.ratingValue}>{imdb?.rating ? `${imdb.rating}/10` : '—'}</Text>
              {imdb?.votes && <Text style={styles.ratingSub}>{imdb.votes} votos</Text>}
              {!imdb?.rating && <Text style={styles.ratingSub}>abrir no IMDb</Text>}
            </Pressable>
            <View style={styles.rating}>
              <Text style={styles.ratingLabel}>TMDB</Text>
              <Text style={styles.ratingValue}>{movie.vote_average ? movie.vote_average.toFixed(1) : '—'}/10</Text>
            </View>
            {imdb?.rottenTomatoes && (
              <View style={styles.rating}>
                <Text style={styles.ratingLabel}>Rotten Tomatoes</Text>
                <Text style={styles.ratingValue}>{imdb.rottenTomatoes}</Text>
              </View>
            )}
            {imdb?.metacritic && (
              <View style={styles.rating}>
                <Text style={styles.ratingLabel}>Metacritic</Text>
                <Text style={styles.ratingValue}>{imdb.metacritic}</Text>
              </View>
            )}
          </View>

          {/* Trailer */}
          {trailer && (
            <Pressable
              style={styles.trailer}
              onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${trailer.key}`)}
            >
              <Image source={{ uri: `https://img.youtube.com/vi/${trailer.key}/hqdefault.jpg` }} style={styles.trailerImg} />
              <View style={styles.play}>
                <Text style={styles.playText}>▶  Assistir trailer</Text>
              </View>
            </Pressable>
          )}

          {/* Onde assistir */}
          <Text style={styles.section}>Onde assistir no Brasil</Text>
          {groups.length === 0 ? (
            <Text style={styles.muted}>
              Este filme não está disponível em nenhum serviço de streaming, aluguel ou compra no Brasil no momento.
            </Text>
          ) : (
            groups.map((g) => (
              <View key={g.key} style={{ marginBottom: 14 }}>
                <Text style={styles.groupLabel}>{g.label}</Text>
                <View style={styles.providers}>
                  {g.items.map((p: Provider) => (
                    <Pressable key={p.provider_id} style={styles.provider} onPress={openWhere}>
                      <Image source={{ uri: `${IMG}/w92${p.logo_path}` }} style={styles.providerLogo} />
                      <Text style={styles.providerName} numberOfLines={2}>
                        {p.provider_name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))
          )}
          <Text style={styles.credit}>Dados de streaming fornecidos pela JustWatch.</Text>

          {/* Sinopse */}
          {!!movie.overview && (
            <>
              <Text style={styles.section}>Sinopse</Text>
              <Text style={styles.overview}>{movie.overview}</Text>
            </>
          )}

          {/* Elenco */}
          {cast.length > 0 && (
            <>
              <Text style={styles.section}>Elenco</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
                {cast.map((c) => (
                  <View key={`${c.id}-${c.character}`} style={styles.castCard}>
                    {c.profile_path ? (
                      <Image source={{ uri: `${IMG}/w185${c.profile_path}` }} style={styles.castImg} />
                    ) : (
                      <View style={[styles.castImg, styles.castNoImg]}>
                        <Text style={{ color: colors.muted, fontSize: 28 }}>{c.name.charAt(0)}</Text>
                      </View>
                    )}
                    <Text style={styles.castName} numberOfLines={2}>
                      {c.name}
                    </Text>
                    {!!c.character && (
                      <Text style={styles.castChar} numberOfLines={2}>
                        {c.character}
                      </Text>
                    )}
                  </View>
                ))}
              </ScrollView>
            </>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  error: { color: colors.red, textAlign: 'center', fontSize: 15 },
  button: { backgroundColor: colors.accent, borderRadius: 10, paddingHorizontal: 18, paddingVertical: 10 },
  buttonText: { color: '#111', fontWeight: '700' },
  backdropShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(14,15,19,0.35)' },
  back: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  backText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  body: { paddingHorizontal: 16 },
  titleRow: { flexDirection: 'row', gap: 14, marginTop: -50, alignItems: 'flex-end' },
  poster: { width: 110, height: 165, borderRadius: 10, borderWidth: 2, borderColor: colors.bg },
  title: { color: colors.text, fontSize: 24, fontWeight: '800', lineHeight: 28 },
  original: { color: colors.muted, fontSize: 14, fontStyle: 'italic', marginTop: 2 },
  meta: { color: colors.muted, fontSize: 13, marginTop: 4 },
  ratings: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 },
  rating: {
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 96,
    borderWidth: 1,
    borderColor: colors.border,
  },
  imdb: { borderColor: colors.accent },
  imdbLogo: {
    alignSelf: 'flex-start',
    backgroundColor: colors.accent,
    color: '#000',
    fontWeight: '900',
    fontSize: 12,
    paddingHorizontal: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  ratingLabel: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  ratingValue: { color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 4 },
  ratingSub: { color: colors.muted, fontSize: 11 },
  trailer: { marginTop: 20, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.card },
  trailerImg: { width: '100%', aspectRatio: 16 / 9 },
  play: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  playText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '800',
    backgroundColor: colors.red,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    overflow: 'hidden',
  },
  section: { color: colors.text, fontSize: 19, fontWeight: '800', marginTop: 26, marginBottom: 10 },
  groupLabel: { color: colors.muted, fontSize: 13, fontWeight: '700', marginBottom: 8 },
  providers: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  provider: { width: 72, alignItems: 'center' },
  providerLogo: { width: 52, height: 52, borderRadius: 12 },
  providerName: { color: colors.text, fontSize: 11, textAlign: 'center', marginTop: 4 },
  credit: { color: colors.muted, fontSize: 11, marginTop: 2 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  overview: { color: colors.text, fontSize: 15, lineHeight: 22 },
  castCard: { width: 96 },
  castImg: { width: 96, height: 132, borderRadius: 10, backgroundColor: colors.card },
  castNoImg: { alignItems: 'center', justifyContent: 'center' },
  castName: { color: colors.text, fontSize: 13, fontWeight: '700', marginTop: 6 },
  castChar: { color: colors.muted, fontSize: 12 },
});
