"""Refresh the local public popularity snapshot; normal builds stay offline."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
import json
from pathlib import Path
import re
from urllib.parse import quote, urlparse
from urllib.error import HTTPError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / 'contest/public/site.json'
OUTPUT = ROOT / 'contest/src/popularity.snapshot.json'


def get_json(url):
    request = Request(url, headers={'User-Agent': 'Soup-landing-popularity/1.0', 'Accept': 'application/json'})
    with urlopen(request, timeout=25) as response:
        return json.load(response), response.headers


def package_from_url(url):
    parsed = urlparse(url)
    match = re.fullmatch(r'/project/([a-zA-Z0-9._-]+)/?', parsed.path)
    return re.sub(r'[-_.]+', '-', match.group(1)).lower() if parsed.scheme == 'https' and parsed.hostname == 'pypi.org' and match else None


def repo_from_url(url):
    parsed = urlparse(url)
    match = re.fullmatch(r'/([a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+)/?', parsed.path)
    return match.group(1).removesuffix('.git') if parsed.scheme == 'https' and parsed.hostname == 'github.com' and match else None


def fetch_downloads(package):
    base = f'https://pypistats.org/api/packages/{quote(package,safe="")}'
    data, _ = get_json(base + '/overall?mirrors=false')
    recent, _ = get_json(base + '/recent')
    points = []
    for record in data['data']:
        if record['category'] != 'without_mirrors':
            continue
        day = date.fromisoformat(record['date']).isoformat()
        count = record['downloads']
        assert type(count) is int and count >= 0
        points.append({'date': day, 'downloads': count})
    points.sort(key=lambda x: x['date'])
    assert points and len({p['date'] for p in points}) == len(points)
    return {'url': f'https://pypi.org/project/{package}/', 'source': f'https://pypistats.org/packages/{package}', 'points': points,
            'weekly': recent['data']['last_week'], 'monthly': recent['data']['last_month']}


def fetch_repository(repo):
    url = f'https://api.github.com/repos/{repo}'
    info, _ = get_json(url)
    result = {'url': info['html_url'], 'source': url, 'stars': info['stargazers_count'], 'forks': info['forks_count']}
    try:
        contributors, headers = get_json(url + '/contributors?per_page=1&anon=true')
        links = headers.get('Link', '')
        match = re.search(r'<[^>]*[?&]page=(\d+)[^>]*>;\s*rel="last"', links)
        if match:
            result['contributors'] = int(match.group(1))
        elif 'rel="next"' not in links:
            result['contributors'] = len(contributors)
    except Exception as error:
        print(f'{repo}: contributor count unavailable ({type(error).__name__}); using stars and forks')
    return result


def main():
    data = json.loads(SITE.read_text())
    links = [link for project in data['projects'] for link in (project.get('links') or [])]
    packages = sorted({package_from_url(link.get('url', '')) for link in links if link.get('kind') == 'download'} - {None})
    repos = sorted({repo_from_url(link.get('url', '')) for link in links if link.get('kind') == 'github'} - {None}, key=str.lower)
    with ThreadPoolExecutor(max_workers=4) as pool:
        downloads_future = [pool.submit(fetch_downloads, package) for package in packages]
        repos_future = [pool.submit(fetch_repository, repo) for repo in repos]
        downloads = [future.result() for future in downloads_future]
        repositories = [future.result() for future in repos_future]
    snapshot = {'retrievedAt': datetime.now(timezone.utc).isoformat(), 'downloads': downloads, 'repositories': repositories}
    temporary = OUTPUT.with_suffix('.tmp')
    temporary.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + '\n')
    temporary.replace(OUTPUT)
    for item in downloads:
        print(item['url'], sum(point['downloads'] for point in item['points']), 'downloads in', len(item['points']), 'recorded days')
    for item in repositories:
        print(item['url'], item['stars'], 'stars,', item.get('contributors', 'unknown'), 'contributors')
    print('Saved', OUTPUT)


if __name__ == '__main__':
    try:
        main()
    except HTTPError as error:
        raise SystemExit(f'Popularity source returned HTTP {error.code}. The previous local snapshot was not changed; try again later.') from None
