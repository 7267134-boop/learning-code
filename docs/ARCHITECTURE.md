# ארכיטקטורת מערכת — `learning-code` (v12.10 / v17.0 / Cloudflare Static Assets)

מסמך זה מתאר את הארכיטקטורה המלאה של מערכת הלמידה העצמאית, את מודל הרצת הקוד בדפדפן (Client-Side Only), את מבנה השמירה הדו-שכבתי, ואת השכבה המוכנה לפריסה ב-Cloudflare.

---

## 1. תרשים-על ארכיטקטוני

```mermaid
flowchart TB
    User["דפדפן המשתמש (RTL / Mobile / Desktop)"] --> Edge["Cloudflare Edge CDN<br/>(Workers Static Assets)"]
    Edge --> Root["index.html (שער ראשי)"]
    Root --> Code["01_Code_Tracks_v12_10/<br/>10 שפות + index_code_tracks.html"]
    Root --> Studios["03_Interview_Studios/<br/>LeetCode v21.0 + SWE v9.0"]
    Root --> GK["02_GK_Tracks_v17_0/<br/>8 מסלולים, 49 שלבים + 3 מסכי בית"]
    Root --> Standalone["02b_GK_Standalone_32_Courses/<br/>32 v16.2 + 32 v17_standalone"]

    Code --> PyWasm["Pyodide WASM (CDN אופציונלי)<br/>cdn.jsdelivr.net/pyodide/v0.27.5"]
    Code --> SqlWasm["sql.js SQLite WASM (CDN אופציונלי)<br/>cdnjs.cloudflare.com/.../1.10.3"]
    Code --> JsSandbox["JS / TS Engine מקומי בדפדפן<br/>(stripTypeScriptLite + new Function)"]
    Studios --> Gzip["DecompressionStream<br/>(פריסת מטען דחוס ב-HTTP)"]
    GK --> Bank["v17_question_bank.js (3,018 שאלות)<br/>v17_search_index.js (795 רשומות)"]
```

---

## 2. עקרון ליבה: 100% Client-Side (אפס בקנד חובה)

למרות שקבצי ה-HTML כבדים יחסית (`1.5 MB` עד `6.82 MB` לקובץ), **אין כאן שרת בקנד**. כל קובץ הוא אפליקציית HTML5 עצמאית (Self-Contained) הכוללת נתונים (`appDataJson` / `STUDIO_DATA`), CSS, JS, איורים מוטמעים (`data:image/webp;base64,...`) ודיאגרמות SVG.

### פירוט מנועי הרצת הקוד בכל 10 השפות (`01_Code_Tracks_v12_10/`)

| שפה | קובץ | גודל | מנוע הרצה בפועל | תלות CDN |
|---|---|---:|---|---|
| **Python** | `python_zero_to_100_mastery_v12_10.html` | 4.86 MB | **Pyodide WebAssembly** (`v0.27.5`) רץ מקומית בדפדפן | `cdn.jsdelivr.net/pyodide/...` (נטען רק בהרצה חיה) |
| **SQL** | `sql_zero_to_100_mastery_v12_10.html` | 3.36 MB | **sql.js / SQLite WASM** (`v1.10.3`) + בדיקות `must_contain` | `cdnjs.cloudflare.com/.../sql.js/1.10.3/` |
| **JavaScript** | `javascript_zero_to_100_mastery_v12_10.html` | 3.18 MB | הרצה מקומית ב-Sandbox (`new Function`) | אופציונלי בלבד (פונטים/Tailwind) |
| **TypeScript** | `typescript_zero_to_100_mastery_v12_10.html` | 3.58 MB | `stripTypeScriptLite()` → הרצה מקומית ב-Sandbox (`new Function`) | אופציונלי בלבד |
| **C, C++, Java, C#, Go, Rust** | `*_zero_to_100_mastery_v12_10.html` | 3.26–3.43 MB | סימולטור/בודק פתרונות מובנה ב-JS (`must_contain` + פלטים מאומתים) | אופציונלי בלבד |

> **מסקנה ארכיטקטונית:** אין צורך בקונטיינרים, שרת Node/Python או Cloudflare Worker לחישוב לצורך הפעלת הקורסים. **Cloudflare Workers Static Assets** נותן את הביצועים הגבוהים ביותר בעלות אפסית, תוך השארת דלת פתוחה להוספת Worker API בעתיד.

*(הערה: ב-9 השפות שאינן Python, מחרוזת `pyodide` / `sql.js` מופיעה בתשתית הגנרית המשותפת `v12_10`, וכל שפה מפעילה את הענף המתאים לה בלבד. `SWE Interviews v9.0` הוא **0 CDN** לחלוטין; `LeetCode v21.0` טוען רק Google Fonts כרשות.)*

---

