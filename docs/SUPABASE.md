# Produkční prostředí: Supabase a Netlify

1. Supabase projekt v regionu us-east-2 (Ohio), stejně jako funkce Netlify. Jiný region znamená výrazně pomalejší stránky. Lokální `db/local` se na Supabase nespouští.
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
| `CRON_SECRET` | ne | odesílání e-mailových oznámení (3× denně) |
| `DB_LIMIT_MB`, `FILES_LIMIT_MB` | ne | meze místa, výchozí 500 a 1024 |
| `RESEND_API_KEY`, `EMAIL_FROM` | ne | e-mailová oznámení |

Servisní klíč Supabase aplikace nepotřebuje a nesmí být v prostředí.

## Bezplatný provoz

Aplikace je nastavená tak, aby se vešla do bezplatných tarifů. Při vyčerpání se nic neúčtuje, služba se omezí.

| Služba | Bezplatný limit | Jak s ním aplikace zachází |
|---|---|---|
| Netlify | 300 kreditů měsíčně: nasazení 15, 1 GB přenosu 20, 10 000 požadavků 2, 1 GB-hodina výpočtu 10. Po vyčerpání se web do dalšího měsíce pozastaví. | Nasazovat změny najednou; worker bez práce zpomalí na dotaz jednou za 2 minuty; plánovač e-mailů běží 3× denně |
| Supabase | databáze 500 MB, soubory 1 GB, přenos 5 GB, soubor do 50 MB. Po týdnu bez použití se projekt uspí, obnoví se ručně v administraci. | Využití ukazuje Správa platformy; při nedostatku místa nejde spustit nový výpočet |
| Resend | 3 000 e-mailů měsíčně, 100 denně, vlastní doména | volitelné |
| FDS, Node.js, OpenStreetMap | zdarma | |

Ověřeno 24. 12. 2026 na stránkách poskytovatelů. Limity se mohou změnit.
