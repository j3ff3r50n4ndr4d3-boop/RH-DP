# RH PRO — LUXURY FOR WOMEN

Sistema independente de Recursos Humanos e Departamento Pessoal.

## Plataforma
- Next.js App Router + TypeScript
- Neon PostgreSQL + Neon Auth (Better Auth)
- Cloudflare Workers + Workers Static Assets
- GitHub Actions para CI/CD

## Banco de dados
Projeto Neon: `rh-pro-luxury-for-women`, banco `rh_pro`, região São Paulo. O schema inicial está em `db/schema.sql`.

## Variáveis de ambiente
Configure como secrets no GitHub Actions:
- `DATABASE_URL` — conexão privada do Neon, nunca exponha no cliente.
- `NEON_AUTH_BASE_URL` — endpoint de Neon Auth.
- `NEON_AUTH_COOKIE_SECRET` — segredo de sessão forte, exclusivo do servidor.
- `CLOUDFLARE_API_TOKEN` — token Cloudflare com permissões de editar Workers e ler conta.
- `CLOUDFLARE_ACCOUNT_ID` — ID da conta Cloudflare.

## Deploy
A migração usa vinext, recomendado pela Cloudflare para aplicações Next.js em Workers:
1. Execute `npm install`.
2. Execute `npx vinext check` e corrija incompatibilidades.
3. Configure os secrets citados no GitHub.
4. O workflow `.github/workflows/deploy-cloudflare.yml` publica após push na `main`.

A primeira implantação precisa ser validada em preview e testada antes de usar dados reais de funcionários.

## Segurança
- Nunca coloque credenciais em código, commit ou variáveis públicas.
- A aplicação deve exigir autenticação e autorização por perfil.
- Dados pessoais e trabalhistas devem ter controle de acesso e auditoria.
