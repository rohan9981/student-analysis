# IGNIQ cohort dashboard

**Live dashboard (IGNIQ team):** https://rohan9981.github.io/student-analysis/

**Live dashboard (leadership):** https://rohan9981.github.io/student-analysis/leadership/

Open either file in a browser. Each is one file and works offline.

- `dist/index.html`: for the IGNIQ team, with a tab for each view (`#team`, `#leadership`).
- `dist/leadership/index.html`: simpler view for faculty and leadership.

**First time on a computer:** `pip install openpyxl numpy scikit-learn`, then `npm install`.

**Add a cohort:** put its export in `D:\Igniq\access`, then run `npm run refresh` here.
Exports are cumulative: if two files share students, scoring stops. Keep only the newest.

**Test:** `npm test`

- `pipeline/score.py` checks and scores the Excel files and writes cohort totals only.
- `app/` is the React and Tailwind page.
- `index.html` and `leadership/index.html` are the built pages that GitHub Pages shows. They are public.

**Update the live page:** `npm run refresh`, check `dist/index.html`, then `npm run page` (team) or `npm run page:leadership`, commit and push.

- Answer groups under 10 are merged or hidden (`MIN_GROUP` in `score.py`).
