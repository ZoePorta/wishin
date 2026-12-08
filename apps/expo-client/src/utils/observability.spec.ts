import { describe, it, expect, vi, beforeEach } from "vitest";

const sentry = vi.hoisted(() => ({
  init: vi.fn(),
  captureException: vi.fn(() => "event-123"),
  addBreadcrumb: vi.fn(),
  setUser: vi.fn(),
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
  reactNavigationIntegration: vi.fn(() => ({ name: "ReactNavigation" })),
  browserReplayIntegration: vi.fn(() => ({ name: "BrowserReplay" })),
  mobileReplayIntegration: vi.fn(() => ({ name: "MobileReplay" })),
}));

vi.mock("@sentry/react-native", () => sentry);

import {
  PRODUCTION_TRACES_SAMPLE_RATE,
  buildSentryOptions,
  identifyUser,
  initObservability,
  isReportingEnabled,
  observability,
  logger,
  reportError,
  toLogAttributes,
} from "./observability";

const DSN = "https://key@o1.ingest.de.sentry.io/2";

describe("observability", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "debug").mockImplementation(() => undefined);
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  describe("buildSentryOptions", () => {
    it("returns null when no DSN is configured", () => {
      expect(
        buildSentryOptions({
          dsn: "",
          environment: "production",
          platform: "web",
        }),
      ).toBeNull();
      expect(
        buildSentryOptions({
          dsn: "  ",
          environment: "production",
          platform: "web",
        }),
      ).toBeNull();
    });

    it("samples a fraction of traces in production and all of them elsewhere", () => {
      const prod = buildSentryOptions({
        dsn: DSN,
        environment: "production",
        platform: "web",
      });
      const dev = buildSentryOptions({
        dsn: DSN,
        environment: "development",
        platform: "web",
      });

      expect(prod?.tracesSampleRate).toBe(PRODUCTION_TRACES_SAMPLE_RATE);
      expect(PRODUCTION_TRACES_SAMPLE_RATE).toBeLessThan(1);
      expect(dev?.tracesSampleRate).toBe(1);
    });

    it("does not send personal data by default and keeps the environment", () => {
      const options = buildSentryOptions({
        dsn: DSN,
        environment: "production",
        platform: "web",
      });

      expect(options?.dsn).toBe(DSN);
      expect(options?.environment).toBe("production");
      expect(options?.sendDefaultPii).toBe(false);
      expect(options?.enableLogs).toBe(true);
    });

    it("records replays only for sessions with an error", () => {
      const options = buildSentryOptions({
        dsn: DSN,
        environment: "production",
        platform: "web",
      });

      expect(options?.replaysSessionSampleRate).toBe(0);
      expect(options?.replaysOnErrorSampleRate).toBe(1);
    });

    it("uses the browser replay on web and the mobile replay on native", () => {
      buildSentryOptions({
        dsn: DSN,
        environment: "production",
        platform: "web",
      });
      expect(sentry.browserReplayIntegration).toHaveBeenCalledWith(
        expect.objectContaining({ maskAllText: true, blockAllMedia: true }),
      );
      expect(sentry.mobileReplayIntegration).not.toHaveBeenCalled();

      vi.clearAllMocks();
      buildSentryOptions({
        dsn: DSN,
        environment: "production",
        platform: "android",
      });
      expect(sentry.mobileReplayIntegration).toHaveBeenCalledWith(
        expect.objectContaining({ maskAllText: true, maskAllImages: true }),
      );
      expect(sentry.browserReplayIntegration).not.toHaveBeenCalled();
    });

    it("includes navigation tracing", () => {
      const options = buildSentryOptions({
        dsn: DSN,
        environment: "production",
        platform: "web",
      });
      const integrations = options?.integrations as { name: string }[];

      expect(integrations.map((i) => i.name)).toContain("ReactNavigation");
    });
  });

  describe("initObservability", () => {
    it("initializes Sentry when a DSN is configured", () => {
      expect(
        initObservability({
          dsn: DSN,
          environment: "production",
          platform: "web",
        }),
      ).toBe(true);
      expect(sentry.init).toHaveBeenCalledWith(
        expect.objectContaining({ dsn: DSN }),
      );
    });

    it("does nothing without a DSN", () => {
      expect(
        initObservability({
          dsn: "",
          environment: "production",
          platform: "web",
        }),
      ).toBe(false);
      expect(sentry.init).not.toHaveBeenCalled();
    });

    it("tells whether errors are being reported", () => {
      initObservability({
        dsn: DSN,
        environment: "production",
        platform: "web",
      });
      expect(isReportingEnabled()).toBe(true);

      initObservability({
        dsn: "",
        environment: "production",
        platform: "web",
      });
      expect(isReportingEnabled()).toBe(false);
    });
  });

  describe("toLogAttributes", () => {
    it("keeps primitives and flattens errors and objects", () => {
      expect(
        toLogAttributes({
          size: 612,
          type: "image/jpeg",
          ok: false,
          error: new Error("boom"),
          nested: { a: 1 },
          missing: undefined,
        }),
      ).toEqual({
        size: 612,
        type: "image/jpeg",
        ok: false,
        error: "Error: boom",
        nested: '{"a":1}',
      });
    });

    it("survives values that cannot be serialized", () => {
      const circular: Record<string, unknown> = {};
      circular.self = circular;

      expect(toLogAttributes({ circular })).toEqual({
        circular: "[object Object]",
      });
    });

    it("returns undefined without context", () => {
      expect(toLogAttributes(undefined)).toBeUndefined();
    });
  });

  describe("logger", () => {
    it("forwards info, warn and error to Sentry logs and the console", () => {
      logger.info("upload started", { size: 1 });
      logger.warn("slow", { ms: 3 });
      logger.error("upload failed", { error: new Error("x") });

      expect(sentry.logger.info).toHaveBeenCalledWith("upload started", {
        size: 1,
      });
      expect(sentry.logger.warn).toHaveBeenCalledWith("slow", { ms: 3 });
      expect(sentry.logger.error).toHaveBeenCalledWith("upload failed", {
        error: "Error: x",
      });
      expect(console.error).toHaveBeenCalled();
    });

    it("keeps debug messages local", () => {
      logger.debug("noise");

      expect(sentry.logger.debug).not.toHaveBeenCalled();
      // eslint-disable-next-line no-console
      expect(console.debug).toHaveBeenCalled();
    });
  });

  describe("observability service", () => {
    it("adds breadcrumbs to Sentry", () => {
      observability.addBreadcrumb("Item reserved", "transaction", { id: "1" });

      expect(sentry.addBreadcrumb).toHaveBeenCalledWith({
        message: "Item reserved",
        category: "transaction",
        data: { id: "1" },
      });
    });

    it("records tracked events as breadcrumbs and logs", () => {
      observability.trackEvent("purchase_completed", { qty: 2 });

      expect(sentry.addBreadcrumb).toHaveBeenCalledWith({
        message: "purchase_completed",
        category: "event",
        data: { qty: 2 },
      });
      expect(sentry.logger.info).toHaveBeenCalledWith("purchase_completed", {
        qty: 2,
      });
    });
  });

  describe("reportError", () => {
    it("captures the error with extra context and returns the event ID", () => {
      const error = new Error("boom");

      expect(reportError(error, { step: "upload" })).toBe("event-123");
      expect(sentry.captureException).toHaveBeenCalledWith(error, {
        extra: { step: "upload" },
      });
    });

    it("attaches searchable tags", () => {
      const error = new Error("boom");

      reportError(error, { step: "upload" }, { reference: "AB23CD" });
      expect(sentry.captureException).toHaveBeenCalledWith(error, {
        extra: { step: "upload" },
        tags: { reference: "AB23CD" },
      });
    });
  });

  describe("identifyUser", () => {
    it("sets only the user ID, and clears it on logout", () => {
      identifyUser("user-1");
      expect(sentry.setUser).toHaveBeenCalledWith({ id: "user-1" });

      identifyUser(null);
      expect(sentry.setUser).toHaveBeenLastCalledWith(null);
    });
  });
});
