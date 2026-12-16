"""Check the learning graph and offline package without network access."""
from collections import Counter
import re
import unittest
from html.parser import HTMLParser

from build import HOME, compile_atlas, read, reference_links, render


class Assets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.sources = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if 'src' in values or tag in ('iframe', 'object', 'embed', 'link'):
            self.sources.append((tag, values))


class GuideTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.atlas, cls.branches, cls.sections = compile_atlas()

    def test_bilingual_coverage(self):
        for key, data in self.atlas.items():
            if key == HOME:
                ids = [i for section in self.sections for i in section['ids']]
            else:
                ids = [row[0] for g in self.branches[key] for row in g['rows']]
            self.assertCountEqual(ids, data['en'].keys(), key)
            self.assertCountEqual(ids, data['zh'].keys(), key)
            for i in ids:
                en, zh = (data[lang][i]['body'] for lang in ('en', 'zh'))
                self.assertNotEqual(en, zh)
                self.assertRegex(zh, r'[一-鿿]')
                self.assertRegex(en, r'[a-zA-Z]')
                for body in (en, zh):
                    self.assertEqual(body.count(chr(96)) % 2, 0, (key, i))

    def test_connected_paths(self):
        edges = {key: {link['href'][1:] for node in path['map']['nodes']
                       for link in node.get('links', [])}
                 for key, path in self.atlas.items() if key != HOME}
        self.assertIn('python-data-analysis', edges['python'])
        for key, targets in edges.items():
            self.assertNotIn(key, targets)
            for target in targets:
                self.assertIn(key, edges[target])
        seen = set()
        queue = ['python']
        while queue:
            path = queue.pop()
            if path not in seen:
                seen.add(path)
                queue.extend(edges[path])
        self.assertEqual(seen, set(edges))

    def test_offline_file(self):
        html = render().decode('utf-8')
        assets = Assets()
        assets.feed(html)
        self.assertEqual(assets.sources, [])
        self.assertNotRegex(html, r'(?i)@import\s|\bfetch\s*\(|\bXMLHttpRequest\b')
        self.assertIn('Permission for Unmodified Reuse', html)

    def test_reference_links(self):
        index = reference_links()
        by_slug = {row["slug"]: row for row in index}
        self.assertEqual(len(index), len(by_slug))
        self.assertEqual(Counter(row["category"] for row in index),
                         {"role": 31, "skill": 62, "beginner": 4, "practice": 5})
        self.assertTrue(set(self.atlas).issubset(by_slug))
        self.assertEqual(len({row["href"] for row in index}), len(index))
        for row in index:
            self.assertTrue(row["href"].startswith("https://roadmap.sh/"))
            self.assertTrue(all(row["label"][lang].strip() for lang in ("zh", "en")))
            self.assertEqual(set(row), {"slug", "category", "href", "label"})
        self.assertEqual(by_slug["python-data-analysis"]["href"],
                         "https://roadmap.sh/python-data-analysis")
        self.assertTrue(by_slug["git-github-beginner"]["href"].endswith("?r=git-github-beginner"))

    def test_offline_privacy(self):
        html = render().decode("utf-8")
        for marker in ("receiveText(", "receiveIndex(", "学习资料/", "file://", "C:\\Users\\"):
            self.assertNotIn(marker, html)
        self.assertNotRegex(html, r"(?i)navigator\.sendBeacon|new WebSocket|document\.cookie")

    def test_readme_paths(self):
        for name in ['README.md', 'README.zh-CN.md']:
            text = read(name)
            for path, slug in re.findall(r'fde-atlas/[^#\s)]*#([\w-]+)(?:/([\w-]+))?', text):
                self.assertIn(path, self.atlas)
                if slug:
                    self.assertIn(slug, self.atlas[path]['en'])
