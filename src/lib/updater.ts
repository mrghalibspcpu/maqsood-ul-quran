import { APP_VERSION, GITHUB_REPO } from './constants';

export interface AppUpdateInfo {
  hasUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  releaseUrl: string;
  apkUrl: string | null;
  apkName: string | null;
  apkSizeBytes: number;
  releaseNotes: string;
}

interface GithubReleaseAsset {
  name?: string;
  browser_download_url?: string;
  size?: number;
}

interface GithubReleasePayload {
  tag_name?: string;
  html_url?: string;
  body?: string;
  assets?: GithubReleaseAsset[];
}

function parseSemver(input: string): [number, number, number] {
  const m = input.match(/(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!m) return [0, 0, 0];
  return [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)];
}

export function isNewerVersion(candidate: string, current: string): boolean {
  const [c1, c2, c3] = parseSemver(candidate);
  const [v1, v2, v3] = parseSemver(current);
  if (c1 !== v1) return c1 > v1;
  if (c2 !== v2) return c2 > v2;
  return c3 > v3;
}

export async function checkForAppUpdate(): Promise<AppUpdateInfo | null> {
  try {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 7000);
    const resp = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
      signal: ctrl.signal,
      headers: { Accept: 'application/vnd.github+json' },
    });
    window.clearTimeout(timer);
    if (!resp.ok) return null;
    const data = (await resp.json()) as GithubReleasePayload;
    const tag = data.tag_name ?? '';
    const latestMatch = tag.match(/(\d+\.\d+(?:\.\d+)?)/);
    const latestVersion = latestMatch ? latestMatch[1] : tag;
    if (!latestVersion) return null;

    const apkAsset = (data.assets ?? []).find((a) =>
      (a.name ?? '').toLowerCase().endsWith('.apk'),
    );

    return {
      hasUpdate: isNewerVersion(latestVersion, APP_VERSION),
      currentVersion: APP_VERSION,
      latestVersion,
      releaseUrl: data.html_url ?? `https://github.com/${GITHUB_REPO}/releases`,
      apkUrl: apkAsset?.browser_download_url ?? null,
      apkName: apkAsset?.name ?? `Maqsood-ul-Quran-v${latestVersion}.apk`,
      apkSizeBytes: apkAsset?.size ?? 0,
      releaseNotes: (data.body ?? '').slice(0, 500),
    };
  } catch {
    return null;
  }
}
