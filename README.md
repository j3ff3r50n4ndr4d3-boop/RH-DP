# RH PRO — LUXURY FOR WOMEN

Sistema independente de Recursos Humanos e Departamento Pessoal.

## Stack
- Next.js App Router + TypeScript
- Neon PostgreSQL
- Neon Auth (Better Auth gerenciado)
- Netlify para hospedagem

## Configuração local
1. Copie `.env.example` para `.env.local`.
2. Preencha `DATABASE_URL` com a conexão privada do Neon.
3. Gere `NEON_AUTH_COOKIE_SECRET` com `openssl rand -base64 32`.
4. Execute `npm install` e depois `npm run dev`.

## Segurança
- Nunca exponha DATABASE_URL no navegador.
- A criação de usuários deve ser controlada pelo administrador.
- O primeiro usuário autenticado será provisionado como administrador se ainda não houver perfis cadastrados.
- Usuários seguintes precisam receber um perfil autorizado em `user_profiles`.
- A API verifica a sessão e o papel antes de permitir cadastros.
- Revise permissões, RLS e fluxos de recuperação antes de inserir dados reais.

## Banco de dados
Projeto Neon `rh-pro-luxury-for-women`, banco `rh_pro`, região São Paulo. Schema inicial criado para empresas, perfis, departamentos, cargos, colaboradores, ponto, afastamentos, folha, benefícios, documentos, parâmetros e auditoria.

## Estado inicial
Autenticação, sessão protegida, dashboard e cadastro/listagem inicial de colaboradores. Folha oficial, férias, ponto completo, documentos e relatórios continuam em desenvolvimento.
