import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';
import QRCode from 'qrcode';
import type { MobileGatewayStatus } from '../contract';

const PORT = 47821;
const BASE = `http://127.0.0.1:${PORT}`;
const FIXED_CODE = '123456';

type StoredState = { lan?: string[]; url?: string; token?: string; pairingCode?: string };

function profileRoot(): string {
  return process.env.DELA_USERDATA ?? app.getPath('userData');
}

function statePath(): string {
  return join(profileRoot(), 'mobile-gateway.json');
}

function gatewayDir(): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'gateway')
    : join(app.getAppPath(), '..', 'gateway');
}

function readState(): StoredState | null {
  const path = statePath();
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as StoredState;
  } catch {
    return null;
  }
}

async function healthy(): Promise<boolean> {
  try {
    const response = await fetch(`${BASE}/v1/health`, { signal: AbortSignal.timeout(1500) });
    return response.ok;
  } catch {
    return false;
  }
}

function pairingUri(baseUrl: string, token: string): string {
  const payload = Buffer.from(JSON.stringify({ baseUrl, token })).toString('base64url');
  return `dela://pair?${payload}`;
}

async function describe(error: string | null = null): Promise<MobileGatewayStatus> {
  const running = await healthy();
  const state = readState();
  const baseUrl = state?.lan?.[0] ?? state?.url ?? BASE;
  const code = state?.pairingCode ?? FIXED_CODE;
  const token = state?.token ?? '';
  const qr =
    running && token
      ? `data:image/svg+xml;base64,${Buffer.from(
          await QRCode.toString(pairingUri(baseUrl, token), { type: 'svg', margin: 1, width: 240 }),
        ).toString('base64')}`
      : '';
  return {
    running,
    baseUrl,
    code,
    qr,
    error: running ? null : error,
  };
}

async function waitForHealth(deadline: number): Promise<boolean> {
  while (Date.now() < deadline) {
    if (await healthy()) return true;
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return false;
}

/** 桌面只要开着就保证网关在跑；启动失败时把原因带回界面。 */
export async function startGateway(): Promise<MobileGatewayStatus> {
  if (await healthy()) return describe();
  const entry = join(gatewayDir(), 'dist', 'main.cjs');
  if (!existsSync(entry)) return describe('找不到 gateway/dist/main.cjs，请先在 gateway 目录构建');
  const child = app.isPackaged
    ? spawn(process.execPath, [entry, '--lan'], {
        cwd: gatewayDir(),
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
        env: {
          ...process.env,
          ELECTRON_RUN_AS_NODE: '1',
          DELA_MOBILE_HOME: profileRoot(),
          DELA_MOBILE_CODE: FIXED_CODE,
        },
      })
    : spawn('node', [entry, '--lan'], {
        cwd: gatewayDir(),
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
        env: {
          ...process.env,
          DELA_MOBILE_HOME: profileRoot(),
          DELA_MOBILE_CODE: FIXED_CODE,
        },
      });
  child.unref();
  const ready = await waitForHealth(Date.now() + 10_000);
  return describe(ready ? null : '网关启动超时，请检查 Node 与端口 47821');
}

export function statusGateway(): Promise<MobileGatewayStatus> {
  return describe();
}
