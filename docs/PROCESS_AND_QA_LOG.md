# יומן תהליך, החלטות ובקרת איכות (Process & QA Log)

מסמך זה מתעד את כל התהליך מראשיתו ועד הכנת המאגר לפריסה ב-Cloudflare.

---

## שלב 1 — הקמת סביבה נקייה ומבודדת
- הוקמה תיקייה חדשה לחלוטין: `C:\Learning_Tracks_Web_2026\` (אפס נגיעה בתיקיות קורסים קודמות).
- הוקמה סביבה וירטואלית מבודדת `.venv` (`Python 3.14.2`): הותקנו `playwright 1.66.1`, `pillow 13.0.0`, `gdown 7.0.1`, `ruff 0.17.8` והורד Chromium.
- אותחל מאגר Git מקומי על `main` עם `core.hooksPath .githooks`.

## שלב 2 — הורדה מאומתת, איחוד ZIP מאובטח וגיבויים נקיים
- הורדו **52 קבצים** מ-Google Drive באמצעות `gdrive readonly download` מאומת (לאחר שהתגלה שה-OAuth זמין לקריאות ישירות ולא לתהליכי-בן של Python):
  - **10 מסלולי קוד `v12.10`** מתיקיית `01-Production-Final-Release` (`1K8AamH-0c37ZBdxscSicuCf0U-P9GXEa`).
  - **2 אולפני ראיונות**: `LeetCode v21.0` (`7,156,289 B`, SHA-256 `39a13610...`) ו-`SWE v9.0` (`3,937,616 B`, SHA-256 `a200e904...`).
  - **7 חלקי פיצול של `GK v17.0`** + `SHA256SUMS.txt`.
  - **32 קורסים עצמאיים `v16.2`** מ-`00_General_Catalog`.
- **איחוד בטוח (ללא `join_files.ps1`):** ה-7 חלקים חוברו ב-Python במצב `"wb"` ונבדקו:
  - גודל ZIP: **`34,299,535 B`**
  - SHA-256: **`2fec5ce1b35f8830e5c1cbcb5cd0f12321c28f623c9c80c457f6ae6ba03cd16b`**
  - חילוץ מאובטח (בדיקת ZipSlip) של **56 קבצים בדיוק** ל-`02_GK_Tracks_v17_0/GK_Tracks_Architecture_v17_0_GoldMaster/`.
- **גיבוי בלתי-משתנה:** כל קובצי המקור הועתקו ל-`_backups/v12_10_clean/` (10), `_backups/interview_studios_clean/` (2), ו-`_backups/v17_0_clean/` (56).

## שלב 3 — הפקת השכבה העצמאית הכפולה, פורטל ומניפסט
- נכתב `_qa_scripts/build_v17_standalone.py` (Single-Pass Regex למניעת שכתוב כפול) שהפיק **32/32** קבצי `v17_standalone/` לפי הכלל הדטרמיניסטי שבמסמך הייחוס 2 חלק ה' סעיף 3 — עם **563 קישורים יחסיים משוכתבים ו-0 קישורים לא פתורים**.
- נבנה פורטל `01_Code_Tracks_v12_10/index_code_tracks.html` בעברית RTL עם Dark Mode ופלטות צבעים ייחודיות לכל 10 השפות.
- נוצר `manifest_assets.json` כ-Single Source of Truth.

## שלב 4 — סבב בקרת איכות בסיסי + גילוי 8 תיקונים אמיתיים
בבדיקה הסטטית, בדיקת Playwright E2E וסקירה ויזואלית של כל 7 גיליונות ה-Contact Sheets + חיתוכי SVG ברזולוציה גבוהה התגלו ותוקנו **8 סוגיות אמיתיות** באמצעות `_qa_scripts/patches/apply_polish_patches.py`:
1. `safeRichHtml` חסר `bdi` ב-8 שפות קוד (15 הגדרות).
2. Python `svg_slice_ruler`: היפוך BiDi של `(0..5)` / `(-6..-1)` ושורת הדוגמה התחתונה.
3. Python `svg_operator_precedence`: היפוך BiDi בשורות האופרטורים ועיגון נקודתיים בעברית.
4. JavaScript `svg_ch3_strings_ieee754`: היפוך `(0-based, Immutable)` ו-`<text>` ריק מיותר.
5. TypeScript `ex_11_1` (`doubleAsync`): שגיאת Promise לא-מטופל בעת הרצת starter — נוספו `.catch(() => {})`.
6. C++ (`214` שדות) ו-Rust (`3` שדות): ניקוי `<code dir="ltr">...</code>` ו-`&rlm;` משדות קוד/טקסט רגיל (`esc()`) + הגנת רגרסיה קבועה ב-`verify_integrity.py`.
7. GK `index_v7.html`: רוחב `#course-search-input` בדסקטופ ירד ל-`188px` במצב Offline — ננעל ל-`min-width: 245px`.
8. GK 49 שלבים (+ סנכרון מלא ל-32 `v17_standalone`):
   - הוספת מאזין סגירה בלחיצת רקע ל-`#v16TestOutOverlay` (לצד `Escape` ו-`×`).
   - חיזוק ניגודיות Dark Mode ל-WCAG AAA (`#f8fafc` על `#1e293b`) בקישורי `.sb-track-crumb-links a` (21 שלבים היו בטווח `4.07–4.45`).

