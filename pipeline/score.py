"""Turn IGNIQ onboarding exports into cohort-level results for the dashboard.

    python pipeline/score.py                     # every .xlsx in ../access
    python pipeline/score.py a.xlsx b.xlsx       # chosen files, one cohort each

Student rows are read in memory only. The output holds totals and averages, and
any answer group smaller than MIN_GROUP is merged with a neighbour or hidden.
"""
import argparse
import json
import re
import sys
from datetime import date
from pathlib import Path

import numpy as np
import openpyxl

MIN_GROUP = 10
ROOT = Path(__file__).resolve().parent.parent

BFI = [f"OB-{i}" for i in range(25, 35)]
GSE = [f"OB-{i}" for i in range(46, 56)]
# Sheet name -> wording the student saw
VALUES = {
    "Self-Direction": "Thinking Independently", "Stimulation": "Seeking Adventure",
    "Hedonism": "Enjoying Life", "Achievement": "Achievement", "Power": "Power",
    "Security": "Security", "Conformity": "Conformity", "Tradition": "Tradition",
    "Benevolence": "Caring for Loved Ones", "Universalism": "Valuing People and Nature",
}
MOTIVES = ["Building a career", "Academic achievement", "Financial stability",
           "Finding my purpose", "Understanding myself better", "Relationships & belonging",
           "Making something meaningful", "Not sure yet"]
ACTIVITIES = ["Student clubs", "Sports, fitness", "Music, art", "Writing, journalling",
              "Volunteering", "Entrepreneurship", "Gaming", "Not much beyond studies"]
# trait: (reverse-scored item, direct item), numbered 1-10 as in the BFI-10
TRAITS = {"Extraversion": (1, 6), "Agreeableness": (7, 2), "Conscientiousness": (3, 8),
          "Neuroticism": (4, 9), "Openness": (5, 10)}
WELLBEING = ["Depleted", "Stretched", "Steady", "Energized", "At my best"]
CLARITY = ["1 (Not clear)", "2", "3 (In between)", "4", "5 (Pretty clear)"]
AGREE = ["Disagree strongly", "Disagree a little", "Neither agree nor disagree",
         "Agree a little", "Agree strongly"]
TRUE4 = ["Not at all true", "Hardly true", "Moderately true", "Exactly true"]


class InputError(Exception):
    """The workbook cannot be scored safely."""


# ---------- privacy ----------

def merge_ordered(counts, labels):
    """Join neighbouring answers, lowest first, until every group is big enough."""
    groups, held, names = [], 0, []
    for count, label in zip(counts, labels):
        held += count
        names.append(label)
        if held >= MIN_GROUP:
            groups.append([names, held])
            held, names = 0, []
    if names:
        if groups:
            groups[-1][0] += names
            groups[-1][1] += held
        else:
            groups.append([names, held])
    return [{"label": g[0] if len(g) == 1 else f"{g[0]} to {g[-1]}", "count": c}
            for g, c in groups]


def hide_small(counts, fixed_total=False):
    """Small counts become None. With a known total, one gap could be worked out
    by subtraction, so the next smallest is hidden too."""
    out = [c if c >= MIN_GROUP else None for c in counts]
    if fixed_total and out.count(None) == 1:
        shown = [i for i, c in enumerate(out) if c is not None]
        if shown:
            out[min(shown, key=lambda i: out[i])] = None
    return out


def small(count):
    return f"fewer than {MIN_GROUP}" if count < MIN_GROUP else str(int(count))


def top_two(counts):
    """Students choosing the two highest answers, or None when that figure would
    split a merged group or leave fewer than MIN_GROUP on either side."""
    cut, high, start, held = len(counts) - 2, sum(counts[-2:]), 0, 0
    starts = []
    for i, count in enumerate(counts):
        held += count
        if held >= MIN_GROUP:
            starts.append(start)
            start, held = i + 1, 0
    if cut not in starts or min(high, sum(counts) - high) < MIN_GROUP:
        return None
    return high


