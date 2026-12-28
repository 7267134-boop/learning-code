# מדריך פריסה ל-Cloudflare — `Workers Static Assets` מול `Pages`

מסמך זה עונה בצורה ישירה ומבוססת-נתונים על השאלה: **האם למערכת הזו עדיף Cloudflare Worker או Cloudflare Pages?** ומספק צעדי פריסה מדויקים.

---

## 1. התשובה החד-משמעית: **Cloudflare Workers עם Static Assets**

מכיוון שכל 134 קובצי המערכת (`index.html`, 10 שפות התכנות, 2 אולפני הראיונות, 8 מסלולי GK `v17.0`, 32+32 הקורסים העצמאיים) רצים **100% בדפדפן** (כולל Python ב-Pyodide WASM ו-SQL ב-sql.js WASM), אין שרת בקנד להרצת קוד.

| פרמטר | **Cloudflare Workers (Static Assets) — מומלץ ✅** | Cloudflare Pages (מסלול קודם) |
|---|---|---|
| **כיוון רשמי של Cloudflare** | המסלול הראשי המומלץ לכל פרויקט חדש | נתמך, אך מומלץ להעדיף Workers Static Assets |
| **מחיר לבקשות סטטיות (HTML/JS/JSON)** | **חינם וללא הגבלה** (מוגש ישר מה-Edge CDN, בלי לספור מכסת Worker!) | חינם וללא הגבלה |
| **מגבלת גודל קובץ יחיד** | **25 MiB** | **25 MiB** |
| **מגבלת כמות קבצים בפריסה** | 20,000 (חינמי) / 100,000 (בתשלום) | 20,000 (חינמי) / 100,000 (Pro/Business) |
| **תצורה בקוד (IaC)** | **`wrangler.jsonc` מובנה** (כבר מוכן בשורש המאגר!) | Dashboard / `wrangler.toml` |
| **שדרוג עתידי לבקנד אמיתי** | **באותו פרויקט!** הוספת `main: "src/index.ts"` עם D1/KV/R2/Auth או חיבור למנוע הרצה חיצוני | דורש Pages Functions (וגם כך פחות גמיש) |
| **סינון קבצים שלא צריך להעלות** | `.assetsignore` (כבר מוכן בשורש המאגר!) | דורש תיקיית `dist/` או העתקה ידנית |

### מתי כן צריך Worker דינמי (קוד צד-שרת)?
רק אם תרצה בעתיד להוסיף אחד מאלה:
- **סנכרון התקדמות בענן** בין מחשב לטלפון (במקום `localStorage` מקומי) → Worker + **Cloudflare D1 / KV**.
- **התחברות / הגבלת גישה** → **Cloudflare Access** (ללא קוד!) או Worker Auth.
- **קומפילציה אמיתית בצד-שרת** ל-C / C++ / Java / C# / Go / Rust (מעבר לסימולטורים המובנים בדפדפן) → Worker שמפנה בקשות לשירות sandbox חיצוני (למשל Cloudflare Containers / Judge0 / Fly.io — כי Worker עצמו אינו מריץ `gcc`/`rustc`/`go`).

---

## 2. אימות מגבלות גודל (נבדק על הקבצים האמיתיים!)

| מדד | מגבלת Cloudflare | המצב בפועל אצלנו | סטטוס |
|---|---:|---:|---|
| קובץ יחיד הגדול ביותר | `25.00 MiB` (`26,214,400 B`) | **`6.82 MiB`** (`leetcode_master_studio_v21_gold_hebrew.html`) | **✅ עובר בגדול** |
| סך כל הקבצים המועלים ל-Cloudflare | `20,000` (חינמי) | **`134` קבצים** (`index.html` + 133 קבצי אתר) | **✅ עובר בגדול** |
| נפח כולל להעלאה ל-Cloudflare | — | **`~271 MB`** | **✅ תקין** |
| קובץ ה-ZIP (`GK_Tracks_...zip`) | `25.00 MiB` | `32.71 MiB` (`34,299,535 B`) | **⛔ מוחרג ב-`.assetsignore` וב-`.gitignore`** |

---

