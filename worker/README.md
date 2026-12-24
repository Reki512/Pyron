# PYRON worker – připojení výpočtů FDS

Webová aplikace výpočty CFD sama nespouští. Spouští je tento worker na vašem počítači nebo serveru,
kde je nainstalovaný [Fire Dynamics Simulator od NIST](https://pages.nist.gov/fds-smv/downloads.html).
Worker se sám ptá PYRONu na úlohy (jen odchozí HTTPS, žádné otevřené porty), spustí FDS, hlásí průběh a nahraje výsledky.

## Co potřebujete
- Node.js 20 nebo novější
- FDS 6 (ověřeno s verzí 6.10.1 na Linuxu)
- token workeru: v PYRONu **Systém → Integrace → Přidat worker** (zobrazí se jen jednou)

## Spuštění

Windows (z příkazového řádku FDS, zástupce *CMDfds* z instalace FDS):

```bat
node pyron-worker.mjs --url https://pyron-app.netlify.app --token VAS_TOKEN --fds "C:\Program Files\firemodels\FDS6\bin\fds.exe"
```

Linux:

```bash
source ~/FDS/FDS6/bin/FDS6VARS.sh
PYRON_WORKER_TOKEN=VAS_TOKEN node pyron-worker.mjs --url https://pyron-app.netlify.app --fds "$(command -v fds)"
```

Worker stačí zapnout, když chcete počítat. Okno nechte otevřené. V PYRONu se u workeru zobrazí *Online*. Worker ukončíte klávesami Ctrl+C.

| Přepínač | Proměnná | Význam |
|---|---|---|
| `--url` | `PYRON_URL` | adresa aplikace |
| `--token` | `PYRON_WORKER_TOKEN` | token workeru (na sdíleném počítači raději jako proměnnou) |
| `--fds` | `FDS_BIN` | cesta k programu fds (výchozí `fds`) |
| `--mpi` | `MPIEXEC` | cesta k mpiexec, potřeba pro úlohy s více sítěmi |
| `--cores` | `PYRON_CORES` | kolik jader smí použít |
| `--dir` | `PYRON_WORKDIR` | pracovní složka |
| | `PYRON_POLL_S` | jak často se ptá na úlohy (výchozí 15 s; bez práce se interval prodlouží až na 2 minuty, aby šetřil bezplatný limit hostingu) |
| | `PYRON_KEEP=1` | nemazat pracovní soubory |
| `--once` | | zpracuje jednu úlohu a skončí |

## Co se nahrává
Výkon požáru a měřidla (CSV), řezy teploty, viditelnosti a dalších veličin (zmenšené, max. 4 MB na soubor) a textový výstup FDS.
Úplné soubory pro Smokeview zůstávají na počítači, jen pokud nastavíte `PYRON_KEEP=1`.

## Ověřeno / neověřeno
Ověřeno na Linuxu s FDS 6.10.1 (jedna i dvě sítě s MPI). Spuštění na Windows ověřené není.