def low_wellbeing(depleted, stretched):
    """Next to the published groups, an exact sum could reveal one small part."""
    if depleted + stretched < MIN_GROUP:
        return small(depleted + stretched)
    if min(depleted, stretched) < MIN_GROUP:
        return f"{MIN_GROUP} or more"
    return str(depleted + stretched)


# ---------- statistics ----------

def mean_ci(x):
    x = x[~np.isnan(x)]
    m, half = x.mean(), 1.96 * x.std(ddof=1) / np.sqrt(len(x))
    return {"mean": round(m, 2), "lo": round(m - half, 2), "hi": round(m + half, 2), "n": len(x)}


def share(count, n):
    """Percentage with a 95% Wilson interval."""
    if count is None:
        return {"count": None, "pct": None, "lo": None, "hi": None}
    p, z = count / n, 1.96
    mid = (p + z * z / (2 * n)) / (1 + z * z / n)
    half = z * np.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)
    return {"count": int(count), "pct": round(100 * p, 1),
            "lo": round(100 * (mid - half), 1), "hi": round(100 * (mid + half), 1)}


def alpha(m):
    m = m[~np.isnan(m).any(1)]
    k = m.shape[1]
    return k / (k - 1) * (1 - m.var(0, ddof=1).sum() / m.sum(1).var(ddof=1))


def cluster_check(features, resamples):
    """Are there real student segments? Compare with shuffled data and resamples."""
    from sklearn.cluster import KMeans
    from sklearn.metrics import adjusted_rand_score, silhouette_score
    z = features[~np.isnan(features).any(1)]
    z = z[:, z.std(0) > 0]
    z = (z - z.mean(0)) / z.std(0)
    rng = np.random.default_rng(0)
    mixed = np.column_stack([rng.permutation(c) for c in z.T])
    rows = []
    for k in range(2, 6):
        def fit(d, starts=10):
            return KMeans(k, n_init=starts, random_state=0).fit(d)
        base = fit(z, 20)
        agree = [adjusted_rand_score(
            base.labels_, fit(z[rng.integers(0, len(z), len(z))]).predict(z))
            for _ in range(resamples)]
        rows.append({"k": k, "separation": round(float(silhouette_score(z, base.labels_)), 2),
                     "shuffled": round(float(silhouette_score(mixed, fit(mixed, 20).labels_)), 2),
                     "stability": round(float(np.mean(agree)), 2)})
    return rows


# ---------- reading ----------

def read_sheet(book, name):
    if name not in book.sheetnames:
        raise InputError(f'sheet "{name}" is missing')
    rows = list(book[name].iter_rows(values_only=True))
    body = [r for r in rows[1:] if r[0] is not None]
    ids = [r[0] for r in body]
    if len(set(ids)) != len(ids):
        raise InputError(f'"{name}" has repeated student IDs')
    return list(rows[0]), {r[0]: r for r in body}


def number(v):
    if v is None or v == "":
        return np.nan
    if isinstance(v, (int, float)):
        return float(v)
    raise InputError("a coded answer is not a number")


def check_against_raw(raw_head, raw, head, coded):
    """Both tabs hold the same answers, so any difference means a broken export."""
    pairs = list(zip(range(2, 12), BFI, [AGREE] * 10)) + \
        list(zip(range(12, 22), GSE, [TRUE4] * 10)) + \
        list(zip(range(22, 32), VALUES, [None] * 10)) + \
        [(raw_head.index("Overall, I’d say I’m…"), "OB-62", WELLBEING)]
    for col, code, words in pairs:
        at = head.index(code)
        for sid, row in raw.items():
            text, got = row[col], number(coded[sid][at])
            if text in (None, ""):
                want = np.nan
            elif words:
                if text not in words:
                    raise InputError(f"{code}: unknown answer {text!r}")
                want = words.index(text) + 1
            else:
                want = float(str(text)[0])
            if not (want == got or (np.isnan(want) and np.isnan(got))):
                raise InputError(f"{code}: the two tabs disagree")


