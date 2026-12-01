import AsyncStorage from '@react-native-async-storage/async-storage';

// As chaves podem vir do arquivo .env (EXPO_PUBLIC_...) ou ser coladas
// dentro do próprio app, na tela "Configurar chaves".
export type Keys = { tmdb: string; omdb: string };

const STORAGE_KEY = 'ache-seu-filme:keys';

let current: Keys = {
  tmdb: (process.env.EXPO_PUBLIC_TMDB_API_KEY ?? '').trim(),
  omdb: (process.env.EXPO_PUBLIC_OMDB_API_KEY ?? '').trim(),
};

export function getKeys(): Keys {
  return current;
}

export async function loadKeys(): Promise<Keys> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<Keys>;
      current = {
        tmdb: saved.tmdb?.trim() || current.tmdb,
        omdb: saved.omdb?.trim() || current.omdb,
      };
    }
  } catch {
    // Sem armazenamento disponível: segue com as chaves do .env.
  }
  return current;
}

export async function saveKeys(keys: Keys): Promise<void> {
  current = { tmdb: keys.tmdb.trim(), omdb: keys.omdb.trim() };
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Mantém em memória mesmo se não conseguir salvar.
  }
}
