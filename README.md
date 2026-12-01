# Ache seu Filme

App de celular (Android e iPhone) para buscar qualquer filme e ver:

- **Onde assistir no Brasil**: Netflix, Prime Video, Max, Disney+, Apple TV, Globoplay, Paramount+ e outros, separado em assinatura, grátis, aluguel e compra
- **Nota do IMDb** (e também TMDB, Rotten Tomatoes e Metacritic quando houver)
- **Elenco** com fotos e personagens
- **Trailer** (abre no YouTube, de preferência dublado/legendado em português)
- **Sinopse**, direção, duração e gêneros

Na tela inicial também dá para tocar num serviço (ex.: Netflix) e ver **todos os filmes daquele serviço** no Brasil, rolando a lista até o fim.

## De onde vêm os dados

| Informação | Fonte |
|---|---|
| Catálogo, elenco, trailers, sinopse | [TMDB](https://www.themoviedb.org) (mais de 1 milhão de filmes) |
| Onde assistir | TMDB, com dados da [JustWatch](https://www.justwatch.com) |
| Nota do IMDb | [OMDb API](https://www.omdbapi.com) |

O app cobre todos os filmes que estão no catálogo da TMDB, que é o maior catálogo aberto de filmes do mundo. Filmes muito obscuros podem ter menos informações (sem trailer ou sem foto do elenco, por exemplo).

## 1. Pegue as chaves (gratuitas)

1. **TMDB** (obrigatória): crie uma conta em themoviedb.org, depois vá em [Configurações > API](https://www.themoviedb.org/settings/api) e peça uma chave de uso pessoal. Copie a **API Key** (ou o **API Read Access Token**, qualquer um dos dois funciona).
2. **OMDb** (para a nota do IMDb): peça a chave grátis em [omdbapi.com/apikey.aspx](https://www.omdbapi.com/apikey.aspx) (plano FREE, 1.000 consultas por dia). A chave chega por e-mail e precisa ser ativada pelo link.

Você pode colar as chaves direto no app (ele pede na primeira vez e fica no ícone ⚙︎), ou criar um arquivo `.env` na pasta do projeto, copiando o `.env.example`:

```
EXPO_PUBLIC_TMDB_API_KEY=sua_chave_tmdb
EXPO_PUBLIC_OMDB_API_KEY=sua_chave_omdb
```

## 2. Rode no seu celular

Você precisa de um computador com o [Node.js](https://nodejs.org) (versão 20 ou mais nova) instalado.

1. No celular, instale o app **Expo Go** (Play Store ou App Store).
2. No computador, abra o terminal na pasta do projeto e rode:

   ```
   npm install
   npx expo start
   ```

3. Vai aparecer um QR code no terminal.
   - **Android**: abra o Expo Go e toque em "Scan QR code".
   - **iPhone**: aponte a câmera do iPhone para o QR code.

O celular e o computador precisam estar na mesma rede Wi-Fi. Se não funcionar, rode `npx expo start --tunnel`.

Para ver no navegador do computador: `npx expo start --web`.

## 3. Gerar o app instalável (opcional)

Para ter um APK de Android ou publicar nas lojas, use o EAS Build da Expo:

```
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

## Estrutura

```
App.tsx                      navegação entre as telas
src/api.ts                   chamadas à TMDB e à OMDb
src/keys.ts                  onde as chaves ficam guardadas
src/screens/HomeScreen.tsx   busca, "em alta" e filmes por serviço
src/screens/MovieScreen.tsx  detalhes do filme
src/screens/SettingsScreen.tsx  tela de chaves
```

A região está fixa no Brasil (`REGION = 'BR'` em `src/api.ts`).

---

Este app usa a API da TMDB, mas não é endossado nem certificado pela TMDB. Dados de onde assistir fornecidos pela JustWatch.

## Contas, comentários e listas (Cloudflare)

O servidor fica em `cloudflare/worker.js` (um Cloudflare Worker) e usa um banco D1 chamado `ache-seu-filme`, com as tabelas de `cloudflare/schema.sql`. No Worker, a ligação com o banco precisa se chamar `DB`.

O app encontra o servidor pela variável `EXPO_PUBLIC_API_URL` (o endereço `https://...workers.dev` do Worker).
