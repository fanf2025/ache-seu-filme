import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../auth';
import { backendReady } from '../backend';
import ListCard from '../components/ListCard';
import { Button, Field, Segmented, Toggle } from '../components/ui';
import { useNav } from '../nav';
import { createList, List, myLists, publicLists } from '../social';
import { colors } from '../theme';

type Mode = 'mine' | 'community';

export default function ListsScreen({ active }: { active: boolean }) {
  const nav = useNav();
  const { user } = useAuth();
  const [mode, setMode] = useState<Mode>('community');
  const [lists, setLists] = useState<List[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [name, setName] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (user) setMode('mine');
  }, [user?.id]);

  const load = useCallback(async () => {
    if (!backendReady) return;
    setError(null);
    try {
      if (mode === 'mine') setLists(user ? await myLists() : []);
      else setLists(await publicLists());
    } catch (e) {
      setLists([]);
      setError((e as Error).message);
    }
  }, [mode, user?.id]);

  // Recarrega sempre que a aba é aberta.
  useEffect(() => {
    if (active) load();
  }, [active, load]);

  const create = async () => {
    setCreating(true);
    setError(null);
    try {
      const id = await createList(name, isPublic);
      setName('');
      nav.push({ name: 'list', id });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.accent}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>Listas</Text>
      {!backendReady ? (
        <Text style={styles.muted}>O servidor do app ainda não foi configurado.</Text>
      ) : (
        <>
          <Segmented
            value={mode}
            onChange={(m) => {
              setLists(null);
              setMode(m);
            }}
            options={[
              { value: 'mine', label: 'Minhas listas' },
              { value: 'community', label: 'Da comunidade' },
            ]}
          />

          {mode === 'mine' && !user && (
            <View style={styles.box}>
              <Text style={styles.text}>Entre na sua conta para criar listas particulares ou públicas.</Text>
              <Button title="Entrar ou criar conta" onPress={() => nav.goTab('profile')} />
            </View>
          )}

          {mode === 'mine' && user && (
            <View style={styles.box}>
              <Text style={styles.label}>Criar nova lista</Text>
              <Field value={name} onChangeText={setName} placeholder="Ex.: Melhores animes" maxLength={80} />
              <Toggle
                value={isPublic}
                onChange={setIsPublic}
                label={isPublic ? 'Pública: aparece para todos na comunidade' : 'Particular: só você vê'}
              />
              <Button title="Criar lista" onPress={create} loading={creating} disabled={!name.trim()} />
            </View>
          )}

          {!!error && <Text style={styles.error}>{error}</Text>}

          {lists === null ? (
            <ActivityIndicator color={colors.accent} style={{ marginTop: 30 }} />
          ) : lists.length === 0 ? (
            (mode === 'community' || user) && (
              <Text style={[styles.muted, { marginTop: 20 }]}>
                {mode === 'mine'
                  ? 'Você ainda não tem listas. Crie uma acima ou toque em "Adicionar a uma lista" em qualquer filme.'
                  : 'Ainda não há listas públicas. Crie a primeira!'}
              </Text>
            )
          ) : (
            <View style={{ gap: 10, marginTop: 16 }}>
              {lists.map((l) => (
                <ListCard
                  key={l.id}
                  list={l}
                  showOwner={mode === 'community'}
                  onPress={() => nav.push({ name: 'list', id: l.id })}
                />
              ))}
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 40, width: '100%', maxWidth: 700, alignSelf: 'center' },
  title: { color: colors.text, fontSize: 26, fontWeight: '800', marginVertical: 8 },
  box: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    gap: 10,
    marginTop: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: { color: colors.text, fontWeight: '800', fontSize: 15 },
  text: { color: colors.text, fontSize: 15 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  error: { color: colors.red, marginTop: 12 },
});
