import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../auth';
import { backendReady } from '../backend';
import { Button, Field, Segmented } from '../components/ui';
import { useNav } from '../nav';
import { colors } from '../theme';

export default function ProfileScreen() {
  const nav = useNav();
  const { user, signIn, signUp, signOut } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('signup');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      if (mode === 'login') await signIn(email, password);
      else await signUp(email, username, password);
      setPassword('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Minha conta</Text>

      {!backendReady ? (
        <Text style={styles.muted}>O servidor do app ainda não foi configurado.</Text>
      ) : user ? (
        <View style={{ gap: 14 }}>
          <View style={styles.card}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{user.username.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>@{user.username}</Text>
              <Text style={styles.muted}>{user.email}</Text>
            </View>
          </View>
          <Button title="Minhas listas" onPress={() => nav.goTab('lists')} />
          <Button title="Sair da conta" kind="secondary" onPress={signOut} />
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <Text style={styles.muted}>
            Com uma conta você comenta filmes e séries e cria listas particulares ou públicas.
          </Text>
          <Segmented
            value={mode}
            onChange={(m) => {
              setMode(m);
              setError(null);
            }}
            options={[
              { value: 'signup', label: 'Criar conta' },
              { value: 'login', label: 'Entrar' },
            ]}
          />
          <Field
            value={email}
            onChangeText={setEmail}
            placeholder={mode === 'login' ? 'E-mail ou nome de usuário' : 'E-mail'}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType={mode === 'login' ? 'default' : 'email-address'}
            autoComplete={mode === 'login' ? 'username' : 'email'}
          />
          {mode === 'signup' && (
            <Field
              value={username}
              onChangeText={setUsername}
              placeholder="Nome de usuário (ex.: fabricio)"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={30}
            />
          )}
          <Field
            value={password}
            onChangeText={setPassword}
            placeholder="Senha (mínimo 6 caracteres)"
            secureTextEntry
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            onSubmitEditing={submit}
          />
          {!!error && <Text style={styles.error}>{error}</Text>}
          <Button
            title={mode === 'login' ? 'Entrar' : 'Criar conta'}
            onPress={submit}
            loading={busy}
            disabled={!email.trim() || !password || (mode === 'signup' && !username.trim())}
          />
        </View>
      )}

      <Button title="Configurar chaves de filmes" kind="secondary" onPress={() => nav.push({ name: 'settings' })} style={{ marginTop: 40 }} />
      <Text style={styles.footer}>
        Este app usa a API da TMDB, mas não é endossado nem certificado pela TMDB. Dados de onde assistir fornecidos pela
        JustWatch.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 40, width: '100%', maxWidth: 520, alignSelf: 'center' },
  title: { color: colors.text, fontSize: 26, fontWeight: '800', marginVertical: 8 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  error: { color: colors.red, fontSize: 14 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#111', fontSize: 24, fontWeight: '900' },
  name: { color: colors.text, fontSize: 20, fontWeight: '800' },
  footer: { color: colors.muted, fontSize: 12, marginTop: 24, lineHeight: 17 },
});
