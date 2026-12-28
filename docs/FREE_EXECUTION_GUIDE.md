# מדריך תפעול וארכיטקטורת הרצת קוד ובדיקת טסטים ב-\$0 (100% חינם לצמיתות)

מסמך זה מתעד בצורה מפורטת את **מסלול ג' (היברידי חינמי — \$0.00)** עבור **כל 10 מסלולי שפות התכנות (`v12.10`)** וכן עבור **אולפן הראיונות `LeetCode Master Studio v21`**, כולל כללי בטיחות קשיחים שמבטיחים **אפס חיוב כספי** ב-Cloudflare, ב-GitHub ובמנועי ההרצה.

---

## 1. כלל ברזל — אחריות ל-\$0.00 (איך לוודא שלא משלמים אגורה לעולם)

| רכיב | שירות / טכנולוגיה | עלות | מה אסור להפעיל כדי להישאר ב-\$0 |
| :--- | :--- | :---: | :--- |
| **אירוח האתר** | Cloudflare Workers Static Assets (**Free Plan**) | **\$0** | **לא** לשדרג ל-Workers Paid (\$5/חודש) ו**לא** להפעיל Cloudflare Containers / Sandbox SDK / Durable Objects. בקשות לקבצים סטטיים ב-Workers Static Assets הן **ללא הגבלה ובחינם**. |
| **מאגר קוד + CI** | GitHub Public Repo (`learning-code`) + Actions | **\$0** | מאגר ציבורי מקבל דקות GitHub Actions בחינם ללא הגבלה. |
| **JavaScript / TypeScript** | מנוע הדפדפן המקומי (`runJsSandboxed` / `new Function`) | **\$0** | רץ 100% במחשב הלומד (אפילו במצב Offline מלא!). |
| **Python 3.12** | **Pyodide `v0.27.5` WebAssembly** (`cdn.jsdelivr.net`) | **\$0** | רץ 100% במחשב הלומד בדפדפן — 0 שרתים, 0 מפתחות API, 0 מגבלת הרצות. |
| **SQL (SQLite)** | **sql.js `v1.10.3` WebAssembly** (`cdnjs.cloudflare.com`) | **\$0** | רץ 100% בזיכרון הדפדפן — 0 שרת DB. |
| **שפות מקומפלות (`C`, `C++`, `Java`, `C#`, `Go`, `Rust`, `Kotlin`)** | **Codapi Public Sandbox** (`https://api.codapi.org/v1/exec`) | **\$0** | שירות קומפילציה ציבורי חינמי תומך CORS ללא מפתח API. במצב Offline יש fallback אוטומטי נקי להוראות הרצה מקומיות / בדיקה סטטית. |
| **פונטים ועיצוב** | Google Fonts + Tailwind CDN + FontAwesome 6 CDN | **\$0** | טעינת CDN חינמית עם fallback מקומי מובנה ב-Offline. |

> **בדיקה מהירה בחשבון Cloudflare שלך:** ודא שתחת **Billing / Plans** הפרויקט נשאר על **Workers Free** ושלא הוזן כרטיס אשראי לשדרוג Paid — כך טכנית **בלתי אפשרי** שייגבה חיוב כלשהו.

---

## 2. איך עובדים עורכי הקוד בכל 10 מסלולי השפות (`01_Code_Tracks_v12_10/`)

| שפה | קובץ | מנוע הרצת קוד ערוך | תרגילים וטסטים | יישור סמן ועריכה |
| :--- | :--- | :--- | :--- | :---: |
| **Python 3.12** | `python_zero_to_100_mastery_v12_10.html` | **Pyodide 0.27.5 WASM** (בדפדפן) — מוקשח נגד `SystemExit`/`os._exit`, תומך `asyncio.run(...)` (שכתוב AST ל-`await`), טוען `sqlite3` אוטומטית, ומגשר `input()` ל-`window.prompt()`. | הרצת טסטים חיה ב-Pyodide (כולל תרגילי `asyncio`) | ✅ `1:1` (`0px`) |
| **JavaScript** | `javascript_zero_to_100_mastery_v12_10.html` | `runJsSandboxed` בדפדפן (מיידי, עובד גם Offline) | טסטים חיים בדפדפן | ✅ `1:1` (`0px`) |
| **TypeScript** | `typescript_zero_to_100_mastery_v12_10.html` | `stripTypeScriptLite` + `runJsSandboxed` בדפדפן | טסטים חיים בדפדפן | ✅ `1:1` (`0px`) |
| **SQL** | `sql_zero_to_100_mastery_v12_10.html` | `sql.js 1.10.3` WASM (SQLite אמיתי בדפדפן) | הרצת שאילתות חיה מול `setup_sql` | ✅ `1:1` (`0px`) |
| **C** | `c_zero_to_100_mastery_v12_10.html` | פלט מאומת לקוד מקורי + **Codapi (`gcc`)** לקוד ערוך | בדיקת מבנה ו-`must_contain` מקומית | ✅ `1:1` (`0px`) |
| **C++** | `cpp_zero_to_100_mastery_v12_10.html` | פלט מאומת לקוד מקורי + **Codapi (`cpp`)** לקוד ערוך | בדיקת מבנה ו-`must_contain` מקומית | ✅ `1:1` (`0px`) |
| **Java** | `java_zero_to_100_mastery_v12_10.html` | פלט מאומת לקוד מקורי + **Codapi (`java`)** לקוד ערוך | בדיקת מבנה ו-`must_contain` מקומית | ✅ `1:1` (`0px`) |
| **C#** | `csharp_zero_to_100_mastery_v12_10.html` | פלט מאומת לקוד מקורי + **Codapi (`dotnet` + `using System;` אוטומטי)** לקוד ערוך | בדיקת מבנה ו-`must_contain` מקומית | ✅ `1:1` (`0px`) |
| **Go** | `go_zero_to_100_mastery_v12_10.html` | פלט מאומת לקוד מקורי + **Codapi (`go`)** לקוד ערוך | בדיקת מבנה ו-`must_contain` מקומית | ✅ `1:1` (`0px`) |
| **Rust** | `rust_zero_to_100_mastery_v12_10.html` | פלט מאומת לקוד מקורי + **Codapi (`rust`)** לקוד ערוך | בדיקת מבנה ו-`must_contain` מקומית | ✅ `1:1` (`0px`) |

