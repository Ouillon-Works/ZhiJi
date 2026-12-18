from datetime import date
import unittest
from tools.research import report, TOPICS


class ReadingList(unittest.TestCase):
    def test_public_search_only_with_bounded_unique_results(self):
        queries = []
        row = dict(
            pmid="1001",
            title="Title ` [url](test)\n# Topic",
            source="MED",
            pubType="systematic review",
            firstPublicationDate="2026-11-17",
        )

        def fetch(query, start, end):
            queries.append(query)
            self.assertEqual((end - start).days, 89)
            return [
                row,
                row,
                dict(row, pmid="1002", title="retracted paper"),
                dict(row, pmid="1003", pubType="article"),
                dict(row, pmid="abc"),
                dict(row, pmid="1004", firstPublicationDate="2024-01-01"),
            ]

        text = report(date(2026, 12, 18), fetch)
        self.assertEqual(queries, list(TOPICS.values()))
        self.assertEqual(text.count("PMID"), 1)
        self.assertIn("`Title ’ [url](test) # Topic`", text)
        self.assertNotIn("1002", text)
        self.assertIn("1001/", text)
