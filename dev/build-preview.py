# 서버 없이 눌러볼 수 있는 한 파일짜리 미리보기 만들기: python3 dev/build-preview.py 출력경로
import re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
h = (root / 'index.html').read_text()
h = re.sub(r'<script src="https://cdn[^>]*></script>', '', h)
h = re.sub(r'\s*<link rel="(manifest|apple-touch-icon)"[^>]*>', '', h)
h = re.sub(r'<link rel="stylesheet" href="css/app.css[^>]*>', lambda m: '<style>' + (root / 'css/app.css').read_text() + '</style>', h)
def js(m):
    name = m[1]
    p = root / ('dev/demo-db.js' if name == 'db' else f'js/{name}.js')
    return '<script>' + p.read_text() + '</script>'
h = re.sub(r'<script src="js/(\w+)\.js[^"]*"></script>', js, h)
pathlib.Path(sys.argv[1]).write_text(h)
