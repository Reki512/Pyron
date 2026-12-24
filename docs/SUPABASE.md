# Produkční prostředí: Supabase a Netlify

1. Supabase projekt v regionu eu-central-1. Lokální `db/local` se na Supabase nespouští.
2. Migrace ze složky `supabase/migrations` v pořadí podle názvu, potom `supabase/platform/storage_and_cron.sql`.
3. Privátní bucket `documents`, limit 50 MB.
4. Role aplikace: `pyron_app` (LOGIN, NOINHERIT, bez práv na tabulky, člen `authenticated`). Připojení přes transakční pooler, port 6543.
5. Authentication → URL Configuration: Site URL je adresa aplikace, Redirect URLs `https://…/**`.
6. Authentication → Emails → SMTP: vlastní server. Vestavěný posílá jen členům projektu.
7. Správce platformy: řádek v `platform_admins`. Klíč plánovače: `platform_secrets('cron')` = SHA-256 hodnoty `CRON_SECRET`.
8. Database → Advisors: zkontrolovat bezpečnostní doporučení.

## Proměnné prostředí (Netlify)

| Proměnná | Povinná | Účel |
|---|---|---|
| `DATABASE_URL` | ano | připojení role `pyron_app` |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | ano | přihlášení a úložiště |
| `SESSION_SECRET`, `FILE_SIGNING_SECRET` | ano | podpisy |
| `CRON_SECRET` | ne | hodinové odesílání e-mailových oznámení |
| `RESEND_API_KEY`, `EMAIL_FROM` | ne | e-mailová oznámení |

Servisní klíč Supabase aplikace nepotřebuje a nesmí být v prostředí.
