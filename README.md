# IGNIQ cohort dashboard

**Live dashboard:** https://rohan9981.github.io/student-analysis/

Open `dist/index.html` in a browser. It is one file and works offline.

**First time on a computer:** `pip install openpyxl numpy scikit-learn`, then `npm install`.

**Add a cohort:** put its export in `D:\Igniq\access`, then run `npm run refresh` here.
Exports are cumulative: if two files share students, scoring stops. Keep only the newest.

**Test:** `npm test`

- `pipeline/score.py` checks and scores the Excel files and writes cohort totals only.
- `src/` is the React and Tailwind page.
- Answer groups under 10 are merged or hidden (`MIN_GROUP` in `score.py`).
