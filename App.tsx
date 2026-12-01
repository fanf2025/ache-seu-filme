import { Feather } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AuthProvider } from './src/auth';
import { backendReady } from './src/backend';
import { getKeys, loadKeys } from './src/keys';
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

function Main() {
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>('home');
  const [stacks, setStacks] = useState<Record<Tab, Route[]>>({
    home: [{ name: 'root' }],
    lists: [{ name: 'root' }],
    profile: [{ name: 'root' }],
  });
  const [homeKey, setHomeKey] = useState(0);

  useEffect(() => {
    loadKeys().then(() => {
      const listId = initialListFromUrl();
      if (listId) {
        setTab('lists');
        setStacks((s) => ({ ...s, lists: [{ name: 'root' }, { name: 'list', id: listId }] }));
      } else if (!getKeys().tmdb && !backendReady) {
        setStacks((s) => ({ ...s, home: [{ name: 'root' }, { name: 'settings' }] }));
      }
      setReady(true);
    });
  }, []);

  const nav: Nav = useMemo(
    () => ({
      push: (r) => setStacks((s) => ({ ...s, [tab]: [...s[tab], r] })),
      pop: () => setStacks((s) => ({ ...s, [tab]: s[tab].length > 1 ? s[tab].slice(0, -1) : s[tab] })),
      goTab: (t) => setTab(t),
    }),
    [tab],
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
    else setTab(t);
  };

  return (
    <NavContext.Provider value={nav}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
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
                <ProfileScreen />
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
