import { useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../auth';
import { backendReady } from '../backend';
import { Button, Field, Segmented } from '../components/ui';
import { useNav } from '../nav';
import { colors, shadow } from '../theme';

export default function ProfileScreen({ askedLogin }: { askedLogin?: boolean }) {
  const nav = useNav();
  const { user, signIn, signUp, signOut, deleteAccount } = useAuth();
  const [deleting, setDeleting] = useState(false);
  const [delPassword, setDelPassword] = useState('');
  const [delError, setDelError] = useState<string | null>(null);
  const [delBusy, setDelBusy] = useState(false);

  const confirmDelete = async () => {
    setDelBusy(true);
    setDelError(null);
    try {
      await deleteAccount(delPassword);
      setDeleting(false);
      setDelPassword('');
    } catch (e) {
      setDelError((e as Error).message);
    } finally {
      setDelBusy(false);
    }
  };

  const openPage = (path: string) => {
    const base = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : 'https://ache-seu-filme.facoelho765.workers.dev';
    Linking.openURL(`${base}${path}`);
  };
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
          {deleting ? (
            <View style={styles.danger}>
              <Text style={styles.dangerTitle}>Apagar minha conta</Text>
              <Text style={styles.muted}>
                Isso apaga para sempre sua conta, seus comentários e todas as suas listas. Digite sua senha para confirmar.
              </Text>
              <Field value={delPassword} onChangeText={setDelPassword} placeholder="Sua senha" secureTextEntry autoComplete="current-password" />
              {!!delError && <Text style={styles.error}>{delError}</Text>}
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                <Button title="Apagar para sempre" kind="danger" onPress={confirmDelete} loading={delBusy} disabled={!delPassword} />
                <Button
                  title="Cancelar"
                  kind="secondary"
                  onPress={() => {
                    setDeleting(false);
                    setDelPassword('');
                    setDelError(null);
                  }}
                />
              </View>
            </View>
          ) : (
            <Pressable onPress={() => setDeleting(true)} style={{ alignSelf: 'center', padding: 8 }}>
              <Text style={styles.deleteLink}>Apagar minha conta</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {askedLogin ? (
            <View style={styles.notice}>
              <Text style={styles.noticeTitle}>Entre para continuar</Text>
              <Text style={styles.muted}>
                Para abrir filmes, buscar, comentar e montar listas, entre na sua conta ou crie uma. É grátis.
              </Text>
            </View>
          ) : (
            <Text style={styles.muted}>
              Com uma conta você abre filmes e séries, comenta e cria listas particulares ou públicas.
            </Text>
          )}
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

      {!!user?.is_admin && (
        <Button
          title="Configurações do app"
          icon="settings"
          kind="secondary"
          onPress={() => nav.push({ name: 'settings' })}
          style={{ marginTop: 40 }}
        />
      )}
      <Text style={styles.footer}>
        Este app usa a API da TMDB, mas não é endossado nem certificado pela TMDB. Dados de onde assistir fornecidos pela
        JustWatch.
      </Text>
      <Pressable onPress={() => openPage('/privacidade')} style={{ marginTop: 8 }}>
        <Text style={styles.link}>Política de privacidade</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 120, width: '100%', maxWidth: 520, alignSelf: 'center' },
  title: { color: colors.text, fontSize: 26, fontWeight: '700', marginVertical: 8 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  error: { color: colors.red, fontSize: 14 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 16,
    ...shadow,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 24, fontWeight: '700' },
  name: { color: colors.text, fontSize: 20, fontWeight: '700' },
  footer: { color: colors.muted, fontSize: 12, marginTop: 24, lineHeight: 17 },
  notice: { backgroundColor: colors.soft, borderRadius: 18, padding: 14, gap: 4 },
  danger: { backgroundColor: colors.card, borderRadius: 24, padding: 16, gap: 10, borderWidth: 1, borderColor: '#f3c9c9' },
  dangerTitle: { color: colors.red, fontSize: 16, fontWeight: '700' },
  deleteLink: { color: colors.red, fontSize: 14, fontWeight: '600' },
  link: { color: colors.navy2, fontSize: 13, fontWeight: '600' },
  noticeTitle: { color: colors.navy, fontSize: 16, fontWeight: '700' },
});
