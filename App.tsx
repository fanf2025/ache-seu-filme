import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { loadKeys } from './src/keys';
import HomeScreen from './src/screens/HomeScreen';
import MovieScreen from './src/screens/MovieScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { colors } from './src/theme';

type Route = { name: 'home' } | { name: 'movie'; id: number } | { name: 'settings' };

export default function App() {
  const [ready, setReady] = useState(false);
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }]);
  const [homeKey, setHomeKey] = useState(0);

  useEffect(() => {
    loadKeys().then((keys) => {
      if (!keys.tmdb) setStack([{ name: 'settings' }]);
      setReady(true);
    });
  }, []);

  const push = (r: Route) => setStack((s) => [...s, r]);
  const pop = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));

  // Botão "voltar" do Android.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1) {
        pop();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [stack.length]);

  const route = stack[stack.length - 1];

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'left', 'right']}>
        <StatusBar style="light" />
        {!ready ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : route.name === 'settings' ? (
          <SettingsScreen
            canGoBack={stack.length > 1}
            onDone={() => {
              setHomeKey((k) => k + 1); // recarrega a lista com a chave nova
              setStack((s) => (s.length > 1 ? s.slice(0, -1) : [{ name: 'home' }]));
            }}
          />
        ) : null}
        {/* A tela inicial fica montada por baixo para não perder a busca ao voltar de um filme. */}
        {ready && stack[0].name === 'home' && (
          <View style={{ flex: 1, display: route.name === 'home' ? 'flex' : 'none' }}>
            <HomeScreen
              key={homeKey}
              onOpenMovie={(id) => push({ name: 'movie', id })}
              onOpenSettings={() => push({ name: 'settings' })}
            />
          </View>
        )}
        {route.name === 'movie' && <MovieScreen key={route.id} id={route.id} onBack={pop} />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
