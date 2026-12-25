import { getAuthRedirectUrl, launchWebAuthFlow } from "./browser-api";

/** OAuth client IDs are public identifiers, not secrets. Set at build time. */
declare const __GOOGLE_CLIENT_ID__: string;
export const BUILT_IN_CLIENT_ID: string =
  typeof __GOOGLE_CLIENT_ID__ === "string" ? __GOOGLE_CLIENT_ID__ : "";

/** Only files this extension created are visible to it. */
const SCOPE = "https://www.googleapis.com/auth/drive.file";
const FOLDER_PATH = [".x-helpers", "x-helper-translator"];
const FILE_NAME = "settings.json";
const FOLDER_MIME = "application/vnd.google-apps.folder";
const API = "https://www.googleapis.com/drive/v3/files";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";

export interface DriveFile {
  id: string;
  modifiedTime?: string;
}

/**
 * Google does not accept Firefox's own redirect domain, so Firefox uses the
 * loopback address that it reserves for this purpose (Firefox 86+).
 */
export function toRegisteredRedirect(url: string): string {
  if (!url) return "";
  const { hostname } = new URL(url);
  const suffix = ".extensions.allizom.org";
  return hostname.endsWith(suffix)
    ? `http://127.0.0.1/mozoauth2/${hostname.slice(0, -suffix.length)}`
    : url;
}

export function getRedirectUri(): string {
  return toRegisteredRedirect(getAuthRedirectUrl());
}

export function buildAuthUrl(
  clientId: string,
  redirectUri: string,
  state: string
): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "token",
    scope: SCOPE,
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export function readToken(
  redirectedTo: string,
  state: string
): { token: string; expiresIn: number } {
  const url = new URL(redirectedTo);
  const params = new URLSearchParams(url.hash.slice(1) || url.search);
  const error = params.get("error");
  if (error) {
    throw new Error(
      error === "access_denied"
        ? "Google Drive access was not allowed."
        : `Google sign-in failed: ${error}`
    );
  }
  if (params.get("state") !== state) {
    throw new Error("Google sign-in could not be verified. Try again.");
  }
  const token = params.get("access_token");
  if (!token) throw new Error("Google did not return an access token.");
  if (!(params.get("scope") ?? SCOPE).split(" ").includes(SCOPE)) {
    throw new Error("Google Drive access was not allowed.");
  }
  return { token, expiresIn: Number(params.get("expires_in")) || 0 };
}

let cached: { clientId: string; token: string; until: number } | null = null;

export async function getToken(clientId: string): Promise<string> {
  if (cached && cached.clientId === clientId && cached.until > Date.now()) {
    return cached.token;
  }
  const state = crypto.randomUUID();
  const redirected = await launchWebAuthFlow(
    buildAuthUrl(clientId, getRedirectUri(), state)
  );
  const { token, expiresIn } = readToken(redirected, state);
  cached = {
    clientId,
    token,
    until: Date.now() + Math.max(0, expiresIn - 60) * 1000,
  };
  return token;
}

export class DriveStore {
  constructor(
    private readonly token: string,
    private readonly fetchFn: typeof fetch = (...args) => fetch(...args)
  ) { }

  private async request(url: string, init: RequestInit = {}): Promise<Response> {
    const response = await this.fetchFn(url, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${this.token}` },
    });
    if (!response.ok) {
      if (response.status === 401) cached = null;
      let detail = "";
      try {
        const body = (await response.json()) as {
          error?: { message?: string };
        };
        detail = body.error?.message ? `: ${body.error.message}` : "";
      } catch {
        // No readable error body
      }
      throw new Error(
        `Google Drive request failed (HTTP ${response.status})${detail}`
      );
    }
    return response;
  }

  private async find(
    name: string,
    parent: string,
    folder: boolean
  ): Promise<DriveFile | null> {
    const q =
      `name = '${name}' and '${parent}' in parents and trashed = false` +
      ` and mimeType ${folder ? "=" : "!="} '${FOLDER_MIME}'`;
    const params = new URLSearchParams({
      q,
      fields: "files(id,modifiedTime)",
      orderBy: "modifiedTime desc",
      pageSize: "1",
    });
    const response = await this.request(`${API}?${params.toString()}`);
    const data = (await response.json()) as { files?: DriveFile[] };
    return data.files?.[0] ?? null;
  }

  private async create(metadata: Record<string, unknown>): Promise<string> {
    const response = await this.request(`${API}?fields=id`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(metadata),
    });
    return ((await response.json()) as { id: string }).id;
  }

  private async folder(createMissing: boolean): Promise<string | null> {
    let parent = "root";
    for (const name of FOLDER_PATH) {
      const found = await this.find(name, parent, true);
      if (found) {
        parent = found.id;
      } else if (createMissing) {
        parent = await this.create({
          name,
          mimeType: FOLDER_MIME,
          parents: [parent],
        });
      } else {
        return null;
      }
    }
    return parent;
  }

  async save(json: string): Promise<void> {
    const parent = (await this.folder(true)) as string;
    const existing = await this.find(FILE_NAME, parent, false);
    const id =
      existing?.id ??
      (await this.create({
        name: FILE_NAME,
        mimeType: "application/json",
        parents: [parent],
      }));
    await this.request(`${UPLOAD}/${id}?uploadType=media`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: json,
    });
  }

  async load(): Promise<{ json: string; modifiedTime?: string } | null> {
    const parent = await this.folder(false);
    if (!parent) return null;
    const file = await this.find(FILE_NAME, parent, false);
    if (!file) return null;
    const response = await this.request(`${API}/${file.id}?alt=media`);
    return { json: await response.text(), modifiedTime: file.modifiedTime };
  }
}
