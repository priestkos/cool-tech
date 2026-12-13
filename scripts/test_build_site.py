import os, shutil, subprocess, tempfile, unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]

class SiteBuildTest(unittest.TestCase):
    def run_build(self, failure, existing=True):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root/'scripts').mkdir(); (root/'apps').mkdir(); (root/'bin').mkdir()
            (root/'scripts/build-site.sh').write_bytes((ROOT/'scripts/build-site.sh').read_bytes().replace(b'\r\n', b'\n'))
            shutil.copy(ROOT/'scripts/publish-site.py', root/'scripts/publish-site.py')
            shutil.copy(ROOT/'scripts/make-index.mjs', root/'scripts/make-index.mjs')
            for app in ('good', 'bad', 'hyperframes-studio-lite'):
                d=root/'apps'/app; d.mkdir(); (d/'package.json').write_text('{"scripts":{"build":"tsc -b && vite build"}}')
            bun=root/'bin/bun'
            bun.write_text('''#!/bin/sh
if [ "$(basename "$PWD")" = bad ]; then
  if [ "$1" = install ] && [ "$FAIL_BAD" = install ]; then exit 1; fi
  if [ "$1" != install ] && [ "$FAIL_BAD" = build ]; then exit 1; fi
  if [ "$1" != install ] && [ "$FAIL_BAD" = missing ]; then exit 0; fi
fi
[ "$1" = install ] && exit 0
mkdir -p dist
printf fresh > dist/index.html
''')
            bun.chmod(0o755)
            out=root/'site-dist'
            if existing:
                (out/'apps/bad').mkdir(parents=True); (out/'apps/bad/index.html').write_text('stale')
            env={**os.environ,'PATH':str(root/'bin')+':'+os.environ['PATH'],'FAIL_BAD':failure}
            r=subprocess.run(['bash',str(root/'scripts/build-site.sh'),str(out)],env=env,capture_output=True,text=True)
            content=out/'apps/bad/index.html'
            self.assertFalse((out/'apps/hyperframes-studio-lite').exists())
            self.assertFalse((root/'apps/hyperframes-studio-lite/dist').exists())
            return r.returncode, content.read_text() if content.exists() else None, (out/'index.html').is_file()
    def test_failure_does_not_publish_stale_or_partial_tree(self):
        for failure in ('install', 'build', 'missing'):
            with self.subTest(failure=failure):
                rc, content, index = self.run_build(failure)
                self.assertNotEqual(rc, 0)
                self.assertEqual(content, 'stale')
                self.assertFalse(index)
    def test_success_publishes_fresh_tree(self):
        for existing in (True, False):
            with self.subTest(existing=existing):
                rc, content, index = self.run_build('', existing)
                self.assertEqual((rc,content,index),(0,'fresh',True))

if __name__ == '__main__': unittest.main()
