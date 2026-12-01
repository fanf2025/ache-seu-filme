// Visual claro com azul-marinho (cards arredondados e sombras suaves).
export const colors = {
  bg: '#eef1f6', // fundo cinza-azulado
  card: '#ffffff',
  cardAlt: '#e6ecf5',
  soft: '#dbe6f7', // azul bem claro
  text: '#0f172a',
  muted: '#6b7487',
  navy: '#0f1f3d',
  navy2: '#1d3461',
  accent: '#0f1f3d', // cor principal (botões, item ativo)
  onAccent: '#ffffff',
  imdb: '#f5c518',
  red: '#d64545',
  green: '#2f9e6e',
  border: '#e2e7ef',
};

export const radius = { sm: 12, md: 18, lg: 24, pill: 999 };

export const shadow = {
  boxShadow: '0px 8px 24px rgba(15, 31, 61, 0.08)',
} as const;

export const shadowStrong = {
  boxShadow: '0px 12px 32px rgba(15, 31, 61, 0.16)',
} as const;
