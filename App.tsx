import { Feather } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/auth';
import { loadKeys } from './src/keys';
import { Nav, NavContext, Route, Tab } from './src/nav';
import HomeScreen from './src/screens/HomeScreen';
import ListScreen from './src/screens/ListScreen';
import ListsScreen from './src/screens/ListsScreen';
import MovieScreen from './src/screens/MovieScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { colors } from './src/theme';

const TABS: { key: Tab; label: string; icon: keyof typeof Feather.glyphMap }[] = [
  { key: 'home', label: 'Início', icon: 'home' },
  { key: 'lists', label: 'Listas', icon: 'bookmark' },
  { key: 'profile', label: 'Conta', icon: 'user' },
];

// Link compartilhado de lista: ...#lista-12
function initialListFromUrl(): number | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const m = window.location.hash.match(/^#lista-(\d+)$/);
  return m ? Number(m[1]) : null;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <Main />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const ROOTS: Record<Tab, Route[]> = {
  home: [{ name: 'root' }],
  lists: [{ name: 'root' }],
  profile: [{ name: 'root' }],
};

type Pending = { tab: Tab; route?: Route };

function Main() {
  const { user, loading } = useAuth();
  const [keysReady, setKeysReady] = useState(false);
  const [tab, setTab] = useState<Tab>('home');
  const [stacks, setStacks] = useState<Record<Tab, Route[]>>(ROOTS);
  const [homeKey, setHomeKey] = useState(0);
  // O que a pessoa tentou abrir sem estar logada; abre depois do login.
  const [pending, setPending] = useState<Pending | null>(null);
  const [askedLogin, setAskedLogin] = useState(false);
  const ready = keysReady && !loading;

  useEffect(() => {
    loadKeys().then(() => {
      // O app sempre abre na tela principal. Um link de lista fica guardado para depois do login.
      const listId = initialListFromUrl();
      if (listId) setPending({ tab: 'lists', route: { name: 'list', id: listId } });
      setKeysReady(true);
    });
  }, []);

  const askLogin = (p: Pending | null) => {
    setPending(p);
    setAskedLogin(true);
    setStacks((s) => ({ ...s, profile: [{ name: 'root' }] }));
    setTab('profile');
  };

  // Depois do login, abre o que a pessoa tinha tentado abrir.
  useEffect(() => {
    if (!ready || !user) return;
    setAskedLogin(false);
    if (!pending) return;
    const { tab: t, route } = pending;
    setPending(null);
    if (route) setStacks((s) => ({ ...s, [t]: [{ name: 'root' }, route] }));
    setTab(t);
  }, [ready, user, pending]);

  // Ao sair da conta, volta tudo para o início.
  useEffect(() => {
    if (ready && !user) {
      setStacks(ROOTS);
      setHomeKey((k) => k + 1);
      setTab((t) => (t === 'lists' ? 'home' : t));
    }
  }, [ready, user]);

  const nav: Nav = useMemo(
    () => ({
      push: (r) => {
        if (r.name === 'settings' && !user?.is_admin) return;
        if (!user) return askLogin({ tab, route: r });
        setStacks((s) => ({ ...s, [tab]: [...s[tab], r] }));
      },
      pop: () => setStacks((s) => ({ ...s, [tab]: s[tab].length > 1 ? s[tab].slice(0, -1) : s[tab] })),
      goTab: (t) => {
        if (!user && t === 'lists') return askLogin({ tab: t });
        setTab(t);
      },
      home: () => {
        if (tab === 'home' && stacks.home.length === 1) setHomeKey((k) => k + 1);
        setStacks((s) => ({ ...s, home: [{ name: 'root' }] }));
        setTab('home');
      },
      requireLogin: () => {
        if (user) return true;
        askLogin(null);
        return false;
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tab, user, stacks.home.length],
  );

  const stack = stacks[tab];
  const top = stack[stack.length - 1];

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1) {
        nav.pop();
        return true;
      }
      if (tab !== 'home') {
        setTab('home');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, tab, nav]);

  // Mantém o endereço do navegador em dia com a lista aberta.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const hash = top.name === 'list' ? `#lista-${top.id}` : '';
    if (window.location.hash !== hash) {
      window.history.replaceState(null, '', `${window.location.pathname}${hash}`);
    }
  }, [top]);

  const onTab = (t: Tab) => {
    if (t === tab) setStacks((s) => ({ ...s, [t]: [{ name: 'root' }] }));
    else nav.goTab(t);
  };

  return (
    <NavContext.Provider value={nav}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        <View style={styles.topBar}>
          <Pressable onPress={nav.home} accessibilityRole="link" accessibilityLabel="Achei seu Filme, voltar ao início" hitSlop={6}>
            <Image source={require('./assets/logo.png')} style={styles.logo} resizeMode="contain" />
          </Pressable>
          {!!user && (
            <Pressable onPress={() => onTab('profile')} style={styles.userPill} hitSlop={6}>
              <Text style={styles.userInitial}>{user.username.charAt(0).toUpperCase()}</Text>
            </Pressable>
          )}
        </View>
        <View style={{ flex: 1 }}>
          {!ready ? (
            <View style={styles.center}>
              <ActivityIndicator color={colors.navy} />
            </View>
          ) : (
            <>
              {/* As telas principais ficam montadas para não perder a busca ao voltar. */}
              <View style={[styles.fill, { display: tab === 'home' && top.name === 'root' ? 'flex' : 'none' }]}>
                <HomeScreen key={homeKey} />
              </View>
              <View style={[styles.fill, { display: tab === 'lists' && top.name === 'root' ? 'flex' : 'none' }]}>
                <ListsScreen active={tab === 'lists' && top.name === 'root'} />
              </View>
              <View style={[styles.fill, { display: tab === 'profile' && top.name === 'root' ? 'flex' : 'none' }]}>
                <ProfileScreen askedLogin={askedLogin && !user} />
              </View>
              {top.name === 'movie' && <MovieScreen key={`${tab}-${top.type}-${top.id}`} type={top.type} id={top.id} />}
              {top.name === 'list' && <ListScreen key={`${tab}-list-${top.id}`} id={top.id} />}
              {top.name === 'settings' && (
                <SettingsScreen
                  canGoBack
                  onDone={() => {
                    setHomeKey((k) => k + 1);
                    nav.pop();
                  }}
                />
              )}
            </>
          )}
        </View>
        <SafeAreaView edges={['bottom']} style={styles.tabWrap} pointerEvents="box-none">
          <View style={styles.tabBar}>
            {TABS.map((t) => {
              const active = t.key === tab;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => onTab(t.key)}
                  style={[styles.tab, active && styles.tabActive]}
                  accessibilityRole="tab"
                  accessibilityLabel={t.label}
                >
                  <Feather name={t.icon} size={20} color={active ? '#fff' : colors.muted} />
                  {active && <Text style={styles.tabLabel}>{t.label}</Text>}
                </Pressable>
              );
            })}
          </View>
        </SafeAreaView>
      </SafeAreaView>
    </NavContext.Provider>
  );
}

const styles = StyleSheet.create({
  topBar: {
    height: 80,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    backgroundColor: colors.bg,
  },
  logo: { width: 76, height: 76 },
  userPill: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userInitial: { color: '#fff', fontWeight: '700', fontSize: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1 },
  tabWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    backgroundColor: '#fff',
    borderRadius: 999,
    padding: 6,
    marginBottom: 14,
    width: 300,
    maxWidth: '90%',
    boxShadow: '0px 12px 32px rgba(15, 31, 61, 0.16)',
  },
  tab: {
    height: 48,
    minWidth: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
  },
  tabActive: { backgroundColor: colors.navy, paddingHorizontal: 20 },
  tabLabel: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
