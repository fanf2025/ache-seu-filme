import { createContext, useContext } from 'react';
import type { MediaType } from './api';

export type Tab = 'home' | 'lists' | 'profile';

export type Route =
  | { name: 'root' }
  | { name: 'movie'; type: MediaType; id: number }
  | { name: 'list'; id: number }
  | { name: 'settings' };

export type Nav = {
  push: (r: Route) => void;
  pop: () => void;
  goTab: (t: Tab) => void;
  /** Volta para a tela inicial (logo do topo). */
  home: () => void;
  /** true se a pessoa está logada; se não, leva para a tela de login. */
  requireLogin: () => boolean;
};

export const NavContext = createContext<Nav | null>(null);

export function useNav(): Nav {
  const n = useContext(NavContext);
  if (!n) throw new Error('useNav fora do NavContext');
  return n;
}
