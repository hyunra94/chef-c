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
h = h.replace('</title>', '</title>\n  <meta name="claude:search" content="냉장고 재료로 만들 수 있는 요리를 찾는 레시피 앱의 미리보기. 냉장고 재료와 유통기한, 레시피, 장보기 목록, 단계별 요리 화면과 타이머를 예시 데이터로 눌러볼 수 있다. 민트색의 모바일 앱 화면.">', 1)
pathlib.Path(sys.argv[1]).write_text(h)
