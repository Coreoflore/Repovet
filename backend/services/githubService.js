import { env } from '../config/env.js';
import { AppError, deadline, timeout } from '../utils/runtime.js';
import { gate } from './llm/concurrency.js';
import { cached, remember } from './githubCache.js';
import { minimize } from '../utils/redact.js';

const admit = gate(env.GITHUB_MAX_CONCURRENCY, 30, env.GITHUB_TIMEOUT_MS);
const api = 'https://api.github.com';
export function parseRepositoryUrl(value) {
  try {
    const url = new URL(value);
    const parts = url.pathname.match(/^\/([a-z0-9-]{1,39})\/([\w.-]{1,100})\/?$/i);
    if (
      !parts ||
      !['https:', 'http:'].includes(url.protocol) ||
      url.hostname !== 'github.com' ||
      url.username ||
      url.password ||
      url.port
    )
      return null;
    const repo = parts[2].replace(/\.git$/i, '');
    if (!repo || /^\.+$/.test(repo)) return null;
    return 'https://github.com/' + parts[1] + '/' + repo;
  } catch {
    return null;
  }
}
async function readBody(response, max) {
  if (Number(response.headers.get('content-length')) > max) {
    await response.body?.cancel();
    throw Error('Size limit');
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of response.body || []) {
    bytes += chunk.length;
    if (bytes > max) throw Error('Size limit');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}
async function github(path, signal, raw = false, max = 200000) {
  return admit(async () => {
    const headers = {
      'User-Agent': 'Repovet',
      Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
    };
    if (process.env.GITHUB_TOKEN) headers.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
    const response = await fetch(api + path, {
      headers,
      redirect: 'error',
      signal: deadline(env.GITHUB_TIMEOUT_MS, signal),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw Object.assign(Error('GitHub request failed'), { status: response.status });
    }
    const text = await readBody(response, max);
    return raw ? text : JSON.parse(text);
  }, signal);
}
const excluded =
  /(^|\/)(?:node_modules|dist|out|build|target|coverage|vendor|venv|__pycache__|generated|\.git|\.next|\.env[^/]*)(?:\/|$)|(?:\.lock|lock\.json|lock\.yaml|\.min\.\w+|\.map|\.pem|\.key)$/i;
const source = /\.(?:js|jsx|ts|tsx|py|go|java|rs|php|cpp|cs|c|kt|rb|swift|dart|vue|sql)$/i;
function rank(path) {
  const file = path.split('/').pop();
  if (
    /^(?:package\.json|requirements\.txt|go\.mod|Cargo\.toml|pom\.xml|pyproject\.toml|build\.gradle|composer\.json|pubspec\.yaml|Gemfile)$/i.test(
      file
    )
  )
    return 0;
  if (/^(?:server|app|main|index|manage)\./i.test(file)) return 1;
  return /\b(?:routes?|services?|controllers?|models?|tests?)\//i.test(path) ? 2 : 3;
}
export function selectFiles(tree) {
  return tree
    .filter(
      (f) =>
        f.type === 'blob' &&
        f.mode !== '120000' &&
        f.size <= 120000 &&
        f.path.length <= 220 &&
        !excluded.test(f.path) &&
        (source.test(f.path) || rank(f.path) === 0)
    )
    .sort((a, b) => rank(a.path) - rank(b.path) || a.path.length - b.path.length);
}
export async function fetchRepoMetadata(value, parent) {
  const url = parseRepositoryUrl(value);
  if (!url) throw new AppError(400, 'REPO_URL', 'Enter a valid public GitHub repository URL.');
  const path = '/repos' + new URL(url).pathname;
  const signal = deadline(env.GITHUB_TOTAL_TIMEOUT_MS, parent);
  try {
    const repo = await github(path, signal);
    if (
      repo.private !== false ||
      (repo.visibility && repo.visibility !== 'public') ||
      !repo.full_name ||
      repo.full_name.toLowerCase() !== path.slice(7).toLowerCase()
    )
      throw new AppError(400, 'REPO_PRIVATE', 'Choose a public repository.');
    const key = repo.full_name + ':' + repo.pushed_at;
    const hit = cached(key);
    if (hit) return hit;
    const partial = [];
    async function optional(label, resource, raw = false, max) {
      try {
        return await github(path + resource, signal, raw, max);
      } catch (e) {
        if (signal.aborted) throw timeout();
        if ([401, 403, 429].includes(e.status)) throw e;
        partial.push(label);
        return raw ? '' : {};
      }
    }
    const languages = await optional('languages', '/languages');
    const branch = encodeURIComponent(repo.default_branch || 'main');
    const tree = await optional('tree', '/git/trees/' + branch + '?recursive=1', false, 2_000_000);
    const files = selectFiles(Array.isArray(tree.tree) ? tree.tree : []);
    const readme = minimize((await optional('readme', '/readme', true, 160000)).slice(0, 16000));
    let remaining = 16000;
    const keyFiles = {};
    for (const file of files.slice(0, 7)) {
      if (!remaining) break;
      const resource =
        '/contents/' +
        file.path.split('/').map(encodeURIComponent).join('/') +
        '?ref=' +
        encodeURIComponent(tree.sha || repo.default_branch || 'main');
      const content = await optional('source', resource, true, 120000);
      if (!content || /[\x00\uFFFD]/.test(content)) continue;
      const text = minimize(content.slice(0, Math.min(4000, remaining)));
      keyFiles[file.path] = text;
      remaining -= text.length;
    }
    const data = {
      repository: {
        name: repo.name,
        fullName: repo.full_name,
        description: minimize(repo.description).slice(0, 500),
        defaultBranch: repo.default_branch,
        htmlUrl: url,
      },
      fileTree: files.slice(0, 150).map((f) => f.path),
      languages,
      keyFiles,
      readme,
      coverage: {
        partial: [...new Set(partial)],
        empty: repo.size === 0,
        truncated: !!tree.truncated || files.length > 150,
        inspected: Object.keys(keyFiles).length,
      },
      evidence: { hosted_on_github: true, submitted_url: url, repository_metadata_loaded: true },
    };
    if (!partial.length && repo.pushed_at) remember(key, data);
    return data;
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (signal.aborted || error.name === 'TimeoutError') throw timeout();
    if (error.status === 404)
      throw new AppError(400, 'REPO_MISSING', 'Repository not found or private.');
    throw new AppError(
      503,
      'REPO_UNAVAILABLE',
      'GitHub is unavailable. Try again or continue without the repository.'
    );
  }
}
