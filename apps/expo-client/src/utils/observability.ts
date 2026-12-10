import * as Sentry from "@sentry/react-native";
import type { Logger, ObservabilityService } from "@wishin/domain";

/**
 * Sentry wiring for the client (ADR 033).
 *
 * Everything that talks to the Sentry SDK lives here, so the rest of the app depends on the
 * domain's `Logger` / `ObservabilityService` interfaces (and {@link reportError}) instead of Sentry.
 * Without a DSN, `Sentry.init` is never called and every call below is a cheap no-op in the SDK,
 * so local development and tests work without Sentry.
 */

/**
 * Share of traces kept in production. Errors are always sent; this only limits performance data
 * so the free plan quota lasts.
 */
export const PRODUCTION_TRACES_SAMPLE_RATE = 0.1;

/**
 * Settings that decide how Sentry is initialized.
 */
export interface ObservabilityConfig {
  /** Sentry DSN; empty disables Sentry. */
  dsn: string;
  /** Environment name shown in Sentry (e.g. `production`, `development`). */
  environment: string;
  /** `Platform.OS`; Session Replay only runs on native. */
  platform: string;
}

/**
 * Navigation tracing. Created once because the root layout registers Expo Router's
 * navigation container on this same instance.
 */
export const navigationIntegration = Sentry.reactNavigationIntegration();

/**
 * Builds the options passed to `Sentry.init`.
 *
 * Privacy invariants: `sendDefaultPii` is off (no IP, cookies or concrete route params), the user
 * is identified only by ID (see {@link identifyUser}), and Session Replay masks all text and media
 * and records only sessions that hit an error.
 *
 * No Session Replay on web (ADR 037): it keeps its state in the browser's storage, which is not
 * strictly needed for the service, so it would require consent (and a cookie banner).
 *
 * @param config - DSN, environment and platform.
 * @returns The Sentry options, or `null` when no DSN is configured.
 */
export function buildSentryOptions(
  config: ObservabilityConfig,
): Sentry.ReactNativeOptions | null {
  const dsn = config.dsn.trim();
  if (!dsn) return null;

  const isWeb = config.platform === "web";
  const replay = isWeb
    ? []
    : [
        Sentry.mobileReplayIntegration({
          maskAllText: true,
          maskAllImages: true,
          maskAllVectors: true,
        }),
      ];

  return {
    dsn,
    environment: config.environment,
    sendDefaultPii: false,
    enableLogs: true,
    tracesSampleRate:
      config.environment === "production" ? PRODUCTION_TRACES_SAMPLE_RATE : 1,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: isWeb ? 0 : 1,
    integrations: [navigationIntegration, ...replay],
  };
}

/** Set by {@link initObservability}. */
let reportingEnabled = false;

/**
 * Initializes Sentry. Call once, before the app renders.
 *
 * @param config - DSN, environment and platform.
 * @returns True if Sentry was initialized, false if it is disabled (no DSN).
 */
export function initObservability(config: ObservabilityConfig): boolean {
  const options = buildSentryOptions(config);
  reportingEnabled = options !== null;
  if (!options) return false;
  Sentry.init(options);
  return true;
}

/**
 * Whether errors reach Sentry. Without a DSN nothing is sent, so the UI must not tell users that
 * we have been notified, nor show a reference code nobody can look up.
 *
 * @returns `true` once {@link initObservability} has initialized Sentry.
 */
export function isReportingEnabled(): boolean {
  return reportingEnabled;
}

/** Attribute values accepted by Sentry logs. */
type LogAttributes = Record<string, string | number | boolean>;

/**
 * Converts free-form log context into Sentry log attributes, which only accept primitives.
 * Errors become their `toString()`, other objects JSON (or `String()` when not serializable),
 * and `undefined` values are dropped.
 *
 * @param context - The structured context passed to the logger.
 * @returns The attributes, or `undefined` when there is no context.
 */
export function toLogAttributes(
  context: Record<string, unknown> | undefined,
): LogAttributes | undefined {
  if (!context) return undefined;
  const attributes: LogAttributes = {};
  for (const [key, value] of Object.entries(context)) {
    if (value === undefined) continue;
    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      attributes[key] = value;
    } else if (value instanceof Error) {
      attributes[key] = value.toString();
    } else {
      try {
        attributes[key] = JSON.stringify(value);
      } catch {
        attributes[key] = Object.prototype.toString.call(value);
      }
    }
  }
  return attributes;
}

/**
 * Domain logger that writes to the console and sends info, warn and error entries to Sentry Logs.
 * Debug entries stay local to keep the log volume (and quota) down.
 */
export const logger: Logger = {
  debug: (message, context) => {
    // eslint-disable-next-line no-console
    console.debug(message, context);
  },
  info: (message, context) => {
    // eslint-disable-next-line no-console
    console.info(message, context);
    Sentry.logger.info(message, toLogAttributes(context));
  },
  warn: (message, context) => {
    console.warn(message, context);
    Sentry.logger.warn(message, toLogAttributes(context));
  },
  error: (message, context) => {
    console.error(message, context);
    Sentry.logger.error(message, toLogAttributes(context));
  },
};

/**
 * Observability service backed by Sentry. Breadcrumbs travel with the next error report;
 * tracked events are also sent as logs so they can be searched on their own.
 */
export const observability: ObservabilityService = {
  addBreadcrumb: (message, category, data) => {
    Sentry.addBreadcrumb({ message, category, data });
  },
  trackEvent: (name, properties) => {
    Sentry.addBreadcrumb({
      message: name,
      category: "event",
      data: properties,
    });
    Sentry.logger.info(name, toLogAttributes(properties));
  },
};

/**
 * Sends an error to Sentry.
 *
 * @param error - The error to report.
 * @param extra - Additional context attached to the event.
 * @param tags - Searchable tags (e.g. `reference`, the code shown to the user).
 * @returns The Sentry event ID.
 */
export function reportError(
  error: unknown,
  extra?: Record<string, unknown>,
  tags?: Record<string, string>,
): string {
  return Sentry.captureException(error, { extra, tags });
}

/**
 * Associates subsequent events with a user, by ID only (no email or name).
 *
 * @param userId - The Appwrite user ID, or `null` after logout.
 */
export function identifyUser(userId: string | null): void {
  Sentry.setUser(userId ? { id: userId } : null);
}
