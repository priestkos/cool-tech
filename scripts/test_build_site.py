import json, os, shutil, subprocess, tempfile, unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]

def install_debian_profile_bash_wrapper(bin_dir: Path) -> None:
    """Wrap bash so -lc runs after a PATH reset like Debian /etc/profile."""
    real = shutil.which('bash') or '/usr/bin/bash'
    wrapper = bin_dir / 'bash'
    wrapper.write_text(
        '#!/bin/bash\n'
        f'REAL_BASH={json.dumps(real)}\n'
        'if [ "$1" = "-lc" ]; then\n'
        '  cmd=$2\n'
        '  shift 2\n'
        '  wrapped="PATH=/usr/local/bin:/usr/bin:/bin; export PATH; ${cmd}"\n'
        '  exec "$REAL_BASH" -lc "$wrapped" "$@"\n'
        'fi\n'
        'exec "$REAL_BASH" "$@"\n'
    )
    wrapper.chmod(0o755)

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

    def test_base_flag_follows_build_script_shape(self):
        for simulate_debian_profile in (False, True):
          with self.subTest(simulate_debian_profile=simulate_debian_profile):
            self._test_base_flag_follows_build_script_shape(simulate_debian_profile)

    def _test_base_flag_follows_build_script_shape(self, simulate_debian_profile):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root/'scripts').mkdir(); (root/'apps').mkdir(); (root/'bin').mkdir()
            (root/'scripts/build-site.sh').write_bytes((ROOT/'scripts/build-site.sh').read_bytes().replace(b'\r\n', b'\n'))
            shutil.copy(ROOT/'scripts/publish-site.py', root/'scripts/publish-site.py')
            shutil.copy(ROOT/'scripts/make-index.mjs', root/'scripts/make-index.mjs')
            scripts = {
                'plain': 'tsc -b && vite build',
                'custom-tail': 'tsc -p vendor/upstream/tsconfig.json && vite build',
                'custom-post': 'true && vite build && true',
                'static-next': 'next build',
            }
            for slug, build in scripts.items():
                app = root/'apps'/slug
                app.mkdir()
                (app/'package.json').write_text(json.dumps({'scripts': {'build': build}}))
            trace = root/'trace.tsv'
            (root/'bin/bun').write_text(
                '#!/bin/sh\n'
                'slug=$(basename "$PWD")\n'
                'printf \'%s\\t%s\\n\' "$slug" "$*" >> "$BUILD_TRACE"\n'
                '[ "$1" = install ] && exit 0\n'
                'mkdir -p dist\n'
                'printf fresh > dist/index.html\n'
            )
            vite_shim = (
                '#!/bin/sh\n'
                'slug=$(basename "$PWD")\n'
                'printf \'%s\\tvite %s\\n\' "$slug" "$*" >> "$BUILD_TRACE"\n'
                'mkdir -p dist\n'
                'printf fresh > dist/index.html\n'
            )
            (root/'bin/vite').write_text(vite_shim)
            root_vite = root/'node_modules/.bin'
            root_vite.mkdir(parents=True)
            (root_vite/'vite').write_text(vite_shim)
            (root/'bin/bun').chmod(0o755)
            (root/'bin/vite').chmod(0o755)
            (root_vite/'vite').chmod(0o755)
            if simulate_debian_profile:
                install_debian_profile_bash_wrapper(root/'bin')
            out = root/'site-dist'
            env = {**os.environ, 'PATH': str(root/'bin')+':'+os.environ['PATH'], 'BUILD_TRACE': str(trace)}
            result = subprocess.run(
                ['bash', str(root/'scripts/build-site.sh'), str(out)],
                env=env, capture_output=True, text=True,
            )
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            by_slug = {}
            for line in trace.read_text().splitlines():
                slug, argv = line.split('\t', 1)
                by_slug.setdefault(slug, []).append(argv)
            def builds(slug):
                return [argv for argv in by_slug[slug] if argv != 'install']
            self.assertEqual(builds('plain'), ['run build -- --base=/apps/plain/'])
            self.assertEqual(builds('custom-tail'), ['run build -- --base=/apps/custom-tail/'])
            self.assertEqual(builds('custom-post'), ['vite build --base=/apps/custom-post/'])
            self.assertEqual(builds('static-next'), ['run build'])
            for slug in scripts:
                self.assertEqual((out/'apps'/slug/'index.html').read_text(), 'fresh')

    def test_injected_vite_build_prepends_local_bins(self):
        """Custom `vite build &&` scripts run under bash -lc, which does not
        inherit an app's node_modules/.bin unless build-site prepends it.
        """
        for simulate_debian_profile in (False, True):
          with self.subTest(simulate_debian_profile=simulate_debian_profile):
            self._test_injected_vite_build_prepends_local_bins(simulate_debian_profile)

    def _test_injected_vite_build_prepends_local_bins(self, simulate_debian_profile):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root/'scripts').mkdir(); (root/'apps').mkdir(); (root/'bin').mkdir()
            (root/'scripts/build-site.sh').write_bytes((ROOT/'scripts/build-site.sh').read_bytes().replace(b'\r\n', b'\n'))
            shutil.copy(ROOT/'scripts/publish-site.py', root/'scripts/publish-site.py')
            shutil.copy(ROOT/'scripts/make-index.mjs', root/'scripts/make-index.mjs')
            scripts = {
                'app-bin': 'true && vite build && true',
                'root-bin': 'true && vite build && true',
                'app-wins': 'true && vite build && true',
            }
            for slug, build in scripts.items():
                app = root/'apps'/slug
                app.mkdir()
                (app/'package.json').write_text(json.dumps({'scripts': {'build': build}}))
            who = root/'who.tsv'

            def vite_bin(which):
                return (
                    '#!/bin/sh\n'
                    'printf \'%s\\t%s\\n\' "$(basename "$PWD")" ' + which + ' >> "$VITE_WHO"\n'
                    'mkdir -p dist\n'
                    'printf fresh > dist/index.html\n'
                )

            app_vite = root/'apps/app-bin/node_modules/.bin'
            app_vite.mkdir(parents=True)
            (app_vite/'vite').write_text(vite_bin('app'))
            (app_vite/'vite').chmod(0o755)
            root_vite = root/'node_modules/.bin'
            root_vite.mkdir(parents=True)
            (root_vite/'vite').write_text(vite_bin('root'))
            (root_vite/'vite').chmod(0o755)
            both_app = root/'apps/app-wins/node_modules/.bin'
            both_app.mkdir(parents=True)
            (both_app/'vite').write_text(vite_bin('app'))
            (both_app/'vite').chmod(0o755)
            # root-bin has no app-local bin; app-wins must prefer its own over the root bin.
            (root/'bin/bun').write_text(
                '#!/bin/sh\n'
                '[ "$1" = install ] && exit 0\n'
                'echo "bun should not build $PWD" >&2\n'
                'exit 1\n'
            )
            (root/'bin/bun').chmod(0o755)
            if simulate_debian_profile:
                install_debian_profile_bash_wrapper(root/'bin')
            out = root/'site-dist'
            env = {
                **os.environ,
                'PATH': str(root/'bin')+':'+os.environ['PATH'],
                'VITE_WHO': str(who),
            }
            result = subprocess.run(
                ['bash', str(root/'scripts/build-site.sh'), str(out)],
                env=env, capture_output=True, text=True,
            )
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            seen = {}
            for line in who.read_text().splitlines():
                slug, which = line.split('\t')
                seen.setdefault(slug, []).append(which)
            self.assertEqual(seen['app-bin'], ['app'])
            self.assertEqual(seen['root-bin'], ['root'])
            self.assertEqual(seen['app-wins'], ['app'])
            for slug in scripts:
                self.assertEqual((out/'apps'/slug/'index.html').read_text(), 'fresh')

class AppBasePathTest(unittest.TestCase):
    def test_no_root_absolute_public_paths_in_sources(self):
        r = subprocess.run(
            ['node', '--test', str(ROOT / 'scripts/check-app-base-paths.test.mjs')],
            cwd=ROOT,
            capture_output=True,
            text=True,
        )
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

if __name__ == '__main__': unittest.main()
