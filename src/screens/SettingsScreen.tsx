import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../auth';
import { api } from '../backend';
import { Button, Field } from '../components/ui';
import { colors, shadow } from '../theme';

type Props = { onDone: () => void; canGoBack: boolean };
type Saved = { tmdb: string; omdb: string; android_package: string; android_sha256: string };

// Só o administrador chega aqui. As chaves ficam guardadas no servidor,
// nunca no aparelho de quem usa o app.
export default function SettingsScreen({ onDone, canGoBack }: Props) {
  const { user } = useAuth();
  const [saved, setSaved] = useState<Saved | null>(null);
  const [tmdb, setTmdb] = useState('');
  const [omdb, setOmdb] = useState('');
  const [pkg, setPkg] = useState('');
  const [sha, setSha] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.is_admin) return;
    api<Saved>('/admin/settings')
      .then((r) => {
        setSaved(r);
        setPkg(r.android_package || '');
        setSha(r.android_sha256 || '');
      })
      .catch((e) => setError((e as Error).message));
  }, [user?.is_admin]);

  if (!user?.is_admin) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.text}>Só o administrador pode ver as configurações.</Text>
        <Button title="Voltar" onPress={onDone} />
      </View>
    );
  }

  const save = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const r = await api<Saved>('/admin/settings', { method: 'PUT', body: { tmdb, omdb, android_package: pkg, android_sha256: sha } });
      setSaved(r);
      setTmdb('');
      setOmdb('');
      setNotice('Chaves salvas.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Configurações do app</Text>
      <Text style={styles.text}>
        Só você, como administrador, vê esta tela. O app busca os filmes na TMDB (catálogo, elenco, trailers e onde
        assistir) e a nota do IMDb na OMDb. Deixe o campo vazio para manter a chave atual.
      </Text>

      {!saved && !error && <ActivityIndicator color={colors.navy} style={{ marginTop: 24 }} />}

      <View style={styles.card}>
        <Text style={styles.label}>Chave da TMDB</Text>
        <Text style={styles.current}>Atual: {saved?.tmdb || 'nenhuma'}</Text>
        <Field value={tmdb} onChangeText={setTmdb} placeholder="Nova chave (opcional)" autoCapitalize="none" autoCorrect={false} />
        <Pressable onPress={() => Linking.openURL('https://www.themoviedb.org/settings/api')}>
          <Text style={styles.link}>Pegar a chave em themoviedb.org/settings/api</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Chave da OMDb (nota do IMDb)</Text>
        <Text style={styles.current}>Atual: {saved?.omdb || 'nenhuma'}</Text>
        <Field value={omdb} onChangeText={setOmdb} placeholder="Nova chave (opcional)" autoCapitalize="none" autoCorrect={false} />
        <Pressable onPress={() => Linking.openURL('https://www.omdbapi.com/apikey.aspx')}>
          <Text style={styles.link}>Pegar a chave em omdbapi.com/apikey.aspx</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>App Android (Google Play)</Text>
        <Text style={styles.current}>
          Nome do pacote e impressão digital SHA-256 da chave de assinatura (aparece no Play Console, em Integridade do app ›
          Assinatura do app). Isso liga o site ao app e tira a barra de endereço.
        </Text>
        <Field value={pkg} onChangeText={setPkg} placeholder="ex.: com.acheiseufilme.app" autoCapitalize="none" autoCorrect={false} />
        <Field
          value={sha}
          onChangeText={setSha}
          placeholder="AB:CD:12:... (pode colar mais de uma, separadas por vírgula)"
          autoCapitalize="characters"
          autoCorrect={false}
          multiline
        />
      </View>

      {!!error && <Text style={styles.error}>{error}</Text>}
      {!!notice && <Text style={styles.notice}>{notice}</Text>}

      <View style={styles.row}>
        <Button title="Salvar" onPress={save} loading={busy} disabled={!tmdb.trim() && !omdb.trim() && pkg === (saved?.android_package ?? '') && sha === (saved?.android_sha256 ?? '')} />
        {canGoBack && <Button title="Voltar" kind="secondary" onPress={onDone} />}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  content: { padding: 20, paddingBottom: 120, maxWidth: 600, width: '100%', alignSelf: 'center', gap: 14 },
  title: { color: colors.text, fontSize: 26, fontWeight: '700' },
  text: { color: colors.muted, fontSize: 15, lineHeight: 21 },
  card: { backgroundColor: colors.card, borderRadius: 24, padding: 16, gap: 8, ...shadow },
  label: { color: colors.text, fontSize: 16, fontWeight: '700' },
  current: { color: colors.muted, fontSize: 13 },
  link: { color: colors.navy2, fontWeight: '600', fontSize: 13 },
  row: { flexDirection: 'row', gap: 12, marginTop: 8 },
  error: { color: colors.red },
  notice: { color: colors.green },
});
