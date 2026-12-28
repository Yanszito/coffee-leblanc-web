# Política de Segurança — Coffee LeBlanc Web

## Garantias de Privacidade

- **Local-First**: seus dados ficam no IndexedDB do seu próprio navegador por padrão.
- **Isolamento de chaves BYOK**: chaves de API informadas em *Ajustes → Conexões* são armazenadas separadamente do estado do workspace e **nunca** são incluídas nos backups JSON exportados.
- **Integridade de Backups**: todos os backups exportados incluem hash `SHA-256` verificado antes da restauração.
- **Row-Level Security (RLS)**: quando o adaptador opcional Supabase é usado, cada usuário acessa exclusivamente seu próprio registro (`auth.uid() = user_id`).

## Reportando Vulnerabilidades

Caso encontre uma vulnerabilidade de segurança (XSS no editor de páginas, bypass de validação, vazamento de credenciais ou falha de RLS), evite abrir uma issue pública com detalhes exploráveis — entre em contato de forma privada com os mantenedores do repositório ou use *GitHub Security Advisories*.
