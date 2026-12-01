import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../auth';
import MovieCard from '../components/MovieCard';
import { Badge, Button, Field, Toggle } from '../components/ui';
import { useNav } from '../nav';
import { deleteList, getList, List, ListItem, removeFromList, updateList } from '../social';
import { colors, shadow } from '../theme';
import { useGrid } from './HomeScreen';

export default function ListScreen({ id }: { id: number }) {
  const nav = useNav();
  const { user } = useAuth();
  const { contentWidth, columns, gap, cardWidth } = useGrid();
  const [list, setList] = useState<List | null>(null);
  const [items, setItems] = useState<ListItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await getList(id);
      setList(r.list);
      setItems(r.items);
      setName(r.list.name);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const mine = !!user && list?.user_id === user.id;

  const setPublic = async (v: boolean) => {
    if (!list) return;
    setList({ ...list, is_public: v });
    try {
      await updateList(id, { is_public: v });
    } catch (e) {
      setList({ ...list });
      setError((e as Error).message);
    }
  };

  const saveName = async () => {
    try {
      await updateList(id, { name });
      setEditing(false);
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const remove = async (m: ListItem) => {
    setItems((s) => s.filter((x) => !(x.id === m.id && x.media_type === m.media_type)));
    try {
      await removeFromList(id, m.media_type, m.id);
    } catch (e) {
      setError((e as Error).message);
      load();
    }
  };

  const share = async () => {
    if (!list) return;
    const url =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}#lista-${id}`
        : undefined;
    const message = `Lista "${list.name}" de @${list.username} no Ache seu Filme${url ? `: ${url}` : ''}`;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && !(navigator as any).share && url) {
        await navigator.clipboard.writeText(url);
        setNotice('Link copiado!');
      } else {
        await Share.share({ message, url });
      }
    } catch {
      // usuário cancelou
    }
  };

  if (error && !list) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.error}>{error}</Text>
        <Button title="Voltar" onPress={nav.pop} />
      </View>
    );
  }
  if (!list) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator color={colors.navy} size="large" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ alignItems: 'center', paddingBottom: 120 }}>
      <View style={{ width: contentWidth, padding: 16 }}>
        <Pressable onPress={nav.pop} hitSlop={10} style={{ alignSelf: 'flex-start', marginBottom: 8 }}>
          <Text style={styles.back}>‹ Voltar</Text>
        </Pressable>

        {editing ? (
          <View style={{ gap: 8 }}>
            <Field value={name} onChangeText={setName} maxLength={80} autoFocus />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button title="Salvar" onPress={saveName} disabled={!name.trim()} />
              <Button title="Cancelar" kind="secondary" onPress={() => setEditing(false)} />
            </View>
          </View>
        ) : (
          <Text style={styles.title}>{list.name}</Text>
        )}
        <View style={styles.metaRow}>
          <Text style={styles.meta}>
            de @{list.username} · {items.length} {items.length === 1 ? 'título' : 'títulos'}
          </Text>
          <Badge isPublic={list.is_public} />
        </View>

        <View style={styles.actions}>
          {list.is_public && <Button title="Compartilhar" kind="secondary" onPress={share} />}
          {mine && !editing && <Button title="Renomear" kind="secondary" onPress={() => setEditing(true)} />}
        </View>
        {!!notice && <Text style={styles.notice}>{notice}</Text>}

        {mine && (
          <Toggle
            value={list.is_public}
            onChange={setPublic}
            label={list.is_public ? 'Pública: qualquer pessoa pode ver' : 'Particular: só você vê'}
          />
        )}
        {!!error && <Text style={styles.error}>{error}</Text>}

        {items.length === 0 ? (
          <Text style={[styles.meta, { marginTop: 24 }]}>
            Lista vazia. Abra um filme ou série e toque em "Adicionar a uma lista".
          </Text>
        ) : (
          <View style={[styles.grid, { gap }]}>
            {items.map((m) => (
              <View key={`${m.media_type}-${m.id}`} style={{ width: cardWidth }}>
                <MovieCard
                  movie={m}
                  width={cardWidth}
                  onPress={() => nav.push({ name: 'movie', type: m.media_type, id: m.id })}
                />
                {mine && (
                  <Pressable onPress={() => remove(m)} hitSlop={6}>
                    <Text style={styles.remove}>Remover</Text>
                  </Pressable>
                )}
              </View>
            ))}
          </View>
        )}

        {mine && (
          <View style={{ marginTop: 32 }}>
            {confirmDelete ? (
              <View style={{ gap: 8 }}>
                <Text style={styles.text}>Apagar esta lista para sempre?</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    title="Sim, apagar"
                    kind="danger"
                    onPress={async () => {
                      try {
                        await deleteList(id);
                        nav.pop();
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }}
                  />
                  <Button title="Cancelar" kind="secondary" onPress={() => setConfirmDelete(false)} />
                </View>
              </View>
            ) : (
              <Button title="Apagar lista" kind="danger" onPress={() => setConfirmDelete(true)} style={{ alignSelf: 'flex-start' }} />
            )}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  back: { color: colors.text, fontWeight: '700', fontSize: 15 },
  title: { color: colors.text, fontSize: 26, fontWeight: '700' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6, flexWrap: 'wrap' },
  meta: { color: colors.muted, fontSize: 14 },
  actions: { flexDirection: 'row', gap: 8, marginVertical: 14, flexWrap: 'wrap' },
  notice: { color: colors.green, marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 16, rowGap: 18 },
  remove: { color: colors.red, fontSize: 12, fontWeight: '700', marginTop: 4 },
  text: { color: colors.text, fontSize: 15 },
  error: { color: colors.red, marginTop: 8 },
});
