"""Stage the shared compiled application in strict schema mode, then archive it."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
from shutil import copytree, rmtree
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
client = root / 'dist' / 'client'
folder = root / 'dist' / 'submission'
archive = root / 'dist.zip'

parser = ArgumentParser(description=__doc__)
mode = parser.add_mutually_exclusive_group(required=True)
mode.add_argument('--stage-only', action='store_true')
mode.add_argument('--archive-only', action='store_true')
args = parser.parse_args()

original = (root / 'contest' / 'public' / 'site.json').read_bytes()
assert sha256(original).hexdigest() == '92e92947bbb25287078056efe1f70ce3189ddaf14440d6ccfba26d35ec795e7a', 'Original JSON changed'

if args.stage_only:
    assert (client / 'index.html').is_file() and (client / 'site.json').is_file()
    # Delete only the generated staging directory; leave the compiled site intact.
    if folder.exists():
        rmtree(folder)
    copytree(client, folder)
    (folder / 'site.json').write_bytes(original)
    html = (client / 'index.html').read_bytes()
    expanded_marker = b'data-catalogue-mode="expanded"'
    strict_marker = b'data-catalogue-mode="strict"'
    assert html.count(expanded_marker) == 1, 'Missing expanded schema marker'
    (folder / 'index.html').write_bytes(html.replace(expanded_marker, strict_marker, 1))
    staged = {p.relative_to(folder) for p in folder.rglob('*') if p.is_file()}
    compiled = {p.relative_to(client) for p in client.rglob('*') if p.is_file()}
    assert staged == compiled, 'Staging file set differs'
    for rel in staged - {Path('site.json'), Path('index.html')}:
        assert (folder / rel).read_bytes() == (client / rel).read_bytes(), f'Staging changed {rel}'
    print(f'{folder}: {len(staged)} files; original site.json and strict HTML marker')

if args.archive_only:
    assert (folder / 'index.html').is_file() and (folder / 'site.json').read_bytes() == original
    assert b'data-catalogue-mode="strict"' in (folder / 'index.html').read_bytes()
    paths = {p.relative_to(folder).as_posix(): p for p in folder.rglob('*') if p.is_file()}
    # Release bytes should not depend on checkout time or source file permissions.
    with NamedTemporaryFile(dir=archive.parent, suffix='.zip', delete=False) as temp:
        candidate = Path(temp.name)
    try:
        with ZipFile(candidate, 'w') as zipped:
            for name in sorted(paths):
                entry = ZipInfo(name)
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                zipped.writestr(entry, paths[name].read_bytes(), compress_type=ZIP_DEFLATED)
        with ZipFile(candidate) as zipped:
            assert set(zipped.namelist()) == set(paths)
            assert 'index.html' in zipped.namelist()
            assert zipped.read('site.json') == original
            assert zipped.testzip() is None
        candidate.chmod(0o644)
        candidate.replace(archive)
    finally:
        candidate.unlink(missing_ok=True)
    print(f'{archive}: {archive.stat().st_size:,} bytes')
