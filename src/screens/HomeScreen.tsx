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
  MediaType,
  MovieSummary,
  onProvider,
  Page,
  resolveServices,
  search,
  Service,
  SERVICES,
  SortMode,
  trending,
} from '../api';
import MovieCard from '../components/MovieCard';
import { Segmented } from '../components/ui';
import { useNav } from '../nav';
import { colors } from '../theme';

export function useGrid() {
  const { width } = useWindowDimensions();
  const contentWidth = Math.min(width, 900);
  const columns = contentWidth >= 700 ? 5 : contentWidth >= 500 ? 4 : 3;
  const gap = 12;
  const cardWidth = Math.floor((contentWidth - 32 - gap * (columns - 1)) / columns);
  return { contentWidth, columns, gap, cardWidth };
}

export default function HomeScreen() {
  const nav = useNav();
  const { contentWidth, columns, gap, cardWidth } = useGrid();

  const [type, setType] = useState<MediaType>('movie');
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [services, setServices] = useState<Service[]>(SERVICES);
  const [service, setService] = useState<string | null>(null);
  const [sort, setSort] = useState<SortMode>('popular');
  const [items, setItems] = useState<MovieSummary[]>([]);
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
    resolveServices(type).then(setServices);
  }, [type]);

  const current = services.find((s) => s.key === service) ?? null;

  const fetchPage = useCallback(
    (p: number): Promise<Page<MovieSummary>> => {
      if (debounced) return search(debounced, type, p);
      if (current) return onProvider(type, current.ids, sort, p);
      return trending(type, p);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [debounced, type, current?.ids.join(','), sort],
  );

  const load = useCallback(
    async (p: number) => {
      const id = ++requestId.current;
      setLoading(true);
      setError(null);
      try {
        const data = await fetchPage(p);
        if (id !== requestId.current) return;
        setItems((prev) => {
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
    setItems([]);
    load(1);
  }, [load]);

  const noun = type === 'movie' ? 'Filmes' : 'Séries';
  const heading = debounced
    ? `Resultados para "${debounced}"`
    : current
      ? `${noun} ${sort === 'new' ? 'que chegaram' : 'em alta'} no ${current.name}`
      : `${noun} em alta nesta semana`;

  return (
    <View style={styles.container}>
      <View style={[styles.inner, { width: contentWidth }]}>
        <View style={styles.header}>
          <Text style={styles.logo}>
            Ache seu <Text style={{ color: colors.accent }}>Filme</Text>
          </Text>
          <Pressable onPress={() => nav.push({ name: 'settings' })} hitSlop={12} accessibilityLabel="Configurar chaves">
            <Text style={styles.gear}>⚙︎</Text>
          </Pressable>
        </View>

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={type === 'movie' ? 'Buscar qualquer filme…' : 'Buscar qualquer série…'}
          placeholderTextColor={colors.muted}
          style={styles.search}
          returnKeyType="search"
          autoCorrect={false}
          clearButtonMode="while-editing"
        />

        <View style={{ marginTop: 12 }}>
          <Segmented
            value={type}
            onChange={setType}
            options={[
              { value: 'movie', label: 'Filmes' },
              { value: 'tv', label: 'Séries' },
            ]}
          />
        </View>

        {!debounced && (
          <>
            <Text style={styles.label}>O que está passando no streaming</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0, flexShrink: 0 }}
              contentContainerStyle={styles.chips}
            >
              <Pressable onPress={() => setService(null)} style={[styles.chip, !current && styles.chipActive]}>
                <Text style={[styles.chipText, !current && styles.chipTextActive]}>Em alta</Text>
              </Pressable>
              {services.map((s) => {
                const active = current?.key === s.key;
                return (
                  <Pressable
                    key={s.key}
                    onPress={() => setService(active ? null : s.key)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    {s.logo && <Image source={{ uri: `${IMG}/w92${s.logo}` }} style={styles.chipLogo} />}
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{s.name}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {current && (
              <View style={{ marginBottom: 4 }}>
                <Segmented
                  value={sort}
                  onChange={setSort}
                  options={[
                    { value: 'popular', label: 'Mais vistos' },
                    { value: 'new', label: 'Lançamentos' },
                  ]}
                />
              </View>
            )}
          </>
        )}

        <Text style={styles.heading}>{heading}</Text>

        {error ? (
          <View style={styles.center}>
            <Text style={styles.error}>{error}</Text>
            <Pressable onPress={() => nav.push({ name: 'settings' })} style={styles.button}>
              <Text style={styles.buttonText}>Configurar chaves</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            key={columns}
            data={items}
            numColumns={columns}
            keyExtractor={(m) => `${m.media_type}-${m.id}`}
            columnWrapperStyle={{ gap }}
            contentContainerStyle={{ gap: 18, paddingBottom: 40 }}
            renderItem={({ item }) => (
              <MovieCard
                movie={item}
                width={cardWidth}
                onPress={() => nav.push({ name: 'movie', type: item.media_type, id: item.id })}
              />
            )}
            onEndReachedThreshold={0.6}
            onEndReached={() => {
              if (!loading && page < totalPages) load(page + 1);
            }}
            ListEmptyComponent={
              loading ? undefined : (
                <Text style={styles.empty}>{debounced ? 'Nada encontrado com esse nome.' : 'Nada por aqui ainda.'}</Text>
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
  label: { color: colors.muted, fontSize: 13, fontWeight: '700', marginTop: 14 },
  chips: { gap: 8, paddingVertical: 10 },
  chip: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    borderRadius: 999,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipLogo: { width: 22, height: 22, borderRadius: 5 },
  chipText: { color: colors.text, fontSize: 14, fontWeight: '700' },
  chipTextActive: { color: '#111' },
  heading: { color: colors.text, fontSize: 18, fontWeight: '700', marginVertical: 10 },
  center: { alignItems: 'center', padding: 24, gap: 16 },
  error: { color: colors.red, textAlign: 'center', fontSize: 15 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 40 },
  button: { backgroundColor: colors.accent, borderRadius: 10, paddingHorizontal: 18, paddingVertical: 10 },
  buttonText: { color: '#111', fontWeight: '700' },
});
