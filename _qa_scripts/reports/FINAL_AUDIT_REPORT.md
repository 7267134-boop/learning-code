# דוח בקרת איכות סופי — `C:\Learning_Tracks_Web_2026\`

**תאריך אימות:** 25 בדצמבר 2026  
**היקף:** גרסאות הדפדפן העצמאיות בלבד (HTML5 Offline — ללא אפליקציית קורסמן, ללא קובצי שמע/דמויות)  
**סטטוס סופי:** **100% PASS (`total_failures = 0`)** בכל 4 שערי ה-CI/CD

---

## 1. מסמכי הייחוס הרשמיים
1. **מסלולי הקוד `v12.10` + אולפני ראיונות:**  
   https://docs.google.com/document/d/15CyvYgzapTKaV7V_T_pbsoTQKqXFf-8uh0b_q2P-Pgo/edit
2. **מסלולי הלמידה `v17.0` + 32 הקורסים העצמאיים:**  
   https://docs.google.com/document/d/1OsTSX0QTChsuSoCemUHZcbX7Laa5sfHn3_zNgkiokrg/edit

---

## 2. עמידה בכללי הברזל ובטיחות (Fail-Closed)
- **אפס דריסה ואפס מחיקה:** כל העבודה בוצעה אך ורק תחת `C:\Learning_Tracks_Web_2026\` ללא נגיעה בתיקיות קורסים קיימות במחשב.
- **סביבת `.venv` מבודדת:** `Python 3.14.2`, `playwright 1.66.1`, `pillow 13.0.0`, `gdown 7.0.1`, `ruff 0.17.8` + Chromium. ללא התקנה גלובלית, ללא הרשאות Admin, ללא `curl | sh` / `irm | iex`.
- **גיבוי נקי בלתי-משתנה:** כל קובצי המקור גובו לפני כל עריכה תחת:
  - `_backups/v12_10_clean/` (10 קבצים)
  - `_backups/interview_studios_clean/` (2 קבצים)
  - `_backups/v17_0_clean/GK_Tracks_Architecture_v17_0_GoldMaster/` (56 קבצים)
- **Git מקומי מבוקר:** מאגר Git ב-`main` עם `core.hooksPath .githooks`. קובץ `.gitignore` מתעלם מ-`.venv/`, `_backups/`, `*.zip`, `*.part*`, `screenshots/`, `*.png`, ומקובצי ה-HTML הכבדים (תוך החרגת `!01_Code_Tracks_v12_10/index_code_tracks.html`). **ללא `git push`.**
- **שימור דו-שכבתי קשיח:** גם 8 המסלולים המאוחדים (`v17.0`, 49 שלבים) ו-10 שפות הקוד (`v12.10`) עומדים בפני עצמם, וגם כל 32 קורסי הידע הכללי שמורים כקבצים עצמאיים הן בגרסת `v16.2` המקורית והן בגרסת `v17_standalone` מעודכנת ומסונכרנת (563 קישורים יחסיים שוכתבו, 0 שבורים).

---

## 3. מצאי נכסים ואימות SHA-256 (`manifest_assets.json`)

| קטגוריה | כמות | גודל / SHA-256 מאומת |
|---|---:|---|
| 10 מסלולי קוד `v12.10` (`01_Code_Tracks_v12_10/`) | 10 | כל 10 הגיבויים תאמו בית-בבית לגודל ב-Drive; גרסאות אחרי ליטוש מתועדות ב-`manifest_assets.json` |
| דף פורטל מקומי (`index_code_tracks.html`) | 1 | Hebrew RTL, Offline, Dark Mode, קישורים מאומתים ל-10 שפות + 2 אולפנים + GK |
| אולפני ראיונות (`03_Interview_Studios/`) | 2 | LeetCode: `7,156,289 B` (`39a136101f5bdccc64cfe35c8667ad851729b26f122d2c0357eabe29f7f5a9b2`); SWE: `3,937,616 B` (`a200e90492de79af3ab53f89e3a23792d30b19cb31b2d850d2da0506fe7b207a`) |
| חבילת `GK v17.0` מפוצלת (7 חלקים -> ZIP מאוחד) | 7 + 1 | `34,299,535 B` / `2fec5ce1b35f8830e5c1cbcb5cd0f12321c28f623c9c80c457f6ae6ba03cd16b` (חובר ב-Python `open(..., "wb")`, ללא `join_files.ps1`) |
| עץ `GK v17.0` מחולץ (`02_GK_Tracks_v17_0/GK_Tracks_Architecture_v17_0_GoldMaster/`) | 56 | 7 קובצי שורש + 49 שלבים תחת `01_Tracks/` |
| קורסים עצמאיים מקוריים `v16.2` (`02b_GK_Standalone_32_Courses/`) | 32 | כל 32 קובצי `*_course_v16.html` מ-`00_General_Catalog` |
| קורסים עצמאיים מסונכרנים `v17_standalone` (`02b_GK_Standalone_32_Courses/v17_standalone/`) | 32 | הופקו דטרמיניסטית לפי מסמך 2 חלק ה' סעיף 3 (563 קישורים משוכתבים, 0 לא פתורים) |

### פירוט 10 מסלולי הקוד (`manifest_assets.json`: מקור נקי מול אחרי ליטוש)
| שפה | קובץ | מקור נקי (`_backups`) | אחרי ליטוש |
|---|---|---|---|
| Python | `python_zero_to_100_mastery_v12_10.html` | `4,848,606 B` (`571ae7ea6ddd...`) | `4,855,778 B` (`dfcc686661df...`) |
| JavaScript | `javascript_zero_to_100_mastery_v12_10.html` | `3,171,870 B` (`ed22a6dae60f...`) | `3,177,369 B` (`c6f475a1ac71...`) |
| TypeScript | `typescript_zero_to_100_mastery_v12_10.html` | `3,571,003 B` (`a066623fe1a8...`) | `3,576,343 B` (`a42a5e1f9aac...`) |
| SQL | `sql_zero_to_100_mastery_v12_10.html` | `3,357,349 B` (`aa4f1129726c...`) | `3,362,566 B` (`71c2aa1739ea...`) |
| C | `c_zero_to_100_mastery_v12_10.html` | `3,282,801 B` (`9ffa5a2244aa...`) | `3,288,270 B` (`fc53de024baa...`) |
| C++ | `cpp_zero_to_100_mastery_v12_10.html` | `3,429,316 B` (`f064926b8132...`) | `3,429,155 B` (`d3aef4889e7f...`) |
| Java | `java_zero_to_100_mastery_v12_10.html` | `3,250,169 B` (`ef50c1618f24...`) | `3,255,715 B` (`4502e80c75bc...`) |
| C# | `csharp_zero_to_100_mastery_v12_10.html` | `3,285,330 B` (`e279c8e8bc4e...`) | `3,285,330 B` (`e279c8e8bc4e...`) |
| Go | `go_zero_to_100_mastery_v12_10.html` | `3,309,147 B` (`a7f545c57641...`) | `3,313,773 B` (`7039651089eb...`) |
| Rust | `rust_zero_to_100_mastery_v12_10.html` | `3,338,320 B` (`0996f71ea65f...`) | `3,343,711 B` (`65faf2dfe01f...`) |

---

## 4. סיכום 8 התיקונים שבוצעו (`_qa_scripts/patches/apply_polish_patches.py`)
1. **`safeRichHtml` + `bdi` ב-8 שפות קוד (15 הגדרות):** הוספת `bdi` לרשימת ההיתר ב-`c`, `cpp`, `java`, `javascript`, `rust`, `sql`, `typescript` (2 הגדרות לכל שפה) ו-`go` (הגדרה אחת), כך שכל 10/10 השפות תומכות ב-`span` + `bdi`.
2. **Python `svg_slice_ruler` (אושר ויזואלית):** בידוד BiDi (`direction="ltr" unicode-bidi="isolate"`) ל-`0..5`, `-6..-1`, `"PYTHON"`, ולשורת הדוגמה התחתונה `s[1:4] == "YTH" | s[::-1] == "NOHTYP"`.
3. **Python `svg_operator_precedence` (אושר ויזואלית):** בידוד BiDi לכל שורות הפעולות (`()`, `**`, `2**3**2 = 512`, `* / // %`, `+ -`, `0 < x < 10, ==, !=, in, is`, `not`/`and`/`or`) ותיקון עיגון נקודתיים בעברית.
4. **JavaScript `svg_ch3_strings_ieee754` (אושר ויזואלית):** הסרת אלמנט `<text>` ריק מיותר ובידוד BiDi של `(0-based, Immutable)` ו-`"JS26"` בכותרת.
5. **TypeScript `ex_11_1` (`doubleAsync`):** הוספת `.catch(() => {})` בבדיקות האסינכרוניות כך שהרצת קוד ה-starter לא תיצור שגיאות `pageerror` של Promise לא-מטופל (ועדיין נכשלת כנדרש).
6. **C++ (214 שדות) ו-Rust (3 שדות):** ניקוי `<code dir="ltr">...</code>` ו-`&rlm;`/`\u200f` שהופיעו גולמית בשדות קוד וטקסט רגיל (`exercise.starter`, `must_contain`, `examples[].title`, `chapter_intro.how_it_helps`, `pros_cons.vs_other`, `simMeta`, `svgDiagrams`), כולל הרחבת הגנת רגרסיה קבועה ב-`verify_integrity.py`.
7. **GK `index_v7.html`:** הוספת `min-width: 245px` עבור `#course-search-input` במסכי דסקטופ במצב Offline (רוחב בפועל: `245px`, כיתוב `"חיפוש ב-8 מסלולים (392 פרקים)"` אינו קטוע).
8. **GK 49 שלבים (+ סנכרון מלא ל-32 `v17_standalone`):**
   - הוספת מאזין סגירה בלחיצה על הרקע (`click` מחוץ לדיאלוג) עבור `#v16TestOutOverlay` בכל 49 השלבים.
   - שיפור ניגודיות Dark Mode ל-WCAG AAA (`#f8fafc` על `#1e293b`, גבול `#475569`) בקישורי `.sb-track-crumb-links a` בכל 49 השלבים.

