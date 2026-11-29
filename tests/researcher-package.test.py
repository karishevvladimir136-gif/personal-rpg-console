"""Developer-only package regression tests; Python is not needed to run a kit."""
import hashlib
import importlib.util
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
import zipfile

BUILDER = Path(__file__).resolve().parents[1] / 'scripts/package-researcher.py'
spec = importlib.util.spec_from_file_location('builder', BUILDER)
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


class PackageTest(unittest.TestCase):
    def test_committed_export_manifest_and_exclusions(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp) / 'source'
            root.mkdir()
            for name in builder.SOURCES:
                path = root / name
                if name in {'src', 'scripts', 'tests', 'test-fixtures', 'supabase/migrations',
                            'docs/campaigns', 'docs/stages', 'docs/researcher-guide'}:
                    path = path / 'fixture.txt'
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text('committed\n')
            (root / 'package.json').write_text(json.dumps({'name': 'fixture', 'scripts': {'dev': 'owner-app'}}))
            shutil.copyfile(BUILDER, root / 'scripts/package-researcher.py')
            def git(*args):
                return subprocess.check_output(['git', *args], cwd=root, stderr=subprocess.DEVNULL).decode().strip()
            git('init'); git('add', '.')
            git('-c', 'user.name=Package test', '-c', 'user.email=test@example.invalid', 'commit', '-m', 'fixture')
            commit = git('rev-parse', 'HEAD')
            (root / '.env.local').write_text('DO_NOT_PACKAGE=local-only')
            (root / 'README.md').write_text('uncommitted change')
            extra = root / 'docs/runs/not-selected.json'; extra.write_text('not part of the handoff')
            output = Path(temp) / 'kit.zip'
            command = ['python3', str(root / 'scripts/package-researcher.py'), '--output', str(output)]
            subprocess.run(command, check=True, capture_output=True)
            with zipfile.ZipFile(output) as z:
                files = {n.removeprefix('AI_DM_Researcher_Kit/'): z.read(n) for n in z.namelist()}
            self.assertNotIn('.env.local', files)
            self.assertNotIn('docs/runs/not-selected.json', files)
            self.assertEqual(files['README.md'], b'committed\n')
            self.assertEqual(files['docs/researcher-guide/APP_README.md'], b'committed\n')
            self.assertNotIn('dev', json.loads(files['package.json'])['scripts'])
            self.assertEqual(json.loads(files['docs/researcher-guide/APP_PACKAGE.json'])['scripts']['dev'], 'owner-app')
            manifest = json.loads(files.pop('PACKAGE_MANIFEST.json'))
            self.assertEqual(manifest['sourceCommit'], commit)
            self.assertEqual(set(files), set(manifest['files']))
            for name, data in files.items():
                self.assertEqual(manifest['files'][name], {'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()})
            before = output.read_bytes()
            self.assertNotEqual(subprocess.run(command, capture_output=True).returncode, 0)
            self.assertEqual(output.read_bytes(), before)

            target = Path(temp) / 'outside'; target.write_text('private local bytes')
            (root / 'src/escape').symlink_to(target)
            git('add', 'src/escape')
            git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-m', 'symlink')
            refused = subprocess.run(command[:-1] + [str(Path(temp) / 'refused.zip')], capture_output=True)
            self.assertNotEqual(refused.returncode, 0)
            self.assertIn(b'Unsupported archive entry', refused.stderr)
            self.assertFalse((Path(temp) / 'refused.zip').exists())


if __name__ == '__main__':
    unittest.main()