## שלב 5 — אימות סופי (100% PASS)
- `py_compile` + `ruff`: **PASS**
- `verify_integrity.py` (מלא + `--ci-light`): **PASS (0 errors)** — `148/148` SVGs בקוד, `108/108` `ast.parse` ב-Python, `3,488` SVGs ב-GK, `49/49` מפות מסלול, `41/41` `prev_stage`/`next_stage`.
- `run_full_qa_suite.py`: **total_failures = 0** — `10/10` שפות קוד (`346/346` תתי-פרקים, `408/408` תרגילים, `0` false-pass, `ch6HashMutated: True`), `2/2` אולפני ראיונות, `3/3` מסכי בית + `49/49` שלבי GK, `32/32` `v17_standalone`, `32/32` `v16.2`.
- commit מקומי `88baa48` עבר את `.githooks/pre-commit`.

## שלב 6 — הכנה ל-Cloudflare ודחיפה למאגר הציבורי `learning-code`
- נוצר המאגר הציבורי [github.com/7267134-boop/learning-code](https://github.com/7267134-boop/learning-code) ושויך כ-`origin`.
- בוצעה סריקת סודות (`0` ממצאים) ובדיקת מגבלות גודל (`133` קבצי אתר, `271.00 MB`, קובץ מקסימלי `6.82 MB` < מגבלת `25 MiB` של Cloudflare ומגבלת `100 MB` של GitHub).
- נוספו `index.html`, `wrangler.jsonc`, `.assetsignore`, `_headers`, `README.md` ותיקיית `docs/` מלאה.
- עודכן `.gitignore` כך שכל קובצי האתר (ללא `_backups/`, `.venv/`, `*.zip`, `*.part*` ו-PNG screenshots) יישמרו ב-Git ויידחפו ל-`origin/main` מוכנים לחיבור ישיר ל-Cloudflare Workers Static Assets.

## שלב 7 — שדרוג טיפוגרפיה, Tailwind ו-FontAwesome במסלולי GK v17.0
- לאחר ביקורת ויזואלית נמצא כי בגרסאות ה-Offline של `GK v17.0` הוסרו פונטי Google (`Heebo`, `Rubik`, `Assistant`, `Atkinson Hyperlegible`, `JetBrains Mono`) וכן הוסרו `cdn.tailwindcss.com` ו-FontAwesome מ-`index_v7.html` (ובנוסף `#v162OfflineCss` דרס את הרקע המנוקד והעדפת הפונט `Heebo`).
- הורחב `_qa_scripts/patches/apply_polish_patches.py` (פונקציה אידמפוטנטית `patch_gk_typography_and_index_design`) שביצעה:
  1. הזרקת Google Fonts (`Heebo`, `Rubik`, `Assistant`, `Atkinson Hyperlegible`, `JetBrains Mono` עם `preconnect` ו-`display=swap`) לכל **3** מסכי הבית (`index_v7.html`, `practice-hub.html`, `error-ledger.html`), לכל **49** שלבי `GK v17.0`, וסנכרון מלא לכל **32** קובצי `02b_GK_Standalone_32_Courses/v17_standalone/` (עם fallback מקומי אוטומטי ב-Offline).
  2. שחזור `cdn.tailwindcss.com` (לפני `tailwind.config` הקיים), `FontAwesome 6.5.2 Free CSS` (אחרי `#v162OfflineCss` כך שהאייקונים הווקטוריים גוברים אונליין וה-fallback האופלייני מכסה 100% גם ללא רשת), שחזור רקע הגרדיאנט המנוקד ועדיפות `Heebo`, והתאמת Dark Mode מלאה לכרטיסיות (`#161b22`), ה-Header, שדה החיפוש וגלולות הסינון ב-`index_v7.html`.
- אומת ב-100% עם `verify_integrity.py` (מלא + `--ci-light`), `run_full_qa_suite.py` (`--suite gk` + `--suite standalone`: `0` שגיאות, `0px` overflow) ובדיקה ויזואלית של צילומי המסך בדסקטופ בהיר, דסקטופ כהה ומובייל.

## שלב 8 — תיקון מלא של כל 10 עורכי הקוד (יישור סמן 1:1, הקשחת Pyodide ומעבר ל-Codapi)
- **תיקון הסטת סמן העכבר (`60px` -> `0px`) ב-10/10 השפות:** נמצא ש-`.v12-has-live-gutter` הזיז את `.code-hl-backdrop` ימינה ב-`3.1rem + 1.2rem` בעוד `<textarea class="runner-editor">` נשאר ב-`left: 0; padding-left: 0.55rem` (סטייה של `59.99px` וגלילת שורות ראשונות מחוץ למסך). הוזרק `#v12-editor-caret-alignment-patch-v2` בכל 10 השפות: `left: 3.1rem`, `width: calc(100% - 3.1rem)`, `height: 100%`, `min-height: 280px` אחיד ל-backdrop, נטרול `font-weight: 700` ו-`unicode-bidi: isolate` בתוך backdrop העריכה, ויישור 1:1 של מספרי השורות. בבדיקת Playwright קליק עכבר בעמודה 10 נחת בדיוק ב-`selectionStart=10` (`dx=0, dy=0, wrapScrollTop=0`).
- **הקשחת מנוע ה-Python (`Pyodide 0.27.5`):** תפיסת `BaseException`/`SystemExit`/`os._exit` + שחזור עצמי אוטומטי של `pyodideInstance` במקרה של `ExitStatus` / `Program terminated with exit(1)` או כשל טעינה; טעינה אוטומטית של `sqlite3`; שכתוב AST ל-`asyncio.run(...)` -> `await` עליון (מתקן את פרק 13, 2 התרגילים ותוכנית #9); וגישור `input()` ל-`window.prompt()`.
- **שחזור הרצה חיה של קוד ערוך בכל 6 השפות המקומפלות (`C`, `C++`, `Java`, `C#`, `Go`, `Rust`):** החלפת `emkc.org` Piston (`HTTP 401`) ב-`https://api.codapi.org/v1/exec` (`gcc`, `cpp`, `java`, `dotnet` + `using System;` אוטומטי, `go`, `rust`) — **10/10 שפות מריצות קוד ערוך בהצלחה (`0` שגיאות Console/Page)**.

## שלב 9 — מנוע Judge חי ב-\$0 (מסלול ג') ב-LeetCode Master Studio v21 ותדרוך חינמי מלא
- נבנה מודול `_qa_scripts/patches/lc_live_judge.js` והוטמע אידמפוטנטית ב-`03_Interview_Studios/leetcode_master_studio_v21_gold_hebrew.html` (עם גיבוי בלתי-משתנה ב-`_backups/interview_studios_clean/`).
- שודרג כפתור `#btnRunTests` מ-JS/TS בלבד ל-`TestEngine10Lang.runTestsAsync(...)` עם הרצה חיה ובדיקת טסטים אמיתית ב-\$0 ל-**9 שפות**:
  - `JavaScript` / `TypeScript`: דפדפן מקומי.
  - `Python 3.12`: **Pyodide 0.27.5 WASM** בדפדפן (טעינה עצלנית, `ListNode`/`TreeNode`, `stdout`, `void` in-place, הגנת `SystemExit`/`os._exit`).
  - `Java` / `C#`: **Universal Reflection Drivers** (ללא תלות חיצונית — עובד על JEP 330 ו-Mono/.NET) דרך **Codapi**.
  - `C++` / `Go` / `Rust` / `Kotlin`: **Typed Driver Generators** דרך **Codapi**.
- אומת ב-Playwright: **17/17 PASS** (`TwoSum` ב-9/9 שפות, `ListNode` ב-Python/Java/C#/C++, `TreeNode` ב-Python/Java, תשובה שגויה ו-`sys.exit(1)` בפייתון, `0` שגיאות Console/Page).
- נכתב תדרוך מלא להרצה חיה ובקרת \$0: `docs/FREE_EXECUTION_GUIDE.md`.

## שלב 10 — שדרוג אוניברסלי של כל הסברי הקוד לבועית הריחוף הקומפקטית (`#cp-hover-bubble`)
- הועתק והותאם במדויק דפוס ה-Zero Point מ**מערכות הפעלה** ו**שפות תכנות** (`#cp-hover-bubble` צף צמוד מתחת לשורת הקוד בריחוף עם חץ 45°, `pointer-events: none`, פס סימון ציאן על השורה, ניגודיות AAA במצב בהיר וכהה, אפס לחיצות, הסתרת `#globalCodeExplainBar` ו-`.code-side-panel` המסורבלים):
  - **10 מסלולי הקוד (`v12.10`):** `_qa_scripts/patches/cp_hover_bubble_code.js` — קדימות ל-`fullPrograms[].line_explanations` הידניים ולאחר מכן למסביר העומק של כל שפה.
  - **49 שלבי `GK v17.0` + 32 `v17_standalone`:** `_qa_scripts/patches/cp_hover_bubble_gk.js` — בועית ריחוף ישירות מהסברי השורות המקוריים (`data-exp`).
  - **`LeetCode Master Studio v21`:** `_qa_scripts/patches/cp_hover_bubble_lc.js` — מסביר שורה ספציפי ומודע-הקשר (בונה טבלת סמלים ומבני נתונים לפתרון, משלב שם הבעיה, שמות המשתנים והערות פנימיות — אפס טקסט גנרי), פעיל בפתרונות המוסברים (`1,932` שאלות × `10` שפות × `4` רמות), בהיגיון ומערכות, ובריחוף על מספרי השורות (`#editorGutter`) בעורך התרגול.
- ב-`_headers` עודכן `/*.html` ל-`Cache-Control: public, max-age=0, must-revalidate` למניעת cache ישן בדפדפן, ופייתון ב-LeetCode הואץ ל-`<1.6s` בלחיצה קרה (Codapi מהיר + חימום Pyodide ברקע).
