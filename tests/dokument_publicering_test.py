"""Run the actual publication shell against temporary local Git repositories.

Only synthetic test files are written. No GitHub remote or Pages API is used.
Checks file scope, concurrent data updates and refusal after source-code changes.
"""
import os
import subprocess
import tempfile
import textwrap
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
workflow = (ROOT / '.github/workflows/webbdata-dokument.yml').read_text()
publication = textwrap.dedent(workflow.split('      - name: Spara validerade data och källversioner\n')[1]
    .split('        run: |\n')[1].split('\n      - name: ')[0])


def git(directory, *arguments):
    return subprocess.check_output(['git', '-C', str(directory), *arguments], text=True,
                                   stderr=subprocess.PIPE).strip()


class Publication(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        base = Path(self.temporary.name)
        self.remote = base / 'remote.git'
        self.writer = base / 'writer'
        self.other = base / 'other'
        self.environment = dict(os.environ, VALDA='3.4/5', KALLA='prv')
        git(base, 'init', '--bare', '--initial-branch=main', str(self.remote))
        git(base, 'clone', str(self.remote), str(self.writer))
        git(self.writer, 'config', 'user.name', 'Syntetiskt publiceringsprov')
        git(self.writer, 'config', 'user.email', 'test@example.invalid')
        for name in ['3.4/5/data.json', '3.4/5/data.csv', '.github/kallstatus/prv.json',
                     'scripts/uppdatera_dokumentdata.py']:
            file = self.writer / name
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_text('Syntetiskt ursprungsvärde\n')
        git(self.writer, 'add', '.')
        git(self.writer, 'commit', '-m', 'Synthetic baseline')
        git(self.writer, 'push', 'origin', 'HEAD:main')
        git(base, 'clone', str(self.remote), str(self.other))
        git(self.other, 'config', 'user.name', 'Syntetiskt samtidighetsprov')
        git(self.other, 'config', 'user.email', 'test@example.invalid')

    def tearDown(self):
        self.temporary.cleanup()

    def prepare_data(self):
        for name in ['3.4/5/data.json', '3.4/5/data.csv', '.github/kallstatus/prv.json']:
            (self.writer / name).write_text('Syntetiskt nytt validerat värde\n')
        (self.writer / 'unrelated.txt').write_text('Syntetisk orelaterad fil, får inte publiceras\n')

    def run_publication(self):
        return subprocess.run(['bash', '-e', '-o', 'pipefail', '-c', publication],
                              cwd=self.writer, env=self.environment, capture_output=True, text=True)

    def change_main(self, name):
        file = self.other / name
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text('Syntetisk samtidig ändring\n')
        git(self.other, 'add', name)
        git(self.other, 'commit', '-m', 'Synthetic concurrent change')
        git(self.other, 'push', 'origin', 'HEAD:main')

    def test_only_selected_data_and_source_state_are_published(self):
        before = git(self.remote, 'rev-parse', 'main')
        self.prepare_data()
        result = self.run_publication()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        changed = set(git(self.remote, 'diff', '--name-only', before, 'main').splitlines())
        self.assertEqual(changed, {'3.4/5/data.json', '3.4/5/data.csv', '.github/kallstatus/prv.json'})
        self.assertNotIn('unrelated.txt', git(self.remote, 'ls-tree', '-r', '--name-only', 'main'))

    def test_concurrent_other_source_data_are_preserved(self):
        self.prepare_data()
        self.change_main('4.3/2/data.json')
        result = self.run_publication()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(git(self.remote, 'show', 'main:4.3/2/data.json'), 'Syntetisk samtidig ändring')
        self.assertEqual(git(self.remote, 'show', 'main:3.4/5/data.json'), 'Syntetiskt nytt validerat värde')

    def test_changed_source_code_aborts_before_remote_data_update(self):
        self.prepare_data()
        self.change_main('scripts/uppdatera_dokumentdata.py')
        before = git(self.remote, 'rev-parse', 'main')
        result = self.run_publication()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('Källkod eller urval ändrades', result.stdout)
        self.assertEqual(git(self.remote, 'rev-parse', 'main'), before)
        self.assertEqual(git(self.remote, 'show', 'main:3.4/5/data.json'), 'Syntetiskt ursprungsvärde')


if __name__ == '__main__':
    unittest.main()
