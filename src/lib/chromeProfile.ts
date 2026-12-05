import fs from 'fs';
import os from 'os';
import path from 'path';
import { execSync } from 'child_process';

const PLEX_DIR = path.join(os.homedir(), '.plexcode');
export const PLEX_CHROME_USER_DATA_DIR = path.join(PLEX_DIR, 'chrome-profile');

const SKIP_NAMES = new Set([
  'cache',
  'code cache',
  'gpucache',
  'grshadercache',
  'shadercache',
  'gpupersistentcache',
  'crashpad',
  'browsermetrics',
  'deferredbrowsermetrics',
  'component_crx_cache',
  'extensions_crx_cache',
  'service worker',
  'lockfile',
  'singletonlock',
  'singletoncookie',
  'singletonsocket',
]);

function defaultChromeUserDataDir(): string {
  const fromEnv = process.env.PLEXCODE_CHROME_USER_DATA_DIR?.trim();
  if (fromEnv) return fromEnv;
  if (process.platform === 'win32') {
    const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    return path.join(local, 'Google', 'Chrome', 'User Data');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Google', 'Chrome');
  }
  return path.join(os.homedir(), '.config', 'google-chrome');
}

export function chromeUserDataDir(): string {
  return defaultChromeUserDataDir();
}

export function chromeProfileName(): string {
  return process.env.PLEXCODE_CHROME_PROFILE?.trim() || 'Default';
}

function shouldSkip(name: string): boolean {
  const n = name.toLowerCase();
  if (SKIP_NAMES.has(n)) return true;
  if (n.startsWith('singleton')) return true;
  if (n.startsWith('crashpadmetrics')) return true;
  return false;
}

function copyDirFiltered(src: string, dest: string): void {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (shouldSkip(entry.name)) continue;
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirFiltered(from, to);
    } else if (entry.isFile()) {
      fs.copyFileSync(from, to);
    }
  }
}

function chromeProcessRunning(): boolean {
  try {
    if (process.platform === 'win32') {
      const out = execSync('tasklist /FI "IMAGENAME eq chrome.exe" /NH', {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      return /chrome\.exe/i.test(out);
    }
    const out = execSync('ps -A -o comm=', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out.split(/\r?\n/).some((line) => /^(google-chrome|chrome|Chromium)$/i.test(line.trim()));
  } catch {
    return false;
  }
}

function hasLock(userDataDir: string): boolean {
  return ['lockfile', 'SingletonLock', 'SingletonCookie', 'SingletonSocket'].some((name) =>
    fs.existsSync(path.join(userDataDir, name)),
  );
}

/**
 * Chrome must be fully quit before we copy or launch against a profile copy.
 * Does not read or log any profile contents.
 */
export function assertChromeClosed(userDataDir: string): void {
  const running = chromeProcessRunning();
  const locked = hasLock(userDataDir);
  if (!running && !locked) return;
  throw new Error(
    'Google Chrome is still running (including background or tray processes). ' +
      'Fully quit Chrome first: close every Chrome window, then in the system tray ' +
      'right-click the Chrome icon and choose Exit. If it keeps running, open Task Manager ' +
      "and end all 'Google Chrome' processes, or turn off Chrome Settings → System → " +
      "'Continue running background apps when Google Chrome is closed'. Then run this command again.",
  );
}

/**
 * Copy the chosen Chrome profile into ~/.plexcode/chrome-profile (a non-standard
 * user-data-dir so Chrome 136+ will allow automation). Never writes back to the
 * real profile. Does not log file contents.
 */
export function syncChromeProfileCopy(): { userDataDir: string; profile: string } {
  const srcUserData = chromeUserDataDir();
  const profile = chromeProfileName();
  const srcProfile = path.join(srcUserData, profile);
  if (!fs.existsSync(srcUserData) || !fs.existsSync(srcProfile)) {
    throw new Error(
      `Chrome profile "${profile}" was not found. Set PLEXCODE_CHROME_USER_DATA_DIR ` +
        `and PLEXCODE_CHROME_PROFILE if your profile lives somewhere else.`,
    );
  }
  assertChromeClosed(srcUserData);
  if (fs.existsSync(PLEX_CHROME_USER_DATA_DIR)) {
    assertChromeClosed(PLEX_CHROME_USER_DATA_DIR);
    fs.rmSync(PLEX_CHROME_USER_DATA_DIR, { recursive: true, force: true });
  }
  fs.mkdirSync(PLEX_CHROME_USER_DATA_DIR, { recursive: true });
  for (const name of ['Local State', 'First Run']) {
    const from = path.join(srcUserData, name);
    if (fs.existsSync(from) && fs.statSync(from).isFile()) {
      fs.copyFileSync(from, path.join(PLEX_CHROME_USER_DATA_DIR, name));
    }
  }
  copyDirFiltered(srcProfile, path.join(PLEX_CHROME_USER_DATA_DIR, profile));
  return { userDataDir: PLEX_CHROME_USER_DATA_DIR, profile };
}