## 3. דרישת HTTP לעומת `file://`
שני אולפני הראיונות (`LeetCode v21.0` ו-`SWE v9.0`) כוללים מטען דחוס (Gzip) הנפרס בצד הלקוח דרך `DecompressionStream`. לכן:
- **בפיתוח מקומי:** יש להגיש דרך שרת HTTP מקומי (`python -m http.server 8081 --bind 127.0.0.1`).
- **ב-Cloudflare:** ההגשה נעשית אוטומטית ב-HTTPS תקני עם `Content-Type` ו-`Cache-Control` נכונים.

---

## 4. ארכיטקטורה דו-שכבתית של מסלולי GK (`v17.0` + `32 Standalone`)

```mermaid
flowchart LR
    Tracks["02_GK_Tracks_v17_0/<br/>8 מסלולים, 49 שלבים (v17.0)<br/>(9 קורסים משותפים ב-26 שיבוצים)"]
    Rule["כלל בחירה דטרמיניסטי<br/>build_v17_standalone.py<br/>(עדיפות ל-Stage 1, Ch 1-8)"]
    Std17["02b_GK_Standalone_32_Courses/v17_standalone/<br/>32 קורסים ייחודיים מעודכנים"]
    Std16["02b_GK_Standalone_32_Courses/<br/>32 קורסי v16.2 מקוריים"]

    Tracks --> Rule --> Std17
```

- **מסלולים מאוחדים (`v17.0`):** 8 תיקיות מסלול, 49 שלבים, 392 פרקים רציפים. לכל שלב יש מפת מסלול בסרגל הצד, כפתורי `prev_stage` / `next_stage` (`41/41`), וכרטיסי `Lens`/`Bridge` המתאימים קורסים משותפים להקשר המסלול.
- **קורסים עצמאיים (`v17_standalone`):** הופקו ע"י `build_v17_standalone.py` ששכתב **563 קישורים יחסיים** (`../../../...`) ב-single-pass regex כדי שכל קורס עצמאי ייפתח ישירות ללא שום HTTP 404.
- **גיבוי `v16.2` מקורי:** כל 32 קובצי `00_General_Catalog` נשמרו ללא שינוי ב-`02b_GK_Standalone_32_Courses/`.

---

## 5. תקני איכות, BiDi/RTL, SVG ואבטחה
1. **`safeRichHtml` (XSS + BiDi):** כל 10 שפות הקוד כוללות רשימת היתר אחידה הכוללת `span` ו-`bdi` (`/<(code|strong|em|b|i|br|span|bdi)\b|&rlm;/i` וב-Go בתוך טוקנייזר `window.safeRichHtml`).
2. **תקינות XML ב-SVGs:** `148/148` דיאגרמות בקוד (`svgDiagrams` ב-9 שפות, `chapters[].v12_svg` ב-Go) ו-`3,488` SVGs ב-GK עוברים `xml.etree.ElementTree` + Chromium `DOMParser` עם `0` שגיאות ו-`0` תגיות `<code>` בתוך `<svg>`.
3. **JSON Serialization Safety:** כל עריכה של `<script id="appDataJson">` מצפינה `</script>` ל-`<\/script>` כדי למנוע שבירת תגית script.
4. **Dark Mode & Accessibility:**
   - בקוד: פלטת צבעים ייחודית לכל שפה, `0` זליגות כחול-Python (`#2563eb`) ב-9 השפות האחרות.
   - ב-GK `v17.0`: מצב כהה מנוהל ע"י `html[data-v16-theme="dark"]`, כולל ניגודיות WCAG AAA (`#f8fafc` על `#1e293b`) בקישורי `.sb-track-crumb-links a`.
   - `LeetCode v21.0` ו-`SWE v9.0` מוחרגים מחוק `#2563eb` ומחוק הסתרת גרסה בכותרת.
5. **Single Source of Truth (`manifest_assets.json`):** מתעד גדלים, SHA-256 עדכני, `drive_id`, ואת `clean_backup_sha256` של הגיבוי הבלתי-משתנה לכל נכס.
6. **כותרות אבטחה (`_headers`):** `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, ו-`Permissions-Policy` מצומצם.

---

## 6. בדיקות ואימות אוטומטי (4 שערי CI/CD)
1. **שער סטטי (`_qa_scripts/verify_integrity.py`):** גדלים/SHA-256 מול מניפסט, שלמות `_backups/`, פרסור XML של כל ה-SVGs, `ast.parse` לכל `108` פתרונות Python, אפס דליפות `v16`/כחול-Python/תגיות גולמיות בשדות קוד. תומך גם במצב `--ci-light` עבור GitHub Actions.
2. **שער E2E (`_qa_scripts/run_full_qa_suite.py`):** שרת HTTP מקומי + Playwright Chromium + Pillow Contact Sheets בדסקטופ (`1440×900` בהיר וכהה) ובמובייל (`390×844`).
3. **Git Pre-Commit Hook (`.githooks/pre-commit`):** מריץ אוטומטית `py_compile` + `verify_integrity.py` לפני כל commit מקומי.
4. **GitHub Actions (`.github/workflows/tracks-qa.yml`):** בודק תחביר Python, `ruff`, `verify_integrity.py --ci-light`, ו-smoke test של `index_code_tracks.html` בכל push/PR ל-`main`.
