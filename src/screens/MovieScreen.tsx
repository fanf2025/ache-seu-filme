import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { details, IMG, ImdbInfo, imdbInfo, MediaType, MovieDetails, pickTrailer, Provider, year } from '../api';
import { useAuth } from '../auth';
import { backendReady } from '../backend';
import { Badge, Button, Card, CtaButton, Field, RoundButton, Toggle } from '../components/ui';
import { useNav } from '../nav';
import {
  addComment,
  addToList,
  Comment,
  createList,
  deleteComment,
  getComments,
  List,
  listsContaining,
  myLists,
  removeFromList,
  timeAgo,
} from '../social';
import { colors, radius, shadow } from '../theme';

type Props = { type: MediaType; id: number };

const GROUPS: { key: 'flatrate' | 'free' | 'ads' | 'rent' | 'buy'; label: string; icon: keyof typeof Feather.glyphMap }[] = [
  { key: 'flatrate', label: 'Incluso na assinatura', icon: 'tv' },
  { key: 'free', label: 'Grátis', icon: 'gift' },
  { key: 'ads', label: 'Grátis com anúncios', icon: 'radio' },
  { key: 'rent', label: 'Alugar', icon: 'clock' },
  { key: 'buy', label: 'Comprar', icon: 'shopping-bag' },
];

