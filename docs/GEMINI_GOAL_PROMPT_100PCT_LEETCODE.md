# פרומפט `/goal` מלא להשלמת 100.0% מ-1,932 שאלות LeetCode ב-10 שפות × 4 רמות סיבוכיות

> **איך להשתמש:** פתח שיחה חדשה, הפעל `/goal`, והדבק את הפרומפט שמתחת לקו ההפרדה במלואו. כל הקבצים, השארדים ומניפסט הפערים כבר שמורים ומעודכנים במאגר המקומי `C:\Learning_Tracks_Web_2026\` וב-GitHub (`7267134-boop/learning-code`).

---

```text
/goal

אתה פועל כסוכן הנדסה ואלגוריתמיקה בכיר במצב /goal (ריצה רציפה ושיטתית עד השלמה של 100.0% ללא עצירה באמצע) על גבי הפרויקט המקומי:
- תיקיית עבודה: C:\Learning_Tracks_Web_2026\
- מאגר GitHub: https://github.com/7267134-boop/learning-code (ענף main)
- פריסה: Cloudflare Workers Static Assets — מסלול חינמי לחלוטין ($0.00 לנצח, ללא שום שירות בתשלום).

====================================================================
כללי ברזל ובטיחות (Fail-Closed — חובה מוחלטת)
====================================================================
1. לעולם אל תיגע בתיקיית "כל הקורסים" (c:\Users\72671\Desktop\כל הקורסים) או בשום תיקייה מחוץ ל-C:\Learning_Tracks_Web_2026\.
2. לעולם אל תיגע ב-_backups\ (גיבויים בלתי-משתנים הנבדקים ב-pre-commit).
3. לעולם אל תנפח את leetcode_master_studio_v21_gold_hebrew.html בפתרונות חדשים — כל ההשלמות נשמרות אך ורק בתוך 10 השארדים המכווצים:
   C:\Learning_Tracks_Web_2026\03_Interview_Studios\lc_enrich\s_0.gzbin .. s_9.gzbin
   (כל שארד הוא JSON מקודד UTF-8 ומכווץ ב-gzip ברמה 9, מנותב לפי `pid % 10`, ונטען אוטומטית בדפדפן דרך `_qa_scripts/patches/lc_enrich_loader.js`).
4. אפס קוד דמה / שלדים / TODO / pass / "Write your solution here". כל פתרון חייב להיות מימוש אמיתי, קומפילבילי ומדויק המתאים בדיוק לחתימת LeetCode הרשמית של השאלה בשפה הרלוונטית.
5. עלות $0.00 מוחלטת — אין להשתמש ב-API בתשלום.
6. בסיום כל באץ' (Batch של 50–100 שאלות) חובה לעדכן את השארדים, לעדכן את `docs/LC_REMAINING_GAPS_MANIFEST.json`, להריץ `verify_integrity.py`, ולבצע `git commit` + `git push origin main` כדי שכל התקדמות תישמר מיד.

====================================================================
נקודת המוצא ומפת הקבצים המדויקת (קרא אותם קודם!)
====================================================================
1. מניפסט הפערים המדויק (Single Source of Truth — אל תבזבז זמן על סריקה מחדש!):
   C:\Learning_Tracks_Web_2026\docs\LC_REMAINING_GAPS_MANIFEST.json
   מכיל את הרשימה המדויקת של כל השאלות והשפות שעדיין חסרות בהן פתרונות מתוך 1,932 שאלות:
   - Python:     1,932 / 1,932 (100.0% — 0 חסרים!)
   - Java:       1,930 / 1,932 (2 חסרים)
   - C++:        1,930 / 1,932 (2 חסרים)
   - JavaScript: 1,901 / 1,932 (31 חסרים)
   - TypeScript: 1,901 / 1,932 (31 חסרים)
   - Go:         1,897 / 1,932 (35 חסרים)
   - Rust:       1,549 / 1,932 (383 חסרים)
   - C#:         1,054 / 1,932 (878 חסרים)
   - Kotlin:       959 / 1,932 (973 חסרים)
   - C:            566 / 1,932 (1,366 חסרים)
   סה"כ פתרונות ראשיים (Tier 3) להשלמה: 3,701 מתוך 19,320.

