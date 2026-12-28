# Contribuindo com o Coffee LeBlanc Web

Obrigado pelo interesse em contribuir com o **Coffee LeBlanc Web**!

## Princípios do Projeto

Antes de abrir um PR, mantenha em mente os 4 pilares do projeto:

1. **Local-First por padrão**: toda funcionalidade central deve funcionar no navegador sem exigir login ou chaves de API.
2. **Honestidade de dados**: nunca apresente resultados estimados ou dados em revisão como valores confirmados; sempre rotule respostas de regras locais vs IA generativa.
3. **Zero vazamento de segredos**: chaves BYOK nunca entram no estado exportável de backup e nunca são reexibidas em texto puro após salvas.
4. **Design chapado e legível**: respeite os tokens CSS (`--t-bg`, `--t-s1`, `--t-s2`, `--t-line`, `--t-acc`) em `src/app/globals.css`.

## Fluxo de Desenvolvimento

```bash
npm install
npm run dev
npm run typecheck
npm run build
```

## Abrindo Pull Requests

- Crie uma branch descritiva (`feat/meu-recurso`, `fix/corrige-calculo-ira`).
- Certifique-se de que `npm run typecheck` e `npm run build` passam sem erros.
- Nunca inclua arquivos `.env`, tokens ou dados pessoais no commit.
