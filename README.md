# Formulista

Crie formulários com IA, edite perguntas e alternativas e exporte para o Google Forms. Inclui importação de formulários e sincronização de respostas com uma conta Google.

## Desenvolvimento
Requer Bun compatível com o lockfile.
```sh
bun install --frozen-lockfile
bun run dev
```

## Verificações
```sh
bun run lint
bun run test
bun run build
```

Configure os segredos de Supabase, Lovable AI Gateway e Google OAuth no ambiente de hospedagem. Nunca publique `.env` ou credenciais.
