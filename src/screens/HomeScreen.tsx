import { Feather } from '@expo/vector-icons';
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
import { useAuth } from '../auth';
import MovieCard from '../components/MovieCard';
import { Button, RoundButton, Segmented } from '../components/ui';
import { useNav } from '../nav';
import { colors, radius, shadow } from '../theme';

export function useGrid() {
  const { width } = useWindowDimensions();
  const contentWidth = Math.min(width, 1100);
  const columns = contentWidth < 520 ? 2 : contentWidth < 780 ? 3 : contentWidth < 1000 ? 4 : 5;
  const gap = 14;
  const cardWidth = Math.floor((contentWidth - 40 - gap * (columns - 1)) / columns);
  return { contentWidth, columns, gap, cardWidth };
}

export default function HomeScreen() {
  const nav = useNav();
  const { user } = useAuth();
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

  const header = (
    <View>
      <View style={styles.hero}>
        <View style={[styles.heroInner, { width: contentWidth }]}>
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.hello}>{user ? `Olá, @${user.username}` : 'Olá!'}</Text>
              <Text style={styles.heroTitle}>
                Ache o filme{'\n'}
                <Text style={{ color: '#9db8e8' }}>e onde assistir</Text>
              </Text>
            </View>
            {!!user?.is_admin && (
              <RoundButton icon="settings" dark label="Configurações" onPress={() => nav.push({ name: 'settings' })} />
            )}
          </View>

          <View style={styles.searchRow}>
            <View style={styles.search}>
              <Feather name="search" size={18} color={colors.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                editable={!!user}
                placeholder={type === 'movie' ? 'Buscar qualquer filme…' : 'Buscar qualquer série…'}
                placeholderTextColor={colors.muted}
                style={styles.searchInput}
                returnKeyType="search"
                autoCorrect={false}
              />
              {!!query && (
                <Pressable onPress={() => setQuery('')} hitSlop={10}>
                  <Feather name="x" size={18} color={colors.muted} />
                </Pressable>
              )}
              {!user && (
                <Pressable
                  onPress={() => nav.requireLogin()}
                  style={StyleSheet.absoluteFill}
                  accessibilityLabel="Entre para buscar"
                />
              )}
            </View>
          </View>

          <Segmented
            dark
            value={type}
            onChange={(t) => nav.requireLogin() && setType(t)}
            options={[
              { value: 'movie', label: 'Filmes' },
              { value: 'tv', label: 'Séries' },
            ]}
          />
        </View>
      </View>

      <View style={[styles.body, { width: contentWidth }]}>
        {!debounced && (
          <>
            <Text style={styles.label}>O que está passando no streaming</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0, flexShrink: 0, marginHorizontal: -20 }}
              contentContainerStyle={styles.chips}
            >
              <Pressable onPress={() => nav.requireLogin() && setService(null)} style={[styles.chip, !current && styles.chipActive]}>
                <Feather name="trending-up" size={16} color={!current ? '#fff' : colors.navy} />
                <Text style={[styles.chipText, !current && styles.chipTextActive]}>Em alta</Text>
              </Pressable>
              {services.map((s) => {
                const active = current?.key === s.key;
                return (
                  <Pressable
                    key={s.key}
                    onPress={() => nav.requireLogin() && setService(active ? null : s.key)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    {s.logo && <Image source={{ uri: `${IMG}/w92${s.logo}` }} style={styles.chipLogo} />}
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{s.name}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {current && (
              <View style={{ marginBottom: 6 }}>
                <Segmented
                  value={sort}
                  onChange={(v) => nav.requireLogin() && setSort(v)}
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
        {!!error && (
          <View style={styles.errorBox}>
            <Text style={styles.error}>{error}</Text>
            {!!user?.is_admin && <Button title="Configurações do app" onPress={() => nav.push({ name: 'settings' })} />}
          </View>
        )}
      </View>
    </View>
  );

  return (
    <FlatList
      style={styles.container}
      key={columns}
      data={error ? [] : items}
      numColumns={columns}
      keyExtractor={(m) => `${m.media_type}-${m.id}`}
      ListHeaderComponent={header}
      columnWrapperStyle={{ gap, width: contentWidth, alignSelf: 'center', paddingHorizontal: 20 }}
      contentContainerStyle={{ gap, paddingBottom: 120 }}
      renderItem={({ item }) => (
        <MovieCard movie={item} width={cardWidth} onPress={() => nav.push({ name: 'movie', type: item.media_type, id: item.id })} />
      )}
      onEndReachedThreshold={0.6}
      onEndReached={() => {
        if (!loading && !error && page < totalPages) load(page + 1);
      }}
      ListEmptyComponent={
        loading || error ? undefined : (
          <Text style={styles.empty}>{debounced ? 'Nada encontrado com esse nome.' : 'Nada por aqui ainda.'}</Text>
        )
      }
      ListFooterComponent={loading ? <ActivityIndicator color={colors.navy} style={{ margin: 24 }} /> : undefined}
      keyboardShouldPersistTaps="handled"
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  hero: {
    backgroundColor: colors.navy,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    alignItems: 'center',
    paddingTop: 14,
    paddingBottom: 22,
  },
  heroInner: { paddingHorizontal: 20, gap: 16 },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  hello: { color: 'rgba(255,255,255,0.65)', fontSize: 14, marginBottom: 4 },
  heroTitle: { color: '#fff', fontSize: 28, fontWeight: '700', lineHeight: 33, letterSpacing: -0.3 },
  searchRow: { flexDirection: 'row', gap: 10 },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fff',
    borderRadius: radius.pill,
    paddingHorizontal: 18,
    height: 50,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 16, height: 50, outlineStyle: 'none' } as any,
  body: { alignSelf: 'center', paddingHorizontal: 20, paddingTop: 18 },
  label: { color: colors.text, fontSize: 16, fontWeight: '700' },
  chips: { gap: 10, paddingVertical: 14, paddingHorizontal: 20 },
  chip: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    ...shadow,
  },
  chipActive: { backgroundColor: colors.navy },
  chipLogo: { width: 24, height: 24, borderRadius: 7 },
  chipText: { color: colors.navy, fontSize: 14, fontWeight: '700' },
  chipTextActive: { color: '#fff' },
  heading: { color: colors.text, fontSize: 20, fontWeight: '700', marginTop: 8, marginBottom: 14, letterSpacing: -0.2 },
  errorBox: { alignItems: 'center', padding: 24, gap: 16 },
  error: { color: colors.red, textAlign: 'center', fontSize: 15 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 40 },
});
