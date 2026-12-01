import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { getKeys, saveKeys } from '../keys';
import { colors } from '../theme';

type Props = { onDone: () => void; canGoBack: boolean };

export default function SettingsScreen({ onDone, canGoBack }: Props) {
  const [tmdb, setTmdb] = useState(getKeys().tmdb);
  const [omdb, setOmdb] = useState(getKeys().omdb);

  const save = async () => {
    await saveKeys({ tmdb, omdb });
    onDone();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Configurar chaves</Text>
      <Text style={styles.text}>
        O app busca os filmes na TMDB (catálogo, elenco, trailers e onde assistir) e a nota do IMDb na OMDb. As
        duas chaves são gratuitas.
      </Text>

      <Text style={styles.label}>Chave da TMDB (obrigatória)</Text>
      <TextInput
        value={tmdb}
        onChangeText={setTmdb}
        placeholder="API Key ou API Read Access Token"
        placeholderTextColor={colors.muted}
        style={styles.input}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Pressable onPress={() => Linking.openURL('https://www.themoviedb.org/settings/api')}>
        <Text style={styles.link}>Pegar a chave em themoviedb.org/settings/api</Text>
      </Pressable>

      <Text style={styles.label}>Chave da OMDb (para a nota do IMDb)</Text>
      <TextInput
        value={omdb}
        onChangeText={setOmdb}
        placeholder="ex.: a1b2c3d4"
        placeholderTextColor={colors.muted}
        style={styles.input}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Pressable onPress={() => Linking.openURL('https://www.omdbapi.com/apikey.aspx')}>
        <Text style={styles.link}>Pegar a chave em omdbapi.com/apikey.aspx</Text>
      </Pressable>

      <View style={styles.row}>
        <Pressable onPress={save} style={[styles.button, !tmdb.trim() && { opacity: 0.5 }]} disabled={!tmdb.trim()}>
          <Text style={styles.buttonText}>Salvar</Text>
        </Pressable>
        {canGoBack && (
          <Pressable onPress={onDone} style={[styles.button, styles.secondary]}>
            <Text style={[styles.buttonText, { color: colors.text }]}>Cancelar</Text>
          </Pressable>
        )}
      </View>

      <Text style={styles.footer}>
        Este app usa a API da TMDB, mas não é endossado nem certificado pela TMDB. Dados de onde assistir fornecidos
        pela JustWatch.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, maxWidth: 600, width: '100%', alignSelf: 'center' },
  title: { color: colors.text, fontSize: 26, fontWeight: '800', marginBottom: 8 },
  text: { color: colors.muted, fontSize: 15, lineHeight: 21 },
  label: { color: colors.text, fontSize: 15, fontWeight: '700', marginTop: 22, marginBottom: 8 },
  input: {
    backgroundColor: colors.card,
    color: colors.text,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  link: { color: colors.accent, marginTop: 8, fontSize: 13 },
  row: { flexDirection: 'row', gap: 12, marginTop: 28 },
  button: { backgroundColor: colors.accent, borderRadius: 10, paddingHorizontal: 22, paddingVertical: 12 },
  secondary: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  buttonText: { color: '#111', fontWeight: '800', fontSize: 15 },
  footer: { color: colors.muted, fontSize: 12, marginTop: 36, lineHeight: 17 },
});
