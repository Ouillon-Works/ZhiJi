"""Prepare this application's Android assets from its own checkout."""
from pathlib import Path
import re, shutil, subprocess, tempfile

root = Path(__file__).resolve().parent
project = root.parent
app = "ZhiJi"

def replace(s, old, new):
    if s.count(old) != 1:
        raise ValueError('Unexpected upstream layout: ' + old[:50])
    return s.replace(old, new, 1)


def prepare():
    output = root / app
    path = output / 'assets'
    path.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(project/'src-tauri/icons/icon.png',output/'icon.png')
    docs = project / 'docs'
    for file in docs.iterdir():
        if file.is_file() and file.suffix in ('.html','.js','.mjs','.css'):
            shutil.copyfile(file,path/file.name)
    shutil.copytree(docs/'art',path/'art',dirs_exist_ok=True)
    journal = path/'journal.mjs'
    src = journal.read_text()
    start = src.index('function download() {')
    end = src.index('\n}',start)
    src = src[:start] + """function download() {
  if (!saveAndroidBackup(original)) error('未能打开文件保存器，请重试。');""" + src[end:]
    journal.write_text("import { saveAndroidBackup } from './android-bridge.mjs';\n" + src)
    settings = path/'settings.mjs'
    src = settings.read_text()
    assert "redirect: 'error'" in src and "credentials: 'omit'" in src
    src = replace(src, '    const res = await fetch(config.endpoint, {', '''    await authorize(config.endpoint, controller.signal);
    controller.signal.throwIfAborted();
    const res = await fetch(config.endpoint, {''')
    src = replace(src, '    clearTimeout(timer);', '    clearAuthorization();\n    clearTimeout(timer);')
    settings.write_text("import { authorize, clearAuthorization } from './android-bridge.mjs';\n" + src)
    shutil.copyfile(root/'android-bridge.mjs',path/'android-bridge.mjs')
    html=(path/'index.html').read_text()
    assert "frame-src 'none'" in html and "script-src 'self'" in html
    html=re.sub(r'viewport-fit\s*=\s*cover', 'viewport-fit=contain', html)
    (path/'index.html').write_text(html)
    print(app, len(html.encode()),'bytes')

if __name__ == '__main__':
    prepare()
