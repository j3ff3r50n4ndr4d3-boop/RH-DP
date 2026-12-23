# RH PRO — LUXURY FOR WOMEN

Sistema independente de Recursos Humanos e Departamento Pessoal.

## Plataforma
- Next.js App Router + TypeScript
- Neon PostgreSQL + Neon Auth (Better Auth)
- Cloudflare Workers com OpenNext
- GitHub Actions para CI/CD

## Banco de dados
Projeto Neon: `rh-pro-luxury-for-women`, banco `rh_pro`, região São Paulo. O schema inicial está em `db/schema.sql`.

## Secrets obrigatórios no GitHub
Cadastre em **Settings → Secrets and variables → Actions → New repository secret**:
- `DATABASE_URL` — conexão privada do Neon.
- `NEON_AUTH_BASE_URL` — endpoint de Neon Auth.
- `NEON_AUTH_COOKIE_SECRET` — segredo forte, exclusivo do servidor.
- `CLOUDFLARE_API_TOKEN` — token com permissão Workers Scripts:Edit e Account Settings:Read.
- `CLOUDFLARE_ACCOUNT_ID` — ID da conta Cloudflare.

Não envie esses valores no chat nem os grave no código.

## Deploy
A aplicação usa o adaptador OpenNext para Next.js no Cloudflare Workers:
- `npm run preview` — build e preview local no runtime Workers.
- `npm run deploy` — build e deploy no Worker.
- O workflow `.github/workflows/deploy-cloudflare.yml` executa deploy ao receber push na branch `main` e aplica os secrets de runtime ao Worker.

## Primeira conexão
No painel Cloudflare, autorize o acesso ao repositório GitHub se desejar usar Workers Builds. O workflow GitHub Actions incluído é uma alternativa e precisa dos secrets acima para executar. Após a primeira publicação, valide login, dashboard, rotas de API e acesso ao Neon antes de cadastrar dados reais.

## Segurança
- Nunca coloque credenciais em código, commits ou variáveis públicas.
- A aplicação deve exigir autenticação e autorização por perfil.
- Dados pessoais e trabalhistas devem ter controle de acesso e auditoria.


## Publicação Cloudflare
O workflow de deploy executa na branch `main`. O setup-node não usa cache npm, pois o repositório ainda não mantém lockfile versionado.
