# Coffee LeBlanc Web

> **Open-source, Local-First Personal OS** — Calling Card, Deadline e Hideout direto no navegador.

[![License: MIT](https://img.shields.io/badge/License-MIT-7be0b5.svg)](./LICENSE)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-black)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6)](https://www.typescriptlang.org)

## Recursos

- **Início (Café LeBlanc)**: cena pixel-art animada em Canvas, relógio, captura rápida de tarefa/Pomodoro e próximo compromisso.
- **Calling Card**: Painel + IA Central (BYOK Gemini/OpenAI/Anthropic ou Regras Locais), Tarefas com edição, Agenda unificada com recorrência e **exportação `.ics`**, Atas (com conversão para tarefas), Carreira (Kanban + busca ao vivo Remotive/Arbeitnow + Currículos com importação e PDF), Follow-up (alertas no navegador + Webhooks Slack/Discord + WhatsApp/E-mail) e Relatórios CSV.
- **Deadline**: Planejamento Dia/Semana/Mês, Hábitos (grade 7d clicável + streak), Vida Pessoal (upload de fotos + Flashcards SM-2), Universidade (IRA, faltas, pastas e editor rico com imagens/PDF), Finanças (confirmado vs *Em revisão*, **import/export CSV**, recorrências, patrimônio e gráfico 6 meses) e Tempo (**Pomodoro com som** + cronômetro).
- **Hideout**: Criação, Moldes editáveis, Roteiros com histórico, **gravador de microfone**, **editor de capa Canvas PNG**, storyboard com imagens e **renderizador de vídeo `.webm` + `.srt` no navegador**.
- **Multi-usuário Web & Privacidade**: funciona sem login (IndexedDB + backup SHA-256), ou com contas multi-usuário via **Supabase Auth + RLS** (`supabase/schema.sql`) e auto-sync. Chaves BYOK nunca entram em backups.

## Rodar localmente

```bash
npm install
npm run dev
```

Abra `http://localhost:3000`. Na primeira visita, escolha **Começar limpo** ou **Usar exemplos**.

## Deploy público na Web

### Vercel (recomendado)
1. Suba esta pasta para o GitHub.
2. Importe o repositório na [Vercel](https://vercel.com) (detecta `next.config.ts` e `vercel.json` automaticamente).
3. *(Opcional)* Para habilitar contas multi-usuário + nuvem, execute [`supabase/schema.sql`](./supabase/schema.sql) no Supabase e adicione `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` nas variáveis de ambiente da Vercel.

### Docker (self-hosting)
```bash
docker compose up --build -d
```

## Licença
[MIT](./LICENSE)
