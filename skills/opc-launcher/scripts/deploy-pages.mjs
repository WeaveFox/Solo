#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const BASE = 'https://www.weavefox.cn/api/open/v1';
const MAX_ARTIFACT_BYTES = 5 * 1024 * 1024;

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const item = argv[i];
    if (!item.startsWith('--')) continue;
    const eq = item.indexOf('=');
    if (eq !== -1) {
      args[item.slice(2, eq)] = item.slice(eq + 1);
    } else {
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        args[item.slice(2)] = next;
        i += 1;
      } else {
        args[item.slice(2)] = 'true';
      }
    }
  }
  return args;
}

function unwrap(payload) {
  if (payload && typeof payload === 'object' && 'code' in payload) {
    if (payload.code !== 0) {
      throw new Error(payload.message || `API error code=${payload.code}`);
    }
    return payload.data;
  }
  return payload;
}

async function api(path, { method = 'GET', body, token } = {}) {
  const headers = { Authorization: `Bearer ${token}` };
  let requestBody;
  if (body instanceof FormData) {
    requestBody = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    requestBody = JSON.stringify(body);
  }
  const response = await fetch(`${BASE}${path}`, { method, headers, body: requestBody });
  const text = await response.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = text;
  }
  if (!response.ok) {
    const detail = typeof payload === 'string' ? payload : JSON.stringify(payload);
    throw new Error(`${method} ${path} failed (${response.status}): ${detail}`);
  }
  return unwrap(payload);
}

const args = parseArgs(process.argv.slice(2));
const key = process.env.WEAVEFOX_MANAGEMENT_KEY;
const publicId = args['public-id'] || args.publicId;
const distDir = resolve(args.dist || 'dist');
const changelog = args.changelog || process.env.CHANGELOG || 'Deploy static build';
const securityCheckId = args['security-check-id'];

if (!key) {
  console.error('Missing WEAVEFOX_MANAGEMENT_KEY. Create one at https://www.weavefox.cn/open -> API Keys.');
  process.exit(1);
}
if (!publicId) {
  console.error('Missing --public-id <app-public-id>.');
  process.exit(1);
}
if (!existsSync(join(distDir, 'index.html'))) {
  console.error(`No index.html found in ${distDir}. Run the production build first.`);
  process.exit(1);
}

const tempDir = mkdtempSync(join(tmpdir(), 'weavefox-pages-'));
const zipPath = join(tempDir, 'artifact.zip');
try {
  execFileSync('zip', ['-r', '-q', zipPath, '.'], { cwd: distDir });
} catch (err) {
  rmSync(tempDir, { recursive: true, force: true });
  console.error(`Failed to create zip (requires the zip CLI): ${err.message}`);
  process.exit(1);
}
const zipSize = statSync(zipPath).size;
if (zipSize > MAX_ARTIFACT_BYTES) {
  rmSync(tempDir, { recursive: true, force: true });
  console.error(`Artifact is ${zipSize} bytes, exceeding the 5MB limit.`);
  process.exit(1);
}

try {
  const tokenResult = await api(`/apps/${publicId}/upload-token`, { method: 'POST', body: {}, token: key });
  const uploadToken = tokenResult?.token;
  if (!uploadToken) throw new Error(`Upload token missing: ${JSON.stringify(tokenResult)}`);

  const form = new FormData();
  form.append('file', new Blob([readFileSync(zipPath)], { type: 'application/zip' }), 'artifact.zip');
  const uploadResult = await api(`/apps/${publicId}/upload-artifact-zip`, {
    method: 'POST',
    body: form,
    token: uploadToken,
  });
  const artifactZipUrl = uploadResult?.artifactZipUrl;
  if (!artifactZipUrl) throw new Error(`artifactZipUrl missing: ${JSON.stringify(uploadResult)}`);

  const versionResult = await api(`/apps/${publicId}/versions`, {
    method: 'POST',
    body: { artifactZipUrl, changelog },
    token: key,
  });
  const version = versionResult?.version;
  if (!version) throw new Error(`Version missing: ${JSON.stringify(versionResult)}`);
  console.log(`Created version ${version}`);

  const deployResult = await api(`/apps/${publicId}/versions/${version}/deploy`, {
    method: 'POST',
    body: securityCheckId ? { securityCheckId } : {},
    token: key,
  });
  console.log('Deploy result:', JSON.stringify(deployResult, null, 2));

  if (deployResult?.securityCheck && !securityCheckId) {
    console.error('Security check found issues. Review them, then rerun with --security-check-id <id>.');
    process.exit(2);
  }
  if (deployResult?.success === false) {
    process.exit(1);
  }
  console.log(`Live URL: https://${publicId}.app.weavefox.cn`);
  console.log(`Preview URL: https://${publicId}.preview.weavefox.cn`);
} catch (err) {
  console.error(err.message);
  process.exit(1);
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
