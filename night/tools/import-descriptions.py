"""Fetch a pinned public CSV once, with no credentials or profile data."""
from hashlib import file_digest
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
import shutil
import sys

url = 'https://www.kaggle.com/api/v1/datasets/download/fronkongames/steam-games-dataset/games.csv?datasetVersionNumber=66'
expected = '7ad4cf951d25c6799cd1fc7f76a46ffbdd02e9c8cef71bfe4574ac981787ab40'
curl = shutil.which('curl')
if not curl:
    sys.exit('curl is required to download the descriptions CSV. Add it to PATH and retry.')
with TemporaryDirectory() as tmp:
    csv = Path(tmp) / 'games.csv'
    run([curl, '--fail', '--location', '--proto', '=https', '--max-time', '900',
         '--output', str(csv), url], check=True)
    with csv.open('rb') as f:
        if file_digest(f, 'sha256').hexdigest() != expected:
            raise ValueError('Unexpected CSV. Check the dataset revision before importing.')
    run([sys.executable, str(Path(__file__).with_name('build-discovery.py')), str(csv),
         '--revision', '66', '--published', '2026-12-20', '--descriptions-only'], check=True)
