# Deploy: login com Google + chave do Gemini do visitante

O site é estático (GitHub Pages). Não há servidor próprio:

```text
Navegador do visitante
 ├─ Login com Google ──────────► Supabase Auth
 ├─ Foto + prompt + chave dele ► Google Gemini (direto, a chave não passa por nós)
 └─ Favoritos ─────────────────► Supabase (tabela + Storage, protegidos por RLS)
```

Você faz os passos 1 a 4 uma vez. Leva uns 20 minutos.

## 1. Criar o projeto no Supabase

1. Entre em <https://supabase.com> e crie um projeto (plano Free, região São Paulo).
2. Em **SQL Editor → New query**, cole todo o conteúdo de [`supabase/setup.sql`](../supabase/setup.sql) e clique em **Run**.
   Isso cria a tabela `favoritos`, o bucket privado `favoritos` e as regras de acesso.
3. Em **Project Settings → API**, copie:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon public** key → `VITE_SUPABASE_ANON_KEY`

   A chave *anon* é pública por design (ela vai no site de qualquer jeito). **Nunca** use a `service_role` no frontend.

## 2. Criar o login do Google (Google Cloud)

1. Em <https://console.cloud.google.com>, crie um projeto (ou use um existente).
2. **APIs & Services → OAuth consent screen**: tipo *External*, preencha nome do app e e-mail de suporte.
   Escopos: só `email`, `profile` e `openid`.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Tipo: **Web application**
   - **Authorized JavaScript origins**: `https://arthurdtz.github.io` e `http://localhost:5173`
   - **Authorized redirect URIs**: `https://<seu-projeto>.supabase.co/auth/v1/callback`
     (o endereço exato aparece no Supabase, no passo 3 abaixo)
4. Copie o **Client ID** e o **Client secret**.

## 3. Ligar o Google no Supabase

1. **Authentication → Sign In / Providers → Google**: ative e cole o Client ID e o Client secret.
2. **Authentication → URL Configuration**:
   - **Site URL**: `https://arthurdtz.github.io/navalhe/`
   - **Redirect URLs**: adicione `https://arthurdtz.github.io/navalhe/` e `http://localhost:5173/`

## 4. Rodar localmente

```bash
cp .env.example .env.local   # e preencha com os valores do passo 1.3
npm install
npm run dev
```

Abra <http://localhost:5173>, entre com Google e cole sua chave do Gemini.

## 5. Publicar no GitHub Pages

1. No GitHub: **Settings → Secrets and variables → Actions → Variables**, crie
   `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
2. **Settings → Pages → Source: GitHub Actions**.
3. Faça merge na `main`. O workflow [`deploy.yml`](../.github/workflows/deploy.yml) roda lint + build e publica em
   `https://arthurdtz.github.io/navalhe/`.

## Checklist de segurança antes de divulgar

| Cenário | Esperado |
| --- | --- |
| Usuário A tenta ler favoritos do usuário B (trocando o `user_id` na chamada) | Supabase devolve lista vazia (RLS) |
| Usuário A tenta baixar `B/<id>.jpg` do Storage | Erro de permissão |
| Visitante sem login abre o site | Só vê a tela de entrada |
| Chave do Gemini inválida | Mensagem "Chave do Gemini inválida" e sem novas tentativas |
| Chave sem cobrança ativa | Mensagem de créditos esgotados e sem novas tentativas |
| Fechar a aba e abrir de novo | Login continua; a chave do Gemini é pedida de novo |
| Clicar em "Sair" | Volta à tela de entrada e a chave é apagada |

## Limites conhecidos

- **Cota do Gemini**: o modelo de imagem pode exigir cobrança ativa na conta do visitante. Quem não tiver não consegue gerar.
- **Chave no navegador**: fica só no `sessionStorage` da aba. Um script malicioso injetado na página (XSS) conseguiria lê-la. Por isso o site não carrega scripts de terceiros, só a fonte do Google Fonts (CSS).
- **Dados pessoais**: a foto vai para o Google Gemini a cada geração; só os favoritos ficam guardados no Supabase. Ainda falta um botão "apagar minha conta e meus dados".
