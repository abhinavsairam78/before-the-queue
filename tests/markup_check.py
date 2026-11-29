from collections import Counter
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class Inspector(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.references = []
        self.assets = []
        self.buttons_without_type = []

    def handle_starttag(self, tag, attrs):
        data = dict(attrs)
        if 'id' in data:
            self.ids.append(data['id'])
        if data.get('href', '').startswith('#'):
            self.references.append(data['href'][1:])
        if tag == 'label' and 'for' in data:
            self.references.append(data['for'])
        if 'aria-labelledby' in data:
            self.references.extend(data['aria-labelledby'].split())
        if tag == 'script' and 'src' in data:
            self.assets.append(data['src'])
        if tag == 'link' and data.get('rel') == 'stylesheet':
            self.assets.append(data['href'])
        if tag == 'button' and 'type' not in data:
            self.buttons_without_type.append(data.get('id', 'unnamed'))


inspector = Inspector()
inspector.feed((ROOT / 'index.html').read_text(encoding='utf-8'))
duplicates = [key for key, count in Counter(inspector.ids).items() if count > 1]
missing_references = [key for key in inspector.references if key and key not in inspector.ids]
missing_assets = [key for key in inspector.assets if not (ROOT / key).exists()]
assert not duplicates, f'Duplicate IDs: {duplicates}'
assert not missing_references, f'Broken references: {missing_references}'
assert not missing_assets, f'Missing assets: {missing_assets}'
assert not inspector.buttons_without_type, f'Buttons without type: {inspector.buttons_without_type}'

css = (ROOT / 'styles.css').read_text(encoding='utf-8')
assert css.count('{') == css.count('}'), 'Unbalanced CSS braces'
assert '@media (max-width: 700px)' in css, 'Mobile layout missing'
assert 'prefers-reduced-motion' in css, 'Reduced motion style missing'
print('PASS: unique IDs, references, assets, button types, responsive CSS')
