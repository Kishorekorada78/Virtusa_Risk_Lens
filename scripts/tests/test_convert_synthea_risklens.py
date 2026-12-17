import sys
import unittest
from datetime import date, datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from convert_synthea_risklens import age_band, a1c_category, disease_tags, history_counts, timestamp


class ConversionTests(unittest.TestCase):
    def test_timestamps_and_age(self):
        self.assertEqual(timestamp('2020-01-01T01:00:00+01:00'), datetime(2020, 1, 1))
        self.assertEqual(timestamp('2020-01-01'), datetime(2020, 1, 1))
        self.assertEqual(age_band(date(2000, 6, 1), date(2020, 5, 31)), '[10-20)')
        self.assertIsNone(age_band(date(1900, 1, 1), date(2020, 1, 1)))

    def test_disease_and_a1c_categories(self):
        self.assertEqual(disease_tags('44054006', 'Type 2 diabetes mellitus'), {'type2'})
        self.assertEqual(disease_tags('59621000', 'Hypertension'), {'hypertension'})
        self.assertEqual(disease_tags('46635009', 'Type 1 diabetes mellitus'), {'type1'})
        self.assertEqual([a1c_category(x) for x in ('7', '7.1', '8', '8.1', 'unknown')],
                         ['Norm', '>7', '>7', '>8', None])

    def test_history_excludes_current_and_future_visits(self):
        start = datetime(2020, 1, 1)
        visits = [{'start': datetime(2019, 1, 1), 'kind': 'inpatient'},
                  {'start': datetime(2019, 12, 31), 'kind': 'wellness'},
                  {'start': start, 'kind': 'inpatient'},
                  {'start': datetime(2020, 2, 1), 'kind': 'emergency'}]
        self.assertEqual(dict(history_counts(visits, start)), {'inpatient': 1, 'outpatient': 1})


if __name__ == '__main__':
    unittest.main()