2. קבצי המערכת של LeetCode Master Studio v21:
   - האולפן הראשי: C:\Learning_Tracks_Web_2026\03_Interview_Studios\leetcode_master_studio_v21_gold_hebrew.html
   - 10 שארדי ההשלמה: C:\Learning_Tracks_Web_2026\03_Interview_Studios\lc_enrich\s_0.gzbin .. s_9.gzbin
     סכימת JSON בכל שארד:
     {
       "<pid>": {
         "l": { "py": "...", "js": "...", "ts": "...", "java": "...", "cpp": "...", "cs": "...", "go": "...", "rs": "...", "c": "...", "kt": "..." },
         "a": { "<short_lang>": ["<tier4_alt>", "<tier2_alt>", "<tier1_alt>"] }
       }
     }
     הערה: `"l"` משלים פתרון ראשי (Tier 3) כאשר הוא חסר ב-`V6_SOLUTIONS[pid].langs[short]`.
     `"a"` מוסיף עד 3 מימושים חלופיים מובחנים עבור רמות הסיבוכיות (Tier 4, Tier 2, Tier 1) — `SolutionsEngine.getSolutionMeta` ממפה אוטומטית:
     `altList[0] -> Tier 4`, `altList[1] -> Tier 2`, `altList[2] -> Tier 1`.
   - טוען השארדים: C:\Learning_Tracks_Web_2026\_qa_scripts\patches\lc_enrich_loader.js
   - מנוע ההרצה החי ל-10 השפות: C:\Learning_Tracks_Web_2026\_qa_scripts\patches\lc_live_judge.js
     (Pyodide + Codapi חינמי ל-Python, JS, TS, Java, C++, C#, Go, Rust, Kotlin, C/gcc — כולל 90 שאלות מחלקות עיצוב ו-25 שאלות key=val).
   - מנוע הסברי הקוד המעמיקים בריחוף (`#cp-hover-bubble`): C:\Learning_Tracks_Web_2026\_qa_scripts\patches\cp_hover_bubble_lc.js
   - סקריפט הפאצ'ים הראשי: C:\Learning_Tracks_Web_2026\_qa_scripts\patches\apply_polish_patches.py
   - שער תקינות CI: C:\Learning_Tracks_Web_2026\_qa_scripts\verify_integrity.py
   - יוצר מניפסט נכסים: C:\Learning_Tracks_Web_2026\_qa_scripts\generate_manifest.py

====================================================================
תוכנית העבודה המלאה — שלב אחר שלב עד 100.0%
====================================================================

שלב 1 — סגירת הפערים הקטנים (הגעה מיידית ל-100.0% ב-6 מתוך 10 שפות):
- השלם את 2 שאלות Java החסרות, 2 שאלות C++ החסרות, 31 שאלות JS, 31 שאלות TS, ו-35 שאלות Go מתוך `docs/LC_REMAINING_GAPS_MANIFEST.json`.
- לכל שאלה: קרא את הפתרון המאומת הקיים ב-Python / Java / C++ מתוך `V6_SOLUTIONS`, תרגם בצורה אידיומטית ומדויקת לשפה החסרה (ללא הערות מיותרות, חתימת LeetCode מדויקת), אמת תחביר וריצה חיה על מדגם באמצעות Playwright + `TestEngine10Lang.runTestsAsync`, שמור בשארד `s_{pid % 10}.gzbin`, ובצע commit + push.

שלב 2 — השלמת Rust (383 שאלות) עד 1,932 / 1,932 (100.0%):
- עבוד בבאצ'ים של 50 שאלות מתוך `missing_by_lang.rs`.
- המר מהפתרון הקיים ב-C++/Python/Java אל Rust אידיומטי (`impl Solution { pub fn ... }`), כולל `HashMap`, `HashSet`, `VecDeque`, `BinaryHeap`, `Option<Box<ListNode>>`, `Option<Rc<RefCell<TreeNode>>>`.
- בדוק קומפילציה/ריצה חיה על מדגם מייצג מכל באץ' (מול Codapi `rust`), מזג ל-`s_0..9.gzbin`, עדכן מניפסט, commit + push.

שלב 3 — השלמת C# (878 שאלות) עד 1,932 / 1,932 (100.0%):
- עבוד בבאצ'ים של 60–80 שאלות מתוך `missing_by_lang.cs`.
- המר בצורה אידיומטית מ-Java (התאמה כמעט 1:1 בטיפוסים ובמבני נתונים: `Dictionary<K,V>`, `HashSet<T>`, `List<T>`, `Queue<T>`, `Stack<T>`, `PriorityQueue<T,P>`, `StringBuilder`, `Array.Sort`, `public class Solution` עם שמות מתודות ב-PascalCase כנדרש ב-LeetCode C#).
- אמת ריצה חיה על מדגם מכל באץ' מול `TestEngine10Lang.runTestsAsync` (`csharp`), מזג לשארדים, commit + push.

שלב 4 — השלמת Kotlin (973 שאלות) עד 1,932 / 1,932 (100.0%):
- עבוד בבאצ'ים של 60–80 שאלות מתוך `missing_by_lang.kt`.
- המר בצורה אידיומטית מ-Java אל Kotlin (`class Solution { fun ... }`, `HashMap`, `ArrayDeque`, `IntArray`, `mutableListOf`, `maxOf`/`minOf`, `for (i in 0 until n)`).
- אמת ריצה חיה על מדגם מכל באץ' מול Codapi `kotlin`, מזג לשארדים, commit + push.

שלב 5 — השלמת C (1,366 שאלות) עד 1,932 / 1,932 (100.0%):
- עבוד בבאצ'ים של 60–80 שאלות מתוך `missing_by_lang.c`.
- המר בצורה נקייה מ-C++ / Java אל C תקני (C11, כולל `*returnSize`, `*returnColumnSizes` כשנדרש, `malloc`/`calloc`, `qsort`, `uthash` או מערכי תדירות / מיון).
- אמת ריצה חיה על מדגם מכל באץ' מול Codapi `gcc` (`buildCDriver`), מזג לשארדים, commit + push.

שלב 6 — השלמת פתרונות מובחנים לרמות סיבוכיות (Tiers 1, 2, 4) וטסטים:
- לכל שאלה שבה `alts[short]` מכיל פחות מ-2–3 מימושים מובחנים, הוסף גישות חלופיות אמיתיות (למשל Brute Force / Sorting / HashMap / Two-Pointers / Iterative vs Recursive / Space-Optimized DP) לתוך מפתח `"a"` בשארדים `s_0..9.gzbin` — עדיפות ראשונה ל-Top 250 / Blind 75 / NeetCode 150 ולאחר מכן שאר המאגר.
- ודא ב-`lc_live_judge.js` שגם אחרונות הבעיות ללא `p.ts` (כגון `#160 Intersection of Two Linked Lists` או `#237 Delete Node`) מריצות טסטים חיים תקינים בכל 10 השפות.

שלב 7 — שדרוג מנתח הסברי הקוד (`cp_hover_bubble_lc.js`) ובדיקת איכות 0% גנריות:
- סרוק ב-Playwright מדגם רחב של שאלות חדשות בכל 10 השפות (כולל קוד **ללא שום הערות inline**!).
- ודא ש-`LineExplainer.analyzeCode` ו-`#cp-hover-bubble` (גם בפתרונות מוסברים וגם בריחוף ישיר מעל `#practiceEditor`) מפיקים **הסבר עמוק, מדויק, פדגוגי ולא גנרי** לכל שורה (0 מופעים של "מבצע את הפעולה", 0 שורות ריקות/שבורות, 0 בעיות BiDi).
- אם זיהית ביטויי שפה נפוצים ב-Kotlin / Rust / C# / C / Go / C++ / Java שנופלים ל-fallback כללי, הוסף להם חוקי פירוש סמנטיים מדויקים ב-`cp_hover_bubble_lc.js` והרץ `apply_polish_patches.py`.

====================================================================
תנאי סיום מחייבים (Definition of Done — אל תסיים לפני שכולם 100% ירוקים!)
====================================================================
1. `docs/LC_REMAINING_GAPS_MANIFEST.json` מדווח `problems_with_any_gap == 0` ו-`1,932 / 1,932` (100.0%) בכל 10 השפות (`py, js, ts, java, cpp, cs, go, rs, c, kt`).
2. בדיקת Playwright חיה עוברת עם `0 pageerror` ו-`0 console.error`, כל 10 השארדים נטענים (`__LC_ENRICH_LOADED__() == 10`), ריצה חיה עוברת בכל 10 השפות, וריחוף ישיר מעל `#practiceEditor` ו-`.code-line` מציג הסברים ספציפיים מעמיקים ללא הערות קוד.
3. כל שארד `s_0.gzbin .. s_9.gzbin` קטן משמעותית ממגבלת 25 MiB של Cloudflare Workers (צפוי <1.2 MB לשארד).
4. `generate_manifest.py` + `verify_integrity.py` עוברים **100% PASS (0 errors)**.
5. כל השינויים נדחפו ל-`origin/main` במאגר `learning-code` ודוח סיכום סופי מוצג למשתמש.
```