---

## 3. איך עובד מנוע ה-Judge החי ב-`LeetCode Master Studio v21`

הקובץ `03_Interview_Studios/leetcode_master_studio_v21_gold_hebrew.html` שודרג באמצעות המודול `_qa_scripts/patches/lc_live_judge.js` (המוטמע דרך `apply_polish_patches.py`):

### מה קורה כשלוחצים **"▶ הרץ טסטים"** (`#btnRunTests`)?
1. **טעינה עצלנית (Lazy):** בטעינת הדף עצמו אין שום בקשת רשת חיצונית. המנוע נטען רק ברגע שהמשתמש לוחץ על **"הרץ טסטים"**.
2. **ניתוב אוטומטי לפי שפה (`TestEngine10Lang.runTestsAsync`):**
   - **JavaScript / TypeScript:** הרצה מיידית (`~1ms`) בדפדפן, כולל `ListNode`, `TreeNode`, `PriorityQueue` ו-`Queue`.
   - **Python 3.12:** טעינה חד-פעמית של **Pyodide 0.27.5** (~2 שניות בפעם הראשונה, ואז מילישניות לכל הרצה), עם Driver מלא שתומך ב-`class Solution` או פונקציה חופשית, `ListNode`, `TreeNode`, תוצאות `void` in-place, השוואת `any order`, לכידת `print()` (`stdout`), והגנה מלאה מ-`sys.exit(1)` / `os._exit(1)`.
   - **Java & C#:** **Universal Reflection Driver** — מוצא בזמן ריצה את המתודה ב-`Solution` (ב-C# גם ללא תלות באותיות גדולות/קטנות, למשל `TwoSum` ↔ `twoSum`), ממיר אוטומטית את כל ה-JSON test cases לטיפוסים המדויקים של המתודה (`int`, `int[]`, `int[][]`, `String`, `char[]`, `List<...>`, `ListNode`, `TreeNode`), מריץ דרך **Codapi (`java` / `dotnet`)** ומחזיר טבלת `PASS/FAIL` + זמני ריצה ב-`ms`.
   - **C++, Go, Rust, Kotlin:** **Typed Driver Generator** — מפרסר את חתימת הפונקציה בקוד המשתמש, מייצר `main()` מלא עם טיפוסי ה-Test Cases, כולל `ListNode`/`TreeNode` (ב-C++ וב-Go), ומקמפל+מריץ חי דרך **Codapi (`cpp` / `go` / `rust` / `kotlin`)**.
   - **קלט מותאם אישית (`Custom Test Case`):** נתמך בהרצה חיה בכל השפות — אפשר להזין מערך ארגומנטים בפורמט JSON ולקבל את הפלט בפועל מהרצה אמיתית!
   - **Fallback אוטומטי במצב Offline:** אם אין אינטרנט, או בשאלה עם מחלקה מותאמת אקזוטית (כמו `LRUCache` עם קריאות רצופות), המנוע חוזר בשקט לבדיקה הסטטית המקורית בלי לקרוס.

---

## 4. איך לשדרג בעתיד (ללא שינוי קוד באתר!) אם תרצה מהדר מקומי בחינם

כל ההרצות המקומפלות ב-`LeetCode v21` קוראות את הקונפיגורציה המרכזית `window.LC_JUDGE_CONFIG`:
```javascript
window.LC_JUDGE_CONFIG = {
  pyodideUrl: 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/pyodide.js',
  pyodideIndexUrl: 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/',
  codapiEndpoint: 'https://api.codapi.org/v1/exec',
  timeoutMs: 18000,
};
```
אם בעתיד תרצה להריץ **שרת Codapi מקומי חינמי ב-Docker במחשב שלך** (`docker run -p 1313:1313 nalgeon/codapi`), כל מה שצריך הוא לשנות כתובת אחת (`codapiEndpoint: 'http://localhost:1313/v1/exec'`) — **בלי לשנות שורה אחת בלוגיקת ה-Drivers**!

---

## 5. איך להריץ את סדרת האימות המקומית אחרי כל שינוי

```powershell
# 1. החלת כל הפאצ'ים בצורה אידמפוטנטית (שומר _backups/ ללא מגע!)
C:\Learning_Tracks_Web_2026\.venv\Scripts\python.exe C:\Learning_Tracks_Web_2026\_qa_scripts\patches\apply_polish_patches.py

# 2. עדכון מניפסט SHA-256
C:\Learning_Tracks_Web_2026\.venv\Scripts\python.exe C:\Learning_Tracks_Web_2026\_qa_scripts\generate_manifest.py

# 3. שער שלמות סטטי מלא + CI-Light
C:\Learning_Tracks_Web_2026\.venv\Scripts\python.exe C:\Learning_Tracks_Web_2026\_qa_scripts\verify_integrity.py
C:\Learning_Tracks_Web_2026\.venv\Scripts\python.exe C:\Learning_Tracks_Web_2026\_qa_scripts\verify_integrity.py --ci-light
```