## 3. קובצי התצורה שכבר מוכנים בשורש המאגר
- **`wrangler.jsonc`** — מגדיר את Worker `learning-code` עם `assets.directory = "."`.
- **`.assetsignore`** — מונע העלאה של `.git`, `.github`, `.githooks`, `.venv`, `_backups`, `_qa_scripts`, `docs`, `*.zip`, `*.part*`, `*.py`, `*.md`, `manifest_assets.json` ועוד.
- **`_headers`** — מוסיף כותרות אבטחה (`nosniff`, `SAMEORIGIN`, `strict-origin-when-cross-origin`) ומדיניות `Cache-Control` מיטבית ל-HTML/JS/JSON.
- **`index.html`** — עמוד כניסה ראשי בעברית (RTL + Dark Mode) שמקשר לכל 4 המערכות.

---

## 4. איך פורסים בפועל? (2 אפשרויות קלות)

### אפשרות א' — חיבור אוטומטי מ-GitHub דרך לוח הבקרה של Cloudflare (מומלץ!)
1. היכנס ל-[Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create**.
2. בחר **Import a repository** / **Connect to Git** → בחר את המאגר **`7267134-boop/learning-code`** (ענף **`main`**).
3. השאר את תיקיית השורש `/` — Cloudflare יזהה אוטומטית את **`wrangler.jsonc`**.
4. פקודת Build: **ריק** (ללא שלב בנייה — אלה קובצי HTML סטטיים מוכנים!).
5. פקודת Deploy: **`npx wrangler deploy`** (ברירת מחדל ב-Workers Builds).
6. לחץ **Save and Deploy** — ותקבל כתובת HTTPS מהירה (`https://learning-code.<subdomain>.workers.dev/`)!

### אפשרות ב' — פריסה ישירה מהטרמינל המקומי (Wrangler CLI)
```powershell
cd C:\Learning_Tracks_Web_2026
npx wrangler login
npx wrangler deploy
```

> **טיפ חשוב למאגר:** שים לב שמאגר `learning-code` מוגדר כ-`public`. אם תרצה בהמשך להגן על הגישה לאתר החי (למשל לעצמך בלבד), אפשר להפעיל עליו **Cloudflare Zero Trust Access** בלחיצת כפתור, או להפוך את המאגר ל-`private`.

---

## 5. תאימות Pyodide, sql.js, Tailwind ופונטים (CDN) ב-Cloudflare
- **Python (`python_zero_to_100_mastery_v12_10.html`)** טוען בזמן הרצת קוד את `https://cdn.jsdelivr.net/pyodide/v0.27.5/full/pyodide.js`.
- **SQL (`sql_zero_to_100_mastery_v12_10.html`)** טוען בזמן הרצת שאילתות את `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/sql-wasm.js`.
- **עיצוב, טיפוגרפיה ואייקונים (`Code Tracks` + `GK v17.0` + `index_v7.html`):** טוענים `https://fonts.googleapis.com` (`Heebo`, `Rubik`, `Assistant`, `Atkinson Hyperlegible`, `JetBrains Mono`, `Fira Code`), `https://cdn.tailwindcss.com`, ו-`https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css` (עם fallback מקומי אוטומטי במצב Offline).
- **הרצת קוד ערוך ל-6 השפות המקומפלות (`C`, `C++`, `Java`, `C#`, `Go`, `Rust`):** משתמשת ב-`https://api.codapi.org/v1/exec` (CORS מלא, במקום `emkc.org` Piston שנחסם ב-02/2026 עם `401`).
- **חשוב:** אם תוסיף בעתיד כותרת `Content-Security-Policy`, חובה להתיר ב-`script-src` / `style-src` / `font-src` / `connect-src` / `wasm-unsafe-eval` את `cdn.jsdelivr.net`, `cdnjs.cloudflare.com`, `cdn.tailwindcss.com`, `api.codapi.org`, `fonts.googleapis.com` ו-`fonts.gstatic.com`.

---

## 6. בדיקת העלאה ותקינות אחרי הפריסה
לאחר קבלת כתובת ה-HTTPS מ-Cloudflare, בדוק:
1. `/` — נפתח `index.html` בעברית RTL ללא שגיאות Console.
2. `/01_Code_Tracks_v12_10/index_code_tracks.html` — 10 כרטיסיות שפות + 2 אולפנים.
3. `/03_Interview_Studios/leetcode_master_studio_v21_gold_hebrew.html` — פריסת `DecompressionStream` חלקה.
4. `/02_GK_Tracks_v17_0/GK_Tracks_Architecture_v17_0_GoldMaster/index_v7.html` — חיפוש רחב (`245px`) ומסלולים פעילים.
5. `/02_GK_Tracks_v17_0/GK_Tracks_Architecture_v17_0_GoldMaster/practice-hub.html` — `3,018` שאלות נטענות.
