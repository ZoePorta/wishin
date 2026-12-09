import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { runInThisContext } from "node:vm";

/**
 * Guards `patches/react-native-appwrite@0.25.0.patch` (ADR 035).
 *
 * Safari blocks the Appwrite session cookie (a third-party cookie), so the SDK falls back to the
 * `X-Fallback-Cookies` header: the server sends the session in it, the SDK stores it in
 * localStorage, and it must send it back on every request. Upstream only stores it; the patch
 * sends it. These tests run the real (installed, patched) SDK build against a stubbed `fetch`.
 */

const nodeRequire = createRequire(import.meta.url);
const SDK_PATH = nodeRequire.resolve("react-native-appwrite");

/** Minimal surface of the SDK used here. */
interface Sdk {
  Client: new () => {
    setEndpoint(
      endpoint: string,
    ): ReturnType<Sdk["Client"]["prototype"]["setProject"]>;
    setProject(project: string): unknown;
  };
  Account: new (client: unknown) => {
    get(): Promise<unknown>;
    createSession(params: { userId: string; secret: string }): Promise<unknown>;
  };
}

/**
 * Loads the SDK's CommonJS build with stubs for its React Native-only dependencies, which
 * cannot be loaded in Node (Flow syntax, TypeScript sources).
 *
 * @returns The SDK exports.
 */
function loadSdk(): Sdk {
  const stubs: Record<string, unknown> = {
    "react-native": { Platform: { OS: "web" } },
    "expo-file-system": {},
  };
  const sdkRequire = createRequire(SDK_PATH);
  const module = { exports: {} as Sdk };
  const wrapper = runInThisContext(
    `(function (exports, require, module) {${readFileSync(SDK_PATH, "utf8")}\n})`,
  ) as (
    exports: object,
    require: (id: string) => unknown,
    module: object,
  ) => void;
  wrapper(
    module.exports,
    (id) => (id in stubs ? stubs[id] : sdkRequire(id)),
    module,
  );
  return module.exports;
}

const FALLBACK = '{"a_session_project":"secret-session"}';

/** In-memory stand-in for `window.localStorage`. */
function memoryStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
    removeItem: (key: string) => items.delete(key),
  };
}

/** A JSON response, optionally carrying the server's fallback session header. */
function jsonResponse(status: number, body: object, fallback?: string) {
  const headers = new Headers({ "content-type": "application/json" });
  if (fallback) headers.set("X-Fallback-Cookies", fallback);
  return new Response(JSON.stringify(body), { status, headers });
}

/** Headers sent on the n-th fetch call. */
function sentHeaders(fetchMock: ReturnType<typeof vi.fn>, call: number) {
  const init = fetchMock.mock.calls[call][1] as {
    headers: Record<string, string>;
  };
  return init.headers;
}

describe("react-native-appwrite session fallback (patched)", () => {
  let storage: ReturnType<typeof memoryStorage>;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    storage = memoryStorage();
    fetchMock = vi.fn();
    vi.stubGlobal("window", {
      localStorage: storage,
      console: { warn: vi.fn() },
    });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function account() {
    const { Client, Account } = loadSdk();
    const client = new Client();
    client.setEndpoint("https://fra.cloud.appwrite.io/v1");
    client.setProject("project");
    return new Account(client);
  }

  it("sends the stored session back as X-Fallback-Cookies", async () => {
    storage.setItem("cookieFallback", FALLBACK);
    fetchMock.mockResolvedValue(jsonResponse(200, { $id: "user-1" }));

    await account().get();

    expect(sentHeaders(fetchMock, 0)["X-Fallback-Cookies"]).toBe(FALLBACK);
  });

  it("keeps the session from login to the next request without cookies", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(201, { $id: "session-1" }, FALLBACK))
      .mockResolvedValueOnce(jsonResponse(200, { $id: "user-1" }));
    const acc = account();

    await acc.createSession({ userId: "user-1", secret: "token" });
    await acc.get();

    expect(sentHeaders(fetchMock, 0)["X-Fallback-Cookies"]).toBeUndefined();
    expect(sentHeaders(fetchMock, 1)["X-Fallback-Cookies"]).toBe(FALLBACK);
  });

  it("still sends the request when storage is blocked", async () => {
    // Some browser policies make even reading `window.localStorage` throw a SecurityError.
    vi.stubGlobal("window", {
      get localStorage(): never {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
      console: { warn: vi.fn() },
    });
    fetchMock.mockResolvedValue(jsonResponse(200, { $id: "user-1" }));

    await account().get();

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(sentHeaders(fetchMock, 0)["X-Fallback-Cookies"]).toBeUndefined();
  });

  it("still sends the request when reading the stored session fails", async () => {
    vi.stubGlobal("window", {
      localStorage: {
        ...storage,
        getItem: () => {
          throw new DOMException("The operation is insecure.", "SecurityError");
        },
      },
      console: { warn: vi.fn() },
    });
    fetchMock.mockResolvedValue(jsonResponse(200, { $id: "user-1" }));

    await account().get();

    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("sends nothing when no session is stored", async () => {
    fetchMock.mockResolvedValue(jsonResponse(401, { message: "unauthorized" }));

    await expect(account().get()).rejects.toThrow();

    expect(sentHeaders(fetchMock, 0)["X-Fallback-Cookies"]).toBeUndefined();
  });
});
