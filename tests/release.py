"""Verify a built or downloaded Bellwild page using only the standard library."""
import base64
from html.parser import HTMLParser
from pathlib import Path
import re
import sys


class PageInfo(HTMLParser):
    def __init__(self):
        super().__init__()
        self.language = None
        self.metadata = {}

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == 'html':
            self.language = values.get('lang')
        if tag == 'meta':
            key = values.get('property') or values.get('name')
            if key:
                self.metadata[key] = values.get('content')


def verify(path):
    html = path.read_text(encoding='utf-8')
    page = PageInfo()
    page.feed(html)
    assert page.language == 'en'
    assert page.metadata['og:locale'] == 'en_US'
    assert page.metadata['og:title'] == 'Bellwild · The Eight Wardens'
    assert page.metadata['description'] == page.metadata['og:description']
    assert page.metadata['description'].startswith('Explore eight regions')
    assert not re.search(r'[\u0900-\u097f]', html), 'Unexpected Devanagari text in release'
    assets = Path(__file__).resolve().parents[1] / 'web' / 'audio'
    for key, name in [('bossMusic', 'bell-hermit.mp3'), ('swordImpact', 'sword-hit.wav')]:
        match = re.search(rf"const {key}='([^']+)';", html)
        assert match, f'Missing embedded {name}'
        assert base64.b64decode(match[1], validate=True) == (assets / name).read_bytes(), name
    print(f'{path} passed the English metadata and embedded audio checks.')


if __name__ == '__main__':
    verify(Path(sys.argv[1] if len(sys.argv) > 1 else 'build/index.html'))