def load(path):
    book = openpyxl.load_workbook(path, data_only=True)
    raw_head, raw = read_sheet(book, "Raw answers")
    head, coded = read_sheet(book, "Responses")
    if set(raw) != set(coded):
        raise InputError("the two tabs list different students")
    if len(coded) < MIN_GROUP:
        raise InputError(f"fewer than {MIN_GROUP} students, too few to report")
    needed = BFI + GSE + list(VALUES) + MOTIVES + ACTIVITIES + \
        ["Top 1", "Top 2", "Top 3", "OB-62", "OB-63"]
    missing = [c for c in needed if c not in head]
    if missing:
        raise InputError(f"missing columns: {', '.join(missing)}")
    check_against_raw(raw_head, raw, head, coded)

    ids = list(coded)
    col = {c: np.array([number(coded[i][head.index(c)]) for i in ids])
           for c in needed if not c.startswith("Top")}
    for codes, top in ((BFI, 5), (GSE, 4), (VALUES, 5), (["OB-62", "OB-63"], 5)):
        for c in codes:
            v = col[c][~np.isnan(col[c])]
            if len(v) < MIN_GROUP:
                raise InputError(f"{c}: fewer than {MIN_GROUP} answers")
            if ((v < 1) | (v > top)).any():
                raise InputError(f"{c}: value outside 1 to {top}")
    outside = raw_head.index("Outside my course, I…")
    notes = " ".join(str(r[0]) for r in book["Notes"].iter_rows(values_only=True) if r[0]) \
        if "Notes" in book.sheetnames else ""
    when = re.search(r"Downloaded: (\d{1,2} \w{3} \d{4})", notes)
    places = {coded[i][head.index("Institution")] for i in ids}
    return {
        "ids": set(ids), "n": len(ids), "col": col,
        "top3": [[coded[i][head.index(f"Top {k}")] for k in (1, 2, 3)] for i in ids],
        "activity_answers": sum(raw[i][outside] not in (None, "") for i in ids),
        "institution": " / ".join(sorted(map(str, places))),
        "downloaded": when.group(1) if when else "date unknown",
    }


# ---------- scoring ----------

def ordered(x, labels):
    x = x[~np.isnan(x)]
    groups = merge_ordered([int((x == i + 1).sum()) for i in range(len(labels))], labels)
    return [{"label": g["label"], **share(g["count"], len(x))} for g in groups]


def high_share(x):
    x = x[~np.isnan(x)]
    return share(top_two([int((x == k).sum()) for k in range(1, 6)]), len(x))


