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
import { Badge, Button, Field, Toggle } from '../components/ui';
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
import { colors } from '../theme';

type Props = { type: MediaType; id: number };

const GROUPS: { key: 'flatrate' | 'free' | 'ads' | 'rent' | 'buy'; label: string }[] = [
  { key: 'flatrate', label: 'Incluso na assinatura' },
  { key: 'free', label: 'Grátis' },
  { key: 'ads', label: 'Grátis com anúncios' },
  { key: 'rent', label: 'Alugar' },
  { key: 'buy', label: 'Comprar' },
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
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  const trailer = pickTrailer(movie.videos);
  const where = movie.where;
  const groups = GROUPS.map((g) => ({ ...g, items: where?.[g.key] ?? [] })).filter((g) => g.items.length > 0);
  const meta = [year(movie.release_date), movie.runtimeText, movie.genres?.map((g) => g.name).join(', ')]
    .filter(Boolean)
    .join('  ·  ');
  const openWhere = () => where?.link && Linking.openURL(where.link);
  const onAddToList = () => {
    if (!user) nav.goTab('profile');
    else setListOpen(true);
  };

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
          <Pressable onPress={nav.pop} style={styles.back} hitSlop={10} accessibilityLabel="Voltar">
            <Text style={styles.backText}>‹ Voltar</Text>
          </Pressable>
        </View>

        <View style={styles.body}>
          <View style={styles.titleRow}>
            {movie.poster_path && <Image source={{ uri: `${IMG}/w342${movie.poster_path}` }} style={styles.poster} />}
            <View style={{ flex: 1 }}>
              <Text style={styles.kind}>{type === 'movie' ? 'Filme' : 'Série'}</Text>
              <Text style={styles.title}>{movie.title}</Text>
              {movie.original_title && movie.original_title !== movie.title && (
                <Text style={styles.original}>{movie.original_title}</Text>
              )}
              <Text style={styles.meta}>{meta}</Text>
              {!!movie.creditLine && <Text style={styles.meta}>{movie.creditLine}</Text>}
            </View>
          </View>

          {backendReady && (
            <Button
              title={user ? '＋ Adicionar a uma lista' : '＋ Entre para salvar em uma lista'}
              kind="secondary"
              onPress={onAddToList}
              style={{ marginTop: 16 }}
            />
          )}

          <View style={styles.ratings}>
            <Pressable
              style={[styles.rating, styles.imdb]}
              onPress={() => movie.imdb_id && Linking.openURL(`https://www.imdb.com/title/${movie.imdb_id}/`)}
            >
              <Text style={styles.imdbLogo}>IMDb</Text>
              <Text style={styles.ratingValue}>{imdb?.rating ? `${imdb.rating}/10` : '—'}</Text>
              {imdb?.votes ? (
                <Text style={styles.ratingSub}>{imdb.votes} votos</Text>
              ) : (
                <Text style={styles.ratingSub}>abrir no IMDb</Text>
              )}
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

          <Text style={styles.section}>Onde assistir no Brasil</Text>
          {groups.length === 0 ? (
            <Text style={styles.muted}>
              Não está disponível em nenhum serviço de streaming, aluguel ou compra no Brasil no momento.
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

          {!!movie.overview && (
            <>
              <Text style={styles.section}>Sinopse</Text>
              <Text style={styles.overview}>{movie.overview}</Text>
            </>
          )}

          {movie.cast.length > 0 && (
            <>
              <Text style={styles.section}>Elenco</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
                {movie.cast.map((c) => (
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
        <ActivityIndicator color={colors.accent} />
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
              <ActivityIndicator color={colors.accent} />
            ) : lists.length === 0 ? (
              <Text style={styles.muted}>Você ainda não tem listas. Crie a primeira abaixo.</Text>
            ) : (
              lists.map((l) => {
                const checked = inLists.has(l.id);
                return (
                  <Pressable key={l.id} onPress={() => toggle(l)} style={styles.listRow} disabled={busy !== null}>
                    <View style={[styles.check, checked && styles.checkOn]}>
                      {busy === l.id ? (
                        <ActivityIndicator size="small" color="#111" />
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
  kind: { color: colors.accent, fontSize: 12, fontWeight: '800', marginBottom: 2 },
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
  play: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.35)' },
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
  loginHint: {
    backgroundColor: colors.card,
    borderRadius: 10,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  loginHintText: { color: colors.accent, fontWeight: '700' },
  comment: { borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: 12 },
  commentHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  commentUser: { color: colors.text, fontWeight: '800' },
  commentTime: { color: colors.muted, fontSize: 12 },
  commentDelete: { color: colors.red, fontSize: 12, fontWeight: '700' },
  commentBody: { color: colors.text, fontSize: 15, lineHeight: 21 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  sheet: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: colors.bg,
    borderRadius: 16,
    padding: 18,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sheetTitle: { color: colors.text, fontSize: 18, fontWeight: '800', marginBottom: 8 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 10,
    padding: 12,
  },
  check: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  checkMark: { color: '#111', fontWeight: '900' },
  listName: { color: colors.text, fontWeight: '700', fontSize: 15 },
});
