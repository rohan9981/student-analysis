"""Tests use made-up students only."""
import json
import random
import tempfile
import unittest
from pathlib import Path

import openpyxl

import score as s


def workbook(path, first_id=900001, n=40, seed=1, break_code=False, repeat_id=False):
    rnd = random.Random(seed)
    raw = [["Student ID", "Programme"] + [f"q{i}" for i in range(30)] +
           ["Top", "Outside my course, I…", "Overall, I’d say I’m…"]]
    head = ["Student ID"] + s.BFI + s.GSE + list(s.VALUES) + ["Top 1", "Top 2", "Top 3"] + \
        s.ACTIVITIES + ["OB-62", "OB-63"] + s.MOTIVES + ["Institution"]
    coded = [head]
    for i in range(n):
        sid = first_id + (0 if repeat_id else i)
        b = [rnd.randint(1, 5) for _ in s.BFI]
        g = [rnd.randint(1, 4) for _ in s.GSE]
        v = [rnd.randint(1, 5) for _ in s.VALUES]
        w = rnd.randint(1, 5)
        raw.append([sid, None] + [s.AGREE[x - 1] for x in b] + [s.TRUE4[x - 1] for x in g] +
                   [str(x) for x in v] + ["", None, s.WELLBEING[w - 1]])
        if break_code and i == 0:
            b[0] = b[0] % 5 + 1
        coded.append([sid] + b + g + v + rnd.sample(list(s.VALUES), 3) +
                     [0] * len(s.ACTIVITIES) + [w, rnd.randint(1, 5)] +
                     [rnd.randint(0, 1) for _ in s.MOTIVES] + ["Test College"])
    book = openpyxl.Workbook()
    book.active.title = "Raw answers"
    for r in raw:
        book["Raw answers"].append(r)
    sheet = book.create_sheet("Responses")
    for r in coded:
        sheet.append(r)
    book.create_sheet("Notes").append(["Downloaded: 01 Jan 2026, 10:00 IST"])
    book.save(path)
    return path


class Privacy(unittest.TestCase):
    def test_small_groups_are_merged(self):
        for counts in ([4, 3, 27, 20, 51], [50, 40, 3], [2, 3, 4], [10, 10], [0, 0, 30, 1]):
            got = s.merge_ordered(counts, [str(i) for i in range(len(counts))])
            self.assertEqual(sum(g["count"] for g in got), sum(counts))
            if sum(counts) >= s.MIN_GROUP:
                self.assertTrue(all(g["count"] >= s.MIN_GROUP for g in got), got)

    def test_single_gap_cannot_be_subtracted(self):
        self.assertEqual(s.hide_small([30, 5, 12], fixed_total=True), [30, None, None])
        self.assertEqual(s.hide_small([30, 5, 12]), [30, None, 12])

    def test_low_wellbeing_never_reveals_a_small_part(self):
        self.assertEqual(s.low_wellbeing(4, 3), "fewer than 10")
        self.assertEqual(s.low_wellbeing(15, 3), "10 or more")
        self.assertEqual(s.low_wellbeing(15, 12), "27")

    def test_top_two_never_splits_a_merged_group(self):
        self.assertEqual(s.top_two([4, 3, 27, 20, 51]), 71)
        self.assertIsNone(s.top_two([20, 20, 5, 8, 50]))   # 3 and 4 are merged
        self.assertIsNone(s.top_two([1, 2, 3, 40, 50]))    # too few on the low side
        self.assertIsNone(s.top_two([20, 20, 20, 4, 3]))   # too few on the high side
        self.assertEqual(s.top_two([20, 20, 20, 12, 3]), 15)  # small top answer joins 4

    def test_output_has_no_ids_or_small_counts(self):
        with tempfile.TemporaryDirectory() as t:
            out = s.build([workbook(Path(t) / "a.xlsx")], resamples=2)
        self.assertNotIn("9000", json.dumps(out))

        def walk(x):
            if isinstance(x, dict):
                if isinstance(x.get("count"), int):
                    self.assertGreaterEqual(x["count"], s.MIN_GROUP)
                for v in x.values():
                    walk(v)
            elif isinstance(x, list):
                for v in x:
                    walk(v)
        walk(out)


class Inputs(unittest.TestCase):
    def fails(self, text, **kw):
        with tempfile.TemporaryDirectory() as t:
            with self.assertRaisesRegex(s.InputError, text):
                s.build([workbook(Path(t) / "a.xlsx", **kw)], resamples=1)

    def test_mismatched_tabs(self):
        self.fails("disagree", break_code=True)

    def test_repeated_ids(self):
        self.fails("repeated", repeat_id=True)

    def test_too_few_students(self):
        self.fails("too few", n=9)

    def test_overlap_rejected_and_separate_cohorts_accepted(self):
        with tempfile.TemporaryDirectory() as t:
            a = workbook(Path(t) / "a.xlsx")
            b = workbook(Path(t) / "b.xlsx", first_id=900020)
            c = workbook(Path(t) / "c.xlsx", first_id=910000, seed=2)
            with self.assertRaisesRegex(s.InputError, "share students"):
                s.build([a, b], resamples=1)
            labels = [x["label"] for x in s.build([a, c], resamples=1)["cohorts"]]
            self.assertEqual(len(set(labels)), 2)


class Scoring(unittest.TestCase):
    def test_false_zero_activities_flagged(self):
        with tempfile.TemporaryDirectory() as t:
            c = s.build([workbook(Path(t) / "a.xlsx")], resamples=1)["cohorts"][0]
        row = next(q for q in c["quality"] if q["name"] == "Activities")
        self.assertFalse(row["ok"])
        self.assertIn("missing", row["detail"])


if __name__ == "__main__":
    unittest.main()