---

## 5. תוצאות 4 שערי ה-CI/CD ובדיקות Playwright E2E

| שער / סוויטה | פירוט | תוצאה |
|---|---|---|
| `py_compile` + `ruff` | תחביר Python (`E9,F63,F7,F82`) על כל `_qa_scripts/` | **PASS** |
| `verify_integrity.py` (מלא) | גדלים/SHA-256, גיבויים נקיים, `148/148` SVGs בקוד (`bad_xml=0`), `108/108` `ast.parse` ב-Python, `3,488` SVGs ב-GK, `49/49` מפות מסלול, `41/41` `prev_stage`/`next_stage`, 0 דליפות `v16`/כחול-Python/תגיות גולמיות | **PASS (0 errors)** |
| `verify_integrity.py --ci-light` | סכמת `manifest_assets.json`, `.gitignore`, ו-`index_code_tracks.html` | **PASS** |
| Code Tracks E2E (`--suite code`) | `10/10` שפות + `index_code_tracks.html` | `346/346` תתי-פרקים, `148/148` SVGs, `408/408` תרגילים תקינים (`0` false-pass), `Python Ch 6 Hash` מאומת (`ch6HashMutated: True`), `0px` גלישה דסקטופ ומובייל | **PASS (10/10 + index)** |
| Interview Studios E2E | `LeetCode v21.0` + `SWE v9.0` (תחת החרגות מסמך 1 חלק ה') | 4 זירות בכל אולפן, `DecompressionStream`, 0 CDN חיצוני ב-SWE, `0px` גלישה | **PASS (2/2)** |
| GK v17.0 E2E | `index_v7.html`, `practice-hub.html` (`3,018` שאלות), `error-ledger.html`, `49/49` שלבים (בהיר, כהה, מובייל `390×844`) | `T06-S2` שומר `<img loading='lazy'>`, Test-Out נסגר ב-`Escape` ובקליק רקע, ניגודיות Dark Mode תקינה | **PASS (3/3 + 49/49)** |
| Standalone 32 E2E | `32/32` `v17_standalone` + `32/32` `v16.2` מקוריים | פתיחה עצמאית, 0 תמונות שבורות, ניווט ו-Dark Mode תקינים | **PASS (32/32 + 32/32)** |

> **הערה על בדיקת הסימולציות האוטומטית:** מתוך `145` סימולציות שזומנו בכפתור הראשון שלהן בסריקה הגורפת, `52` שינו את ה-DOM מיידית על קליק ראשון (השאר ממתינות לקלט/בחירת טאב או מציינות מצב פעיל זהה). סימולציית טבלת הגיבוב של Python פרק 6 (`"הכנס לטבלה"`) אומתה כמשנה DOM מיידית (`ch6HashMutated: True`).  
> **הערה לגבי `http://localhost:8080`:** פורט `8080` תפוס במחשב המקומי על ידי תהליך `httpd` (PID `5984`), ולכן השרת המקומי שלנו הופעל על פורט פנוי **`8081`** ללא פגיעה בתהליך הקיים.

---

## 6. כתובות פתיחה מיידית בדפדפן (`http://localhost:8081`)
- **פורטל מסלולי הקוד + אולפני ראיונות:** http://localhost:8081/01_Code_Tracks_v12_10/index_code_tracks.html
- **Python:** http://localhost:8081/01_Code_Tracks_v12_10/python_zero_to_100_mastery_v12_10.html
- **JavaScript:** http://localhost:8081/01_Code_Tracks_v12_10/javascript_zero_to_100_mastery_v12_10.html
- **TypeScript:** http://localhost:8081/01_Code_Tracks_v12_10/typescript_zero_to_100_mastery_v12_10.html
- **SQL:** http://localhost:8081/01_Code_Tracks_v12_10/sql_zero_to_100_mastery_v12_10.html
- **C:** http://localhost:8081/01_Code_Tracks_v12_10/c_zero_to_100_mastery_v12_10.html
- **C++:** http://localhost:8081/01_Code_Tracks_v12_10/cpp_zero_to_100_mastery_v12_10.html
- **Java:** http://localhost:8081/01_Code_Tracks_v12_10/java_zero_to_100_mastery_v12_10.html
- **C#:** http://localhost:8081/01_Code_Tracks_v12_10/csharp_zero_to_100_mastery_v12_10.html
- **Go:** http://localhost:8081/01_Code_Tracks_v12_10/go_zero_to_100_mastery_v12_10.html
- **Rust:** http://localhost:8081/01_Code_Tracks_v12_10/rust_zero_to_100_mastery_v12_10.html
- **LeetCode Master Studio v21.0:** http://localhost:8081/03_Interview_Studios/leetcode_master_studio_v21_gold_hebrew.html
- **SWE Interviews Studio v9.0:** http://localhost:8081/03_Interview_Studios/swe_interviews_master_studio_v9.0_visual_pedagogy_gold_master.html
- **GK Tracks v17.0 — אינדקס ראשי:** http://localhost:8081/02_GK_Tracks_v17_0/GK_Tracks_Architecture_v17_0_GoldMaster/index_v7.html
- **GK Tracks v17.0 — מרכז תרגול (3,018 שאלות):** http://localhost:8081/02_GK_Tracks_v17_0/GK_Tracks_Architecture_v17_0_GoldMaster/practice-hub.html
- **GK Tracks v17.0 — יומן שגיאות:** http://localhost:8081/02_GK_Tracks_v17_0/GK_Tracks_Architecture_v17_0_GoldMaster/error-ledger.html
- **32 הקורסים העצמאיים (`v17_standalone`):** http://localhost:8081/02b_GK_Standalone_32_Courses/v17_standalone/
- **32 הקורסים העצמאיים (`v16.2` מקורי):** http://localhost:8081/02b_GK_Standalone_32_Courses/
