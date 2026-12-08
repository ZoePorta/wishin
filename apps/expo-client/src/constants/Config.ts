/**
 * Centralized configuration for the application.
 * Manages environment variables and database resource namespacing.
 */

const endpoint = (process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT ?? "") as string;
const projectId = (process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID ?? "") as string;
const databaseId = (process.env.EXPO_PUBLIC_APPWRITE_DATABASE_ID ??
  "") as string;
const bucketId = (process.env.EXPO_PUBLIC_APPWRITE_STORAGE_BUCKET_ID ??
  "") as string;
const prefix = (process.env.EXPO_PUBLIC_DB_PREFIX ?? "") as string;
const sentryDsn = (process.env.EXPO_PUBLIC_SENTRY_DSN ?? "") as string;
/**
 * Resolves the environment reported to Sentry (ADR 033).
 *
 * `EXPO_PUBLIC_SENTRY_ENVIRONMENT` wins when set. Otherwise non-production builds are
 * `development`, and production web builds served from a host other than `EXPO_PUBLIC_BASE_URL`
 * are `preview`: Appwrite Sites branch deployments share the production env vars, so the host is
 * the only way to tell them apart from the real site.
 *
 * @returns {string} The Sentry environment name.
 */
function resolveSentryEnvironment(): string {
  const override = (
    process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT as string | undefined
  )?.trim();
  if (override) return override;
  if (process.env.NODE_ENV !== "production") return "development";

  const isWeb = typeof window !== "undefined" && !!window.location;
  const rawBaseUrl = (
    process.env.EXPO_PUBLIC_BASE_URL as string | undefined
  )?.trim();
  if (isWeb && rawBaseUrl) {
    try {
      if (new URL(rawBaseUrl).origin !== window.location.origin)
        return "preview";
    } catch {
      // An invalid base URL is reported by getValidatedBaseUrl; keep the default here.
    }
  }
  return "production";
}

const sentryEnvironment = resolveSentryEnvironment();
/**
 * Resolves and validates the base URL for the application.
 *
 * @returns {string} The validated base URL without trailing slashes.
 * @throws {Error} If EXPO_PUBLIC_BASE_URL is invalid or insecure in non-development environments.
 */
function getValidatedBaseUrl(): string {
  const rawEnvUrl = process.env.EXPO_PUBLIC_BASE_URL as string | undefined;
  const trimmedEnvUrl = rawEnvUrl?.trim();
  const isDev = process.env.NODE_ENV === "development";
  const isWeb = typeof window !== "undefined" && !!window.location;

  // Priority 1: Current web origin (if on web)
  // This is the most reliable source for sharing links on the current site.
  if (isWeb && !isDev && window.location.origin) {
    return window.location.origin.replace(/\/+$/, "");
  }

  if (!trimmedEnvUrl) {
    if (isDev) {
      // In development, we can fallback to the web origin or localhost
      if (isWeb && window.location.origin) {
        return window.location.origin.replace(/\/+$/, "");
      }
      return "http://localhost:8081";
    }
    throw new Error(
      "Missing EXPO_PUBLIC_BASE_URL. " +
        "This environment variable is required in non-development environments to generate valid share URLs for mobile. " +
        "Check your .env file.",
    );
  }

  try {
    const url = new URL(trimmedEnvUrl);

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error(
        `Invalid protocol for EXPO_PUBLIC_BASE_URL: "${url.protocol}". Only http: and https: are allowed.`,
      );
    }

    if (!isDev && url.protocol !== "https:") {
      throw new Error(
        "Insecure EXPO_PUBLIC_BASE_URL detected. " +
          "HTTPS is required in non-development environments for security.",
      );
    }

    const normalizedPathname = url.pathname.replace(/\/+$/, "");
    return `${url.origin}${normalizedPathname}`;
  } catch (error: unknown) {
    if (error instanceof Error && error.name === "TypeError") {
      throw new Error(
        `Invalid EXPO_PUBLIC_BASE_URL: "${trimmedEnvUrl}". It must be a valid absolute URL.`,
      );
    }
    throw error;
  }
}

let cachedBaseUrl: string | undefined;

// Defer initialization to avoid top-level side effects

/**
 * Validates that all required Appwrite environment variables are set.
 * Tests should set these environment variables or call a helper to stub them.
 *
 * @throws {Error} If EXPO_PUBLIC_APPWRITE_ENDPOINT, EXPO_PUBLIC_APPWRITE_PROJECT_ID,
 * or EXPO_PUBLIC_APPWRITE_DATABASE_ID are missing.
 */
export function ensureAppwriteConfig() {
  if (!endpoint || !projectId || !databaseId || !bucketId) {
    throw new Error(
      "Missing required Appwrite environment variables. " +
        "Ensure EXPO_PUBLIC_APPWRITE_ENDPOINT, EXPO_PUBLIC_APPWRITE_PROJECT_ID, " +
        "EXPO_PUBLIC_APPWRITE_DATABASE_ID, and EXPO_PUBLIC_APPWRITE_STORAGE_BUCKET_ID are set in your .env file.",
    );
  }

  cachedBaseUrl ??= getValidatedBaseUrl();
}

export const Config = {
  appwrite: {
    endpoint,
    projectId,
    databaseId,
    bucketId,
  },
  get baseUrl(): string {
    cachedBaseUrl ??= getValidatedBaseUrl();
    return cachedBaseUrl;
  },
  /**
   * Error monitoring (ADR 033). An empty DSN disables Sentry (e.g. local development).
   * The environment defaults to `production` for production builds and `development` otherwise;
   * set `EXPO_PUBLIC_SENTRY_ENVIRONMENT` to override it (e.g. `preview`).
   */
  sentry: {
    dsn: sentryDsn,
    environment: sentryEnvironment,
  },
  collections: {
    wishlists: prefix ? `${prefix}_wishlists` : "wishlists",
    wishlistItems: prefix ? `${prefix}_wishlist_items` : "wishlist_items",
    transactions: prefix ? `${prefix}_transactions` : "transactions",
    profiles: prefix ? `${prefix}_profiles` : "profiles",
  },
  /**
   * Global timeout for session resolution operations (ADR 027).
   * Ensures that slow network responses do not block the application startup for too long.
   */
  SESSION_TIMEOUT_MS: 10000,
  /**
   * Stable download URL for the latest Android APK published on GitHub Releases.
   * Every release asset must be named `wishin.apk` and the release marked "Latest".
   */
  ANDROID_APK_URL:
    "https://github.com/ZoePorta/wishin/releases/latest/download/wishin.apk",
} as const;
