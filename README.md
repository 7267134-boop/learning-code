# learning-code — מסלולי הלמידה והקוד (Web / Cloudflare Edition)

מאגר זה מאגד את **כל מערכת הלמידה האינטראקטיבית בעברית (RTL)** בגרסת הדפדפן העצמאית (HTML5 — ללא אודיו/דמויות של אפליקציית קורסמן), כולל מערך ה-CI/CD, בדיקות Playwright E2E, הפאצ'ים, המניפסט, התיעוד המלא ותצורת הפריסה המוכנה ל-**Cloudflare Workers Static Assets**.

## מה כלול במאגר?

| נתיב | כמות קבצים | תיאור |
|---|---:|---|
| `index.html` | 1 | שער כניסה ראשי אחוד לפריסת Cloudflare / שרת מקומי |
| `01_Code_Tracks_v12_10/` | 11 | 10 שפות תכנות (`v12.10 Gold-Master`) + פורטל `index_code_tracks.html` |
| `02_GK_Tracks_v17_0/GK_Tracks_Architecture_v17_0_GoldMaster/` | 56 | 8 מסלולי למידה מאוחדים (`v17.0`, 49 שלבים, 392 פרקים) + `index_v7.html`, `practice-hub.html`, `error-ledger.html`, `v17_question_bank.js` (`3,018` שאלות) |
| `02b_GK_Standalone_32_Courses/` | 64 | 32 קורסים עצמאיים מקוריים (`v16.2`) + `v17_standalone/` (32 עותקים מסונכרנים ומעודכנים ל-`v17.0`) |
| `03_Interview_Studios/` | 2 | `LeetCode Master Studio v21.0` + `SWE Interviews Master Studio v9.0` |
| `_qa_scripts/` | — | סקריפטי הורדה, אימות סטטי, Playwright E2E, פאצ'ים, ו-[FINAL_AUDIT_REPORT.md](_qa_scripts/reports/FINAL_AUDIT_REPORT.md) |
| `docs/` | 3 | [ARCHITECTURE.md](docs/ARCHITECTURE.md), [CLOUDFLARE_DEPLOYMENT.md](docs/CLOUDFLARE_DEPLOYMENT.md), [PROCESS_AND_QA_LOG.md](docs/PROCESS_AND_QA_LOG.md) |
| `wrangler.jsonc`, `.assetsignore`, `_headers` | 3 | תצורת פריסה מלאה ל-Cloudflare Workers Static Assets |

> **מה לא מועלה ל-Git / Cloudflare?**  
> `_backups/`, `.venv/`, `*.zip` (`34.3 MB` מעבר למגבלת 25 MiB של Cloudflare), `*.part*`, `_qa_scripts/screenshots/` ו-`*.png`.

## המלצת Cloudflare בקצרה: **Workers Static Assets** (עדיף על Pages)
כל מנועי הרצת הקוד רצים **100% בדפדפן** (Python ב-Pyodide WASM, SQL ב-sql.js WASM, JS/TS ב-`new Function`, ושאר השפות בסימולטורים מקומיים בדפדפן) — **אין צורך בשרת בקנד**.
- **Cloudflare Workers Static Assets** (`wrangler.jsonc` כבר מוכן!) משרת את כל 134 הקבצים הסטטיים בחינם וללא הגבלת בקשות מה-Edge CDN, תומך עד `25 MiB` לקובץ (הקובץ הכי גדול שלנו הוא `6.82 MB`!), ומאפשר בעתיד להוסיף Worker API (למשל סנכרון D1/KV או קומפילציה מרוחקת) באותו פרויקט בלי מיגרציה.
- פירוט מלא: [docs/CLOUDFLARE_DEPLOYMENT.md](docs/CLOUDFLARE_DEPLOYMENT.md)

## הרצה מקומית
```powershell
python -m http.server 8081 --bind 127.0.0.1
# פתיחה: http://localhost:8081/
```

## פריסה ל-Cloudflare (פקודה אחת)
```bash
npx wrangler deploy
```

## הרצת בדיקות האיכות המקומיות
```powershell
.\run_ci_local.ps1
```
או בדיקה סטטית מהירה בלבד:
```powershell
python _qa_scripts\verify_integrity.py --ci-light
```