export default function MovieScreen({ type, id }: Props) {
  const nav = useNav();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const contentWidth = Math.min(width, 900);
  const [movie, setMovie] = useState<MovieDetails | null>(null);
  const [imdb, setImdb] = useState<ImdbInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    details(type, id)
      .then((m) => {
        if (!alive) return;
        setMovie(m);
        if (m.imdb_id) imdbInfo(m.imdb_id).then((r) => alive && setImdb(r));
      })
      .catch((e) => alive && setError((e as Error).message));
    return () => {
      alive = false;
    };
  }, [type, id]);

  if (error) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.error}>{error}</Text>
        <Button title="Voltar" onPress={nav.pop} />
      </View>
    );
  }
  if (!movie) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator color={colors.navy} size="large" />
      </View>
    );
  }

  const trailer = pickTrailer(movie.videos);
  const where = movie.where;
  const groups = GROUPS.map((g) => ({ ...g, items: where?.[g.key] ?? [] })).filter((g) => g.items.length > 0);
  const meta = [year(movie.release_date), movie.runtimeText].filter(Boolean).join('  ·  ');
  const openWhere = () => where?.link && Linking.openURL(where.link);
  const onAddToList = () => {
    if (!user) nav.goTab('profile');
    else setListOpen(true);
  };
  const heroHeight = Math.min(contentWidth * 0.62, 460);
  const heroImg = movie.backdrop_path ? `${IMG}/w1280${movie.backdrop_path}` : movie.poster_path ? `${IMG}/w780${movie.poster_path}` : null;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ alignItems: 'center', paddingBottom: 130 }}>
      <View style={{ width: contentWidth }}>
        <View style={{ height: heroHeight }}>
          {heroImg ? (
            <Image source={{ uri: heroImg }} style={StyleSheet.absoluteFill} />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.navy }]} />
          )}
          <LinearGradient colors={['rgba(15,31,61,0.35)', 'rgba(15,31,61,0)']} style={[StyleSheet.absoluteFill, { height: 120 }]} />
          <View style={styles.heroButtons}>
            <RoundButton icon="chevron-left" onPress={nav.pop} label="Voltar" />
            {trailer && (
              <RoundButton
                icon="play"
                label="Trailer"
                onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${trailer.key}`)}
              />
            )}
          </View>
        </View>

        <View style={styles.sheet0}>
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{movie.title}</Text>
              {movie.original_title && movie.original_title !== movie.title ? (
                <Text style={styles.original}>{movie.original_title}</Text>
              ) : null}
              <View style={styles.metaRow}>
                <Feather name="star" size={14} color={colors.navy} />
                <Text style={styles.metaStrong}>{movie.vote_average ? movie.vote_average.toFixed(1) : '—'}</Text>
                <Text style={styles.meta}>
                  {type === 'movie' ? 'Filme' : 'Série'}
                  {meta ? `  ·  ${meta}` : ''}
                </Text>
              </View>
            </View>
            {backendReady && <RoundButton icon="bookmark" onPress={onAddToList} label="Salvar em uma lista" size={46} />}
          </View>

          {!!movie.genres?.length && (
            <View style={styles.genres}>
              {movie.genres.slice(0, 4).map((g) => (
                <View key={g.id} style={styles.genre}>
                  <Text style={styles.genreText}>{g.name}</Text>
                </View>
              ))}
            </View>
          )}
          {!!movie.creditLine && <Text style={styles.credit}>{movie.creditLine}</Text>}

          <View style={styles.ratings}>
            <Pressable
              style={[styles.rating, styles.ratingImdb]}
              onPress={() => movie.imdb_id && Linking.openURL(`https://www.imdb.com/title/${movie.imdb_id}/`)}
            >
              <Text style={styles.imdbLogo}>IMDb</Text>
              <Text style={[styles.ratingValue, { color: '#fff' }]}>{imdb?.rating ? imdb.rating : '—'}</Text>
              <Text style={[styles.ratingSub, { color: 'rgba(255,255,255,0.7)' }]}>
                {imdb?.votes ? `${imdb.votes} votos` : 'abrir no IMDb'}
              </Text>
            </Pressable>
            <View style={styles.rating}>
              <Text style={styles.ratingLabel}>TMDB</Text>
              <Text style={styles.ratingValue}>{movie.vote_average ? movie.vote_average.toFixed(1) : '—'}</Text>
              <Text style={styles.ratingSub}>de 10</Text>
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
                <Text style={styles.ratingValue}>{imdb.metacritic.replace('/100', '')}</Text>
                <Text style={styles.ratingSub}>de 100</Text>
              </View>
            )}
          </View>

          {trailer && (
            <Pressable style={styles.trailer} onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${trailer.key}`)}>
              <Image source={{ uri: `https://img.youtube.com/vi/${trailer.key}/hqdefault.jpg` }} style={styles.trailerImg} />
              <LinearGradient colors={['rgba(15,31,61,0)', 'rgba(15,31,61,0.85)']} style={StyleSheet.absoluteFill} />
              <View style={styles.trailerBottom}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.trailerTitle}>Assistir trailer</Text>
                  <Text style={styles.trailerSub}>no YouTube</Text>
                </View>
                <View style={styles.playBtn}>
                  <Feather name="play" size={18} color={colors.navy} />
                </View>
              </View>
            </Pressable>
          )}

          <Text style={styles.section}>Onde assistir no Brasil</Text>
          <Card>
            {groups.length === 0 ? (
              <Text style={styles.muted}>
                Não está disponível em nenhum serviço de streaming, aluguel ou compra no Brasil no momento.
              </Text>
            ) : (
              groups.map((g, i) => (
                <View key={g.key} style={i > 0 && { marginTop: 16 }}>
                  <View style={styles.groupHead}>
                    <Feather name={g.icon} size={14} color={colors.muted} />
                    <Text style={styles.groupLabel}>{g.label}</Text>
                  </View>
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
            <Text style={styles.justwatch}>Dados de streaming fornecidos pela JustWatch.</Text>
          </Card>

          {!!movie.overview && (
            <>
              <Text style={styles.section}>Sinopse</Text>
              <Text style={styles.overview}>{movie.overview}</Text>
            </>
          )}

          {movie.cast.length > 0 && (
            <>
              <Text style={styles.section}>Elenco</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ flexGrow: 0, marginHorizontal: -20 }}
                contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingBottom: 8 }}
              >
                {movie.cast.map((c) => (
                  <View key={`${c.id}-${c.character}`} style={styles.castCard}>
                    {c.profile_path ? (
                      <Image source={{ uri: `${IMG}/w185${c.profile_path}` }} style={styles.castImg} />
                    ) : (
                      <View style={[styles.castImg, styles.castNoImg]}>
                        <Feather name="user" size={26} color="#9fb0cc" />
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

          {backendReady && (
            <View style={{ marginTop: 24 }}>
              <CtaButton
                title={user ? 'Salvar em uma lista' : 'Entre para salvar em listas'}
                subtitle={user ? 'Particular ou pública, você escolhe' : 'Crie sua conta grátis'}
                icon={user ? 'bookmark' : 'arrow-right'}
                onPress={onAddToList}
              />
            </View>
          )}

          {backendReady && <Comments type={type} id={id} />}
        </View>
      </View>

      {listOpen && user && <AddToListModal movie={movie} onClose={() => setListOpen(false)} />}
    </ScrollView>
  );
}

// ---------- Comentários ----------

function Comments({ type, id }: Props) {
  const nav = useNav();
  const { user } = useAuth();
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    getComments(type, id)
      .then(setComments)
      .catch((e) => {
        setComments([]);
        setError((e as Error).message);
      });
  }, [type, id]);

  useEffect(load, [load]);

  const send = async () => {
    if (!text.trim()) return;
    setSending(true);
    setError(null);
    try {
      await addComment(type, id, text);
      setText('');
      load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  const remove = async (c: Comment) => {
    try {
      await deleteComment(c.id);
      setComments((list) => list?.filter((x) => x.id !== c.id) ?? null);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <>
      <Text style={styles.section}>Comentários{comments?.length ? ` (${comments.length})` : ''}</Text>
      {user ? (
        <View style={{ gap: 8, marginBottom: 14 }}>
          <Field
            value={text}
            onChangeText={setText}
            placeholder={`O que você achou, @${user.username}?`}
            multiline
            maxLength={2000}
            style={{ minHeight: 80, textAlignVertical: 'top' }}
          />
          <Button title="Publicar comentário" onPress={send} loading={sending} disabled={!text.trim()} style={{ alignSelf: 'flex-start' }} />
        </View>
      ) : (
        <Pressable onPress={() => nav.goTab('profile')} style={styles.loginHint}>
          <Text style={styles.loginHintText}>Entre ou crie sua conta para comentar.</Text>
        </Pressable>
      )}
      {!!error && <Text style={styles.error}>{error}</Text>}
      {comments === null ? (
        <ActivityIndicator color={colors.navy} />
      ) : comments.length === 0 ? (
        <Text style={styles.muted}>Ninguém comentou ainda. Seja o primeiro!</Text>
      ) : (
        comments.map((c) => (
          <View key={c.id} style={styles.comment}>
            <View style={styles.commentHead}>
              <Text style={styles.commentUser}>@{c.username}</Text>
              <Text style={styles.commentTime}>{timeAgo(c.created_at)}</Text>
              {user?.id === c.user_id && (
                <Pressable onPress={() => remove(c)} hitSlop={8} style={{ marginLeft: 'auto' }}>
                  <Text style={styles.commentDelete}>Apagar</Text>
                </Pressable>
              )}
            </View>
            <Text style={styles.commentBody}>{c.body}</Text>
          </View>
        ))
      )}
    </>
  );
}

// ---------- Adicionar a uma lista ----------

function AddToListModal({ movie, onClose }: { movie: MovieDetails; onClose: () => void }) {
  const [lists, setLists] = useState<List[] | null>(null);
  const [inLists, setInLists] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState<number | null>(null);
  const [newName, setNewName] = useState('');
  const [newPublic, setNewPublic] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [l, ids] = await Promise.all([myLists(), listsContaining(movie.media_type, movie.id)]);
      setLists(l);
      setInLists(ids);
    } catch (e) {
      setLists([]);
      setError((e as Error).message);
    }
  }, [movie.media_type, movie.id]);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (l: List) => {
    setBusy(l.id);
    setError(null);
    try {
      if (inLists.has(l.id)) {
        await removeFromList(l.id, movie.media_type, movie.id);
        setInLists((s) => new Set([...s].filter((x) => x !== l.id)));
      } else {
        await addToList(l.id, movie);
        setInLists((s) => new Set([...s, l.id]));
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const create = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const id = await createList(newName, newPublic);
      await addToList(id, movie);
      setNewName('');
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <Text style={styles.sheetTitle}>Salvar “{movie.title}”</Text>
          <ScrollView style={{ maxHeight: 280 }} contentContainerStyle={{ gap: 8 }}>
            {lists === null ? (
              <ActivityIndicator color={colors.navy} />
            ) : lists.length === 0 ? (
              <Text style={styles.muted}>Você ainda não tem listas. Crie a primeira abaixo.</Text>
            ) : (
              lists.map((l) => {
                const checked = inLists.has(l.id);
                return (
                  <Pressable key={l.id} onPress={() => toggle(l)} style={styles.listRow} disabled={busy !== null}>
                    <View style={[styles.check, checked && styles.checkOn]}>
                      {busy === l.id ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        checked && <Text style={styles.checkMark}>✓</Text>
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.listName}>{l.name}</Text>
                      <Text style={styles.muted}>{l.count} {l.count === 1 ? 'título' : 'títulos'}</Text>
                    </View>
                    <Badge isPublic={l.is_public} />
                  </Pressable>
                );
              })
            )}
          </ScrollView>

          <Text style={[styles.groupLabel, { marginTop: 16 }]}>Nova lista</Text>
          <Field value={newName} onChangeText={setNewName} placeholder="Ex.: Ver no fim de semana" maxLength={80} />
          <Toggle value={newPublic} onChange={setNewPublic} label={newPublic ? 'Pública: todos podem ver' : 'Particular: só você vê'} />
          <Button title="Criar e adicionar" onPress={create} loading={creating} disabled={!newName.trim()} />
          {!!error && <Text style={[styles.error, { marginTop: 8 }]}>{error}</Text>}
          <Button title="Pronto" kind="secondary" onPress={onClose} style={{ marginTop: 10 }} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  error: { color: colors.red, fontSize: 14 },
  heroButtons: {
    position: 'absolute',
    top: 14,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sheet0: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    marginTop: -32,
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  titleRow: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  title: { color: colors.text, fontSize: 26, fontWeight: '700', lineHeight: 31, letterSpacing: -0.3 },
  original: { color: colors.muted, fontSize: 15, marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  metaStrong: { color: colors.text, fontWeight: '700', fontSize: 14 },
  meta: { color: colors.muted, fontSize: 14 },
  genres: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  genre: { backgroundColor: colors.soft, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  genreText: { color: colors.navy, fontSize: 13, fontWeight: '600' },
  credit: { color: colors.muted, fontSize: 14, marginTop: 12 },
  ratings: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 20 },
  rating: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minWidth: 100,
    flexGrow: 1,
    ...shadow,
  },
  ratingImdb: { backgroundColor: colors.navy },
  imdbLogo: {
    alignSelf: 'flex-start',
    backgroundColor: colors.imdb,
    color: '#000',
    fontWeight: '900',
    fontSize: 12,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    overflow: 'hidden',
  },
  ratingLabel: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  ratingValue: { color: colors.text, fontSize: 24, fontWeight: '700', marginTop: 6 },
  ratingSub: { color: colors.muted, fontSize: 11 },
  trailer: { marginTop: 22, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.navy, ...shadow },
  trailerImg: { width: '100%', aspectRatio: 16 / 9 },
  trailerBottom: {
    position: 'absolute',
    left: 18,
    right: 14,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  trailerTitle: { color: '#fff', fontSize: 17, fontWeight: '700' },
  trailerSub: { color: 'rgba(255,255,255,0.75)', fontSize: 13 },
  playBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { color: colors.text, fontSize: 19, fontWeight: '700', marginTop: 28, marginBottom: 12, letterSpacing: -0.2 },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  groupLabel: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  providers: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  provider: { width: 72, alignItems: 'center' },
  providerLogo: { width: 56, height: 56, borderRadius: 16 },
  providerName: { color: colors.text, fontSize: 11, textAlign: 'center', marginTop: 6 },
  justwatch: { color: colors.muted, fontSize: 11, marginTop: 14 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  overview: { color: colors.text, fontSize: 15, lineHeight: 23 },
  castCard: { width: 100 },
  castImg: { width: 100, height: 128, borderRadius: radius.md, backgroundColor: colors.soft },
  castNoImg: { alignItems: 'center', justifyContent: 'center' },
  castName: { color: colors.text, fontSize: 13, fontWeight: '700', marginTop: 8 },
  castChar: { color: colors.muted, fontSize: 12 },
  loginHint: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 16,
    marginBottom: 14,
    ...shadow,
  },
  loginHintText: { color: colors.navy, fontWeight: '700' },
  comment: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 14,
    marginBottom: 10,
    ...shadow,
  },
  commentHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  commentUser: { color: colors.navy, fontWeight: '700' },
  commentTime: { color: colors.muted, fontSize: 12 },
  commentDelete: { color: colors.red, fontSize: 12, fontWeight: '700' },
  commentBody: { color: colors.text, fontSize: 15, lineHeight: 21 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15,31,61,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: colors.bg,
    borderRadius: radius.lg,
    padding: 20,
    gap: 8,
    boxShadow: '0px 20px 50px rgba(15, 31, 61, 0.3)',
  },
  sheetTitle: { color: colors.text, fontSize: 19, fontWeight: '700', marginBottom: 8 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: 14,
    ...shadow,
  },
  check: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#c9d2e0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  checkMark: { color: '#fff', fontWeight: '900' },
  listName: { color: colors.text, fontWeight: '700', fontSize: 15 },
});
