import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  IMG,
  MovieSummary,
  moviesOnProvider,
  Page,
  Provider,
  regionProviders,
  searchMovies,
  trendingMovies,
} from '../api';
import MovieCard from '../components/MovieCard';
import { colors } from '../theme';

type Props = { onOpenMovie: (id: number) => void; onOpenSettings: () => void };

// Quantos serviços mostrar na barra de atalhos.
const TOP_PROVIDERS = 14;

export default function HomeScreen({ onOpenMovie, onOpenSettings }: Props) {
  const { width } = useWindowDimensions();
  const contentWidth = Math.min(width, 900);
  const columns = contentWidth >= 700 ? 5 : 3;
  const gap = 12;
  const cardWidth = Math.floor((contentWidth - 32 - gap * (columns - 1)) / columns);

  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [providers, setProviders] = useState<Provider[]>([]);
  const [provider, setProvider] = useState<Provider | null>(null);
  const [movies, setMovies] = useState<MovieSummary[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 400);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    regionProviders()
      .then((list) => setProviders(list.slice(0, TOP_PROVIDERS)))
      .catch(() => setProviders([]));
  }, []);

  const fetchPage = useCallback(
    (p: number): Promise<Page<MovieSummary>> => {
      if (debounced) return searchMovies(debounced, p);
      if (provider) return moviesOnProvider(provider.provider_id, p);
      return trendingMovies(p);
    },
    [debounced, provider],
  );

  const load = useCallback(
    async (p: number) => {
      const id = ++requestId.current;
      setLoading(true);
      setError(null);
      try {
        const data = await fetchPage(p);
        if (id !== requestId.current) return;
        setMovies((prev) => {
          const merged = p === 1 ? data.results : [...prev, ...data.results];
          const seen = new Set<number>();
          return merged.filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)));
        });
        setPage(p);
        setTotalPages(data.total_pages);
      } catch (e) {
        if (id === requestId.current) setError((e as Error).message);
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [fetchPage],
  );

  useEffect(() => {
    setMovies([]);
    load(1);
  }, [load]);

  const heading = debounced
    ? `Resultados para "${debounced}"`
    : provider
      ? `Filmes no ${provider.provider_name}`
      : 'Em alta nesta semana';

  return (
    <View style={styles.container}>
      <View style={[styles.inner, { width: contentWidth }]}>
        <View style={styles.header}>
          <Text style={styles.logo}>
            Ache seu <Text style={{ color: colors.accent }}>Filme</Text>
          </Text>
          <Pressable onPress={onOpenSettings} hitSlop={12} accessibilityLabel="Configurar chaves">
            <Text style={styles.gear}>⚙︎</Text>
          </Pressable>
        </View>

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar qualquer filme…"
          placeholderTextColor={colors.muted}
          style={styles.search}
          returnKeyType="search"
          autoCorrect={false}
          clearButtonMode="while-editing"
        />

        {!debounced && providers.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Pressable onPress={() => setProvider(null)} style={[styles.chip, !provider && styles.chipActive]}>
              <Text style={[styles.chipText, !provider && styles.chipTextActive]}>Em alta</Text>
            </Pressable>
            {providers.map((p) => {
              const active = provider?.provider_id === p.provider_id;
              return (
                <Pressable
                  key={p.provider_id}
                  onPress={() => setProvider(active ? null : p)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Image source={{ uri: `${IMG}/w92${p.logo_path}` }} style={styles.chipLogo} />
                  <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>
                    {p.provider_name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        <Text style={styles.heading}>{heading}</Text>

        {error ? (
          <View style={styles.center}>
            <Text style={styles.error}>{error}</Text>
            <Pressable onPress={onOpenSettings} style={styles.button}>
              <Text style={styles.buttonText}>Configurar chaves</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            key={columns}
            data={movies}
            numColumns={columns}
            keyExtractor={(m) => String(m.id)}
            columnWrapperStyle={{ gap }}
            contentContainerStyle={{ gap: 18, paddingBottom: 40 }}
            renderItem={({ item }) => <MovieCard movie={item} width={cardWidth} onPress={() => onOpenMovie(item.id)} />}
            onEndReachedThreshold={0.6}
            onEndReached={() => {
              if (!loading && page < totalPages) load(page + 1);
            }}
            ListEmptyComponent={
              loading ? undefined : (
                <Text style={styles.empty}>
                  {debounced ? 'Nenhum filme encontrado com esse nome.' : 'Nada por aqui ainda.'}
                </Text>
              )
            }
            ListFooterComponent={loading ? <ActivityIndicator color={colors.accent} style={{ margin: 24 }} /> : undefined}
            keyboardShouldPersistTaps="handled"
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, alignItems: 'center' },
  inner: { flex: 1, paddingHorizontal: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
  logo: { color: colors.text, fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  gear: { color: colors.muted, fontSize: 24 },
  search: {
    backgroundColor: colors.card,
    color: colors.text,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chips: { gap: 8, paddingVertical: 14 },
  chip: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipLogo: { width: 20, height: 20, borderRadius: 5 },
  chipText: { color: colors.text, fontSize: 13, fontWeight: '600', maxWidth: 140 },
  chipTextActive: { color: '#111' },
  heading: { color: colors.text, fontSize: 18, fontWeight: '700', marginVertical: 10 },
  center: { alignItems: 'center', padding: 24, gap: 16 },
  error: { color: colors.red, textAlign: 'center', fontSize: 15 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 40 },
  button: { backgroundColor: colors.accent, borderRadius: 10, paddingHorizontal: 18, paddingVertical: 10 },
  buttonText: { color: '#111', fontWeight: '700' },
});