def score(d, resamples=40):
    col, n = d["col"], d["n"]
    gse = np.column_stack([col[c] for c in GSE])
    vals = np.column_stack([col[c] for c in VALUES])
    total = gse.sum(1)
    a = float(alpha(gse))

    top = [sum(v in row for row in d["top3"]) for v in VALUES]
    picked = np.column_stack([np.nan_to_num(col[m]) for m in MOTIVES])
    answered = int((picked.sum(1) > 0).sum())

    traits = []
    for name, (rev, direct) in TRAITS.items():
        x, y = 6 - col[BFI[rev - 1]], col[BFI[direct - 1]]
        ok = ~np.isnan(x) & ~np.isnan(y)
        traits.append({"trait": name, "r": round(float(np.corrcoef(x[ok], y[ok])[0, 1]), 2)})
    weak = sum(t["r"] < 0.3 for t in traits)

    activity = np.column_stack([col[c] for c in ACTIVITIES])
    false_zero = d["activity_answers"] == 0 and np.nansum(activity) == 0 and \
        not np.isnan(activity).all()
    same_values = int((np.nanmax(vals, 1) == np.nanmin(vals, 1)).sum())
    same_gse = int((gse.max(1) == gse.min(1)).sum())
    low = low_wellbeing(*(int((col["OB-62"] == k).sum()) for k in (1, 2)))

    # value priorities relative to each student's own average rating
    features = np.column_stack([total, col["OB-62"], col["OB-63"],
                                vals - np.nanmean(vals, 1, keepdims=True)])
    clusters = cluster_check(features, resamples)
    best = max(clusters, key=lambda r: r["stability"])
    segments_ok = n >= 300 and best["stability"] >= 0.75 and \
        best["separation"] - best["shuffled"] >= 0.05

    return {
        "label": f'{d["institution"]} · {d["downloaded"]}',
        "institution": d["institution"], "downloaded": d["downloaded"], "n": n,
        "wellbeing": {**mean_ci(col["OB-62"]), "dist": ordered(col["OB-62"], WELLBEING),
                      "low": low, "high": high_share(col["OB-62"])},
        "clarity": {**mean_ci(col["OB-63"]), "dist": ordered(col["OB-63"], CLARITY),
                    "high": high_share(col["OB-63"])},
        "selfBelief": {**mean_ci(total), "alpha": round(a, 2),
                       "items": [mean_ci(col[c]) for c in GSE]},
        "values": [{"name": VALUES[v], **mean_ci(col[v]), "top3": share(t, n)}
                   for v, t in zip(VALUES, hide_small(top, fixed_total=True))],
        "motives": {"n": answered, "items": [
            {"name": m, **share(c, answered)}
            for m, c in zip(MOTIVES, hide_small([int(c) for c in picked.sum(0)]))]},
        "quality": [
            {"name": "Export consistency", "ok": True,
             "detail": "The worded and coded tabs hold the same answers."},
            {"name": "Self-belief scale", "ok": a >= 0.7,
             "detail": f"Reliability {a:.2f}; 0.70 or more is acceptable for cohort reporting."},
            {"name": "Personality items", "ok": weak == 0,
             "detail": f"{weak} of 5 traits have paired items that do not agree well enough. "
                       "Scores are withheld." if weak else "Paired items agree."},
            {"name": "Activities", "ok": not false_zero and d["activity_answers"] == n,
             "detail": "Not answered by anyone, but exported as 0. Treated as missing."
             if false_zero else "Not reported on this dashboard."},
            {"name": "Same answer throughout", "ok": same_values + same_gse == 0,
             "detail": f"Students giving one identical answer: values {small(same_values)}, "
                       f"self-belief {small(same_gse)}. They are kept in the results."},
        ],
        "traits": traits,
        "ml": {"clusters": clusters, "best": best, "segmentsReady": bool(segments_ok)},
    }


def build(paths, resamples=40):
    seen, cohorts = {}, []
    for p in paths:
        try:
            d = load(p)
        except InputError as e:
            raise InputError(f"{Path(p).name}: {e}") from None
        for other, ids in seen.items():
            if ids & d["ids"]:
                raise InputError(
                    f"{Path(p).name} and {other} share students. Exports are cumulative, so "
                    "score only the newest one, or split it into separate cohorts.")
        seen[Path(p).name] = d["ids"]
        cohorts.append(score(d, resamples))
    labels = [c["label"] for c in cohorts]
    for i, c in enumerate(cohorts):
        if labels.count(c["label"]) > 1:
            c["label"] += f" ({labels[:i + 1].count(labels[i])})"
    return {"generated": date.today().isoformat(), "minGroup": MIN_GROUP, "cohorts": cohorts}


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("files", nargs="*", type=Path)
    ap.add_argument("--out", type=Path, default=ROOT / "app/src/data/cohorts.json")
    args = ap.parse_args()
    files = args.files or sorted(p for p in (ROOT.parent / "access").glob("*.xlsx")
                                 if not p.name.startswith("~$"))
    if not files:
        sys.exit("No .xlsx files found in ../access")
    try:
        result = build(files)
    except InputError as e:
        sys.exit(f"Stopped: {e}")
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Scored {len(files)} cohort(s), {sum(c['n'] for c in result['cohorts'])} students")


if __name__ == "__main__":
    main()
