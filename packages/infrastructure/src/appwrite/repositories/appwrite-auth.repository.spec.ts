import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
  type Mock,
} from "vitest";
import { AppwriteAuthRepository } from "./appwrite-auth.repository";
import {
  OAuthCallbackError,
  InvalidOperationError,
  type Logger,
} from "@wishin/domain";
import {
  Client,
  OAuthProvider,
  AppwriteException,
  Models,
} from "react-native-appwrite";

// 1. Hoisted mocks for sharing across factory and tests
const {
  mockCreate,
  mockCreateEmailPasswordSession,
  mockGet,
  mockCreateOAuth2Token,
  mockCreateSession,
  mockDeleteSession,
  mockCreateAnonymousSession,
  mockUpdateEmail,
  mockUpdateName,
  mockGetRow,
  mockUpdatePrefs,
} = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockCreateEmailPasswordSession: vi.fn(),
  mockGet: vi.fn(),
  mockCreateOAuth2Token: vi.fn(),
  mockCreateSession: vi.fn(),
  mockDeleteSession: vi.fn().mockResolvedValue({}),
  mockCreateAnonymousSession: vi.fn(),
  mockUpdateEmail: vi.fn(),
  mockUpdateName: vi.fn(),
  mockGetRow: vi.fn(),
  mockUpdatePrefs: vi.fn(),
}));

// 2. Mock Appwrite SDK
vi.mock("react-native-appwrite", () => {
  return {
    Client: class {
      setEndpoint = vi.fn().mockReturnThis();
      setProject = vi.fn().mockReturnThis();
    },
    Account: class {
      create = mockCreate;
      createEmailPasswordSession = mockCreateEmailPasswordSession;
      get = mockGet;
      createOAuth2Token = mockCreateOAuth2Token;
      createSession = mockCreateSession;
      deleteSession = mockDeleteSession;
      createAnonymousSession = mockCreateAnonymousSession;
      updateEmail = mockUpdateEmail;
      updateName = mockUpdateName;
      updatePrefs = mockUpdatePrefs;
    },
    AppwriteException: class extends Error {
      constructor(
        public override message: string,
        public code = 0,
      ) {
        super(message);
        this.name = "AppwriteException";
      }
    },
    TablesDB: class {
      getRow = mockGetRow;
    },
    ID: { unique: () => "unique-id" },
    OAuthProvider: { Google: "google" },
  };
});

describe("AppwriteAuthRepository", () => {
  let repository: AppwriteAuthRepository;
  let mockClient: Client;
  let mockLogger: { [K in keyof Logger]: Mock<Logger[K]> };

  beforeEach(() => {
    vi.resetAllMocks();
    mockDeleteSession.mockResolvedValue({} as Models.Session);
    mockClient = new Client();
    mockLogger = {
      debug: vi.fn<Logger["debug"]>(),
      info: vi.fn<Logger["info"]>(),
      warn: vi.fn<Logger["warn"]>(),
      error: vi.fn<Logger["error"]>(),
    };
    repository = new AppwriteAuthRepository(
      mockClient,
      "https://api.appwrite.io/v1",
      "project",
      "database",
      "profiles",
      mockLogger,
      "wishin://callback",
    );
  });

  describe("getGoogleOAuthUrl", () => {
    it("should return the OAuth URL", async () => {
      const mockUrl = "https://appwrite.io/oauth/google";
      mockCreateOAuth2Token.mockResolvedValue(mockUrl);

      const result = await repository.getGoogleOAuthUrl();

      expect(result).toBe(mockUrl);
      expect(mockCreateOAuth2Token).toHaveBeenCalledWith({
        provider: OAuthProvider.Google,
        success: "wishin://callback",
        failure: "wishin://callback?oauth_error=true",
      });
    });

    it("should throw if Appwrite fails to generate a URL", async () => {
      mockCreateOAuth2Token.mockResolvedValue("");
      await expect(repository.getGoogleOAuthUrl()).rejects.toThrow();
    });
  });

  describe("completeGoogleOAuth", () => {
    it("should create a session from the extracted URL tokens", async () => {
      const callbackUrl = `exp://localhost:8081?userId=user-123&secret=secret-456`;
      const mockUser = { $id: "user-123", email: "test@example.com" };

      mockCreateSession.mockResolvedValue({
        $id: "session-123",
        userId: "user-123",
      } as Models.Session);
      mockGet.mockResolvedValue(mockUser as Models.User<Models.Preferences>);

      const result = await repository.completeGoogleOAuth(callbackUrl);

      expect(result.type).toBe("authenticated");
      expect(result.userId).toBe("user-123");
      expect(mockCreateSession).toHaveBeenCalledWith({
        userId: "user-123",
        secret: "secret-456",
      });
    });

    it("should fail if another account is signed in by the time the session is read (e.g. from another tab)", async () => {
      const callbackUrl = `exp://localhost:8081?userId=user-123&secret=secret-456`;
      mockCreateSession.mockResolvedValue({
        $id: "session-123",
        userId: "user-123",
      } as Models.Session);
      mockGet.mockResolvedValue({
        $id: "user-999",
        email: "other@example.com",
      } as Models.User<Models.Preferences>);

      const promise = repository.completeGoogleOAuth(callbackUrl);

      await expect(promise).rejects.toBeInstanceOf(OAuthCallbackError);
      await expect(promise).rejects.toMatchObject({
        reason: "invalid_callback",
      });
    });

    it("should throw if URL is missing userId or secret", async () => {
      const callbackUrl = `exp://localhost:8081?userId=1`;
      const promise = repository.completeGoogleOAuth(callbackUrl);

      await expect(promise).rejects.toBeInstanceOf(OAuthCallbackError);
      await expect(promise).rejects.toMatchObject({
        reason: "invalid_callback",
        message: "Google sign-in couldn't be completed. Please try again.",
        cause: expect.stringMatching(
          /Invalid OAuth2 callback: missing userId or secret/,
        ) as unknown,
      });
      expect(mockCreateSession).not.toHaveBeenCalled();
    });

    it("should surface an account conflict when Appwrite redirects with user_already_exists", async () => {
      // Real callback observed on Android when the browser held another Appwrite session
      const appwriteError = encodeURIComponent(
        JSON.stringify({
          message:
            "A user with the same id, email, or phone already exists in this project.",
          type: "user_already_exists",
          code: 409,
        }),
      );
      const callbackUrl = `appwrite-callback-project:///?error=${appwriteError}#`;

      const promise = repository.completeGoogleOAuth(callbackUrl);

      await expect(promise).rejects.toBeInstanceOf(OAuthCallbackError);
      await expect(promise).rejects.toMatchObject({
        reason: "account_conflict",
      });
      expect(mockCreateSession).not.toHaveBeenCalled();
    });

    it("should surface other Appwrite errors as provider errors without echoing the query-param message", async () => {
      const appwriteError = encodeURIComponent(
        JSON.stringify({
          message: "Provider is disabled.",
          type: "project_provider_disabled",
          code: 412,
        }),
      );
      const callbackUrl = `appwrite-callback-project://?error=${appwriteError}`;

      const promise = repository.completeGoogleOAuth(callbackUrl);

      await expect(promise).rejects.toMatchObject({
        reason: "provider_error",
        cause: { type: "project_provider_disabled" },
      });
      await expect(promise).rejects.not.toMatchObject({
        message: expect.stringContaining("Provider is disabled.") as unknown,
      });
      expect(mockCreateSession).not.toHaveBeenCalled();
    });

    it("should log only the type and code of the callback error payload", async () => {
      const appwriteError = encodeURIComponent(
        JSON.stringify({
          message: "Provider is disabled.",
          type: "project_provider_disabled",
          code: 412,
        }),
      );

      await expect(
        repository.completeGoogleOAuth(
          `appwrite-callback-project://?error=${appwriteError}`,
        ),
      ).rejects.toBeInstanceOf(OAuthCallbackError);

      expect(JSON.stringify(mockLogger.error.mock.calls)).not.toContain(
        "Provider is disabled.",
      );
    });

    it("should treat a malformed error payload or failure redirect as a provider error", async () => {
      for (const callbackUrl of [
        "appwrite-callback-project://?error=not-json",
        "appwrite-callback-project://?oauth_error=true",
      ]) {
        await expect(
          repository.completeGoogleOAuth(callbackUrl),
        ).rejects.toMatchObject({ reason: "provider_error" });
      }
      expect(mockCreateSession).not.toHaveBeenCalled();
    });
  });

  describe("register", () => {
    it("should create a new user and return AuthResult with isNewUser: true", async () => {
      const email = "test@example.com";
      const password = "Password123!";

      mockGet.mockRejectedValue(new AppwriteException("No session", 401));
      mockCreate.mockResolvedValue({
        $id: "user-123",
        email,
      } as Models.User<Models.Preferences>);

      const result = await repository.register(email, password, "testuser");

      expect(mockCreate).toHaveBeenCalledWith({
        userId: "unique-id",
        email,
        password,
        name: "testuser",
      });
      expect(mockCreateEmailPasswordSession).toHaveBeenCalledWith({
        email,
        password,
      });
      expect(result.isNewUser).toBe(true);
    });

    it("should promote an anonymous session if active", async () => {
      const email = "test@example.com";
      const password = "Password123!";
      const userId = "anonymous-123";

      mockGet.mockResolvedValueOnce({
        $id: userId,
        email: "",
      } as Models.User<Models.Preferences>);
      mockUpdateEmail.mockResolvedValue({
        $id: userId,
        email,
      } as Models.User<Models.Preferences>);
      mockUpdateName.mockResolvedValue({} as Models.User<Models.Preferences>);

      const result = await repository.register(email, password, "testuser");

      expect(mockUpdateEmail).toHaveBeenCalledWith({
        email,
        password,
      });
      expect(result.isNewUser).toBe(false);
    });
  });

  describe("login", () => {
    it("should create a session and return AuthResult", async () => {
      const email = "test@example.com";
      const password = "Password123!";

      mockGet.mockRejectedValueOnce(new AppwriteException("Unauthorized", 401));
      mockCreateEmailPasswordSession.mockResolvedValueOnce(
        {} as Models.Session,
      );
      mockGet.mockResolvedValueOnce({
        $id: "user-123",
        email,
      } as Models.User<Models.Preferences>);

      const result = await repository.login(email, password);

      expect(mockCreateEmailPasswordSession).toHaveBeenCalled();
      expect(result.email).toBe(email);
    });

    it("should not recover with a new anonymous session if login fails", async () => {
      // 1. Initial guest session state
      mockGet.mockResolvedValueOnce({
        $id: "guest-123",
        email: "",
      } as Models.User<Models.Preferences>);
      // 2. Login fails
      mockCreateEmailPasswordSession.mockRejectedValue(
        new AppwriteException("Unauthorized", 401),
      );
      mockCreateAnonymousSession.mockResolvedValue({} as Models.Session);

      // 3. Verification: Deletion happens, but no recovery attempt
      await expect(repository.login("a@b.com", "p")).rejects.toThrow();

      expect(mockGet).toHaveBeenCalledTimes(1);
      expect(mockDeleteSession).toHaveBeenCalledWith({ sessionId: "current" });
      expect(mockCreateAnonymousSession).not.toHaveBeenCalled();
    });
  });

  describe("loginAnonymously", () => {
    it("should create an anonymous session if none exists", async () => {
      mockGet.mockRejectedValueOnce(new AppwriteException("Unauthorized", 401));
      mockCreateAnonymousSession.mockResolvedValueOnce({} as Models.Session);
      mockGet.mockResolvedValueOnce({
        $id: "anon-123",
        email: "",
      } as Models.User<Models.Preferences>);

      const result = await repository.loginAnonymously();
      expect(mockCreateAnonymousSession).toHaveBeenCalled();
      expect(result.isNewUser).toBe(true);
    });

    it("should throw if a session is already active", async () => {
      const mockUser = { $id: "existing-anon", email: "" };
      mockGet.mockResolvedValue(mockUser as Models.User<Models.Preferences>);

      await expect(repository.loginAnonymously()).rejects.toThrow(
        "Creation of an anonymous session is prohibited when a session is active.",
      );

      expect(mockCreateAnonymousSession).not.toHaveBeenCalled();
    });
  });

  describe("logout", () => {
    it("should delete the current session", async () => {
      mockDeleteSession.mockResolvedValue({} as Models.Session);
      await repository.logout();
      expect(mockDeleteSession).toHaveBeenCalledWith({ sessionId: "current" });
    });

    describe("on web", () => {
      let removeItem: ReturnType<typeof vi.fn>;

      beforeEach(() => {
        removeItem = vi.fn();
        vi.stubGlobal("window", { localStorage: { removeItem } });
      });

      afterEach(() => {
        vi.unstubAllGlobals();
      });

      it("forgets the session stored for browsers without third-party cookies", async () => {
        mockDeleteSession.mockResolvedValue({} as Models.Session);
        await repository.logout();
        expect(removeItem).toHaveBeenCalledWith("cookieFallback");
      });

      it("forgets it even if the server could not delete the session", async () => {
        mockDeleteSession.mockRejectedValue(
          new AppwriteException("Unauthorized", 401),
        );
        await expect(repository.logout()).rejects.toThrow();
        expect(removeItem).toHaveBeenCalledWith("cookieFallback");
      });
    });
  });

  describe("getCurrentUserId", () => {
    it("should return userId if session is active", async () => {
      mockGet.mockResolvedValue({
        $id: "user-123",
      } as Models.User<Models.Preferences>);
      const id = await repository.getCurrentUserId();
      expect(id).toBe("user-123");
    });

    it("should return null if no session", async () => {
      mockGet.mockRejectedValue(new AppwriteException("Unauthorized", 401));
      const id = await repository.getCurrentUserId();
      expect(id).toBeNull();
    });
  });

  describe("getSessionType", () => {
    it("should return 'anonymous' for email-less user", async () => {
      mockGet.mockResolvedValue({
        $id: "guest-123",
        email: "",
      } as Models.User<Models.Preferences>);
      const type = await repository.getSessionType();
      expect(type).toBe("anonymous");
    });

    it("should return 'registered' if profile exists", async () => {
      mockGet.mockResolvedValue({
        $id: "user-123",
        email: "a@b.com",
      } as Models.User<Models.Preferences>);
      mockGetRow.mockResolvedValue({ $id: "user-123" });

      const type = await repository.getSessionType();
      expect(type).toBe("registered");
      expect(mockGetRow).toHaveBeenCalledWith({
        databaseId: "database",
        tableId: "profiles",
        rowId: "user-123",
      });
    });

    it("should return 'incomplete' if profile does not exist (404)", async () => {
      mockGet.mockResolvedValue({
        $id: "user-123",
        email: "a@b.com",
      } as Models.User<Models.Preferences>);
      mockGetRow.mockRejectedValue(new AppwriteException("Not found", 404));

      const type = await repository.getSessionType();
      expect(type).toBe("incomplete");
    });

    it("should return null if no session", async () => {
      mockGet.mockRejectedValue(new AppwriteException("Unauthorized", 401));
      const type = await repository.getSessionType();
      expect(type).toBeNull();
    });
  });
  describe("legal acceptance (ADR 037)", () => {
    const acceptance = {
      version: "2026-12-10",
      acceptedAt: "2026-12-10T11:22:33.000Z",
    };

    it("should find nothing without a session", async () => {
      mockGet.mockRejectedValue(new AppwriteException("No session", 401));

      await expect(repository.findForCurrentUser()).resolves.toBeNull();
    });

    it("should find nothing when the member never accepted", async () => {
      mockGet.mockResolvedValue({ $id: "user-1", email: "a@b.c", prefs: {} });

      await expect(repository.findForCurrentUser()).resolves.toBeNull();
    });

    it("should ignore a malformed record", async () => {
      mockGet.mockResolvedValue({
        $id: "user-1",
        email: "a@b.c",
        prefs: { legalAcceptance: { version: 7, acceptedAt: "not a date" } },
      });

      await expect(repository.findForCurrentUser()).resolves.toBeNull();
    });

    it("should read the record from the account preferences", async () => {
      mockGet.mockResolvedValue({
        $id: "user-1",
        email: "a@b.c",
        prefs: { legalAcceptance: acceptance },
      });

      await expect(repository.findForCurrentUser()).resolves.toEqual({
        version: "2026-12-10",
        acceptedAt: new Date(acceptance.acceptedAt),
      });
    });

    it("should save the record keeping the other preferences", async () => {
      mockGet.mockResolvedValue({
        $id: "user-1",
        email: "a@b.c",
        prefs: { other: "kept" },
      });
      mockUpdatePrefs.mockResolvedValue({});

      await repository.saveForMember("user-1", {
        version: "2026-12-10",
        acceptedAt: new Date(acceptance.acceptedAt),
      });

      expect(mockUpdatePrefs).toHaveBeenCalledWith({
        prefs: { other: "kept", legalAcceptance: acceptance },
      });
    });

    it("should read the saved record afterwards instead of a stale session", async () => {
      mockGet
        .mockResolvedValueOnce({ $id: "user-1", email: "a@b.c", prefs: {} })
        .mockResolvedValueOnce({
          $id: "user-1",
          email: "a@b.c",
          prefs: { legalAcceptance: acceptance },
        });
      mockUpdatePrefs.mockResolvedValue({});

      await repository.saveForMember("user-1", {
        version: "2026-12-10",
        acceptedAt: new Date(acceptance.acceptedAt),
      });

      await expect(repository.findForCurrentUser()).resolves.not.toBeNull();
    });

    it("should refuse to save without a session", async () => {
      mockGet.mockRejectedValue(new AppwriteException("No session", 401));

      await expect(
        repository.saveForMember("user-1", {
          version: "2026-12-10",
          acceptedAt: new Date(),
        }),
      ).rejects.toBeInstanceOf(InvalidOperationError);
      expect(mockUpdatePrefs).not.toHaveBeenCalled();
    });

    it("should refuse to save when another member is signed in (e.g. from another tab)", async () => {
      mockGet.mockResolvedValue({ $id: "user-2", email: "b@b.c", prefs: {} });

      await expect(
        repository.saveForMember("user-1", {
          version: "2026-12-10",
          acceptedAt: new Date(),
        }),
      ).rejects.toBeInstanceOf(InvalidOperationError);
      expect(mockUpdatePrefs).not.toHaveBeenCalled();
    });

    it("should read the signed-in member again before saving, not a cached one", async () => {
      mockGet.mockResolvedValueOnce({
        $id: "user-1",
        email: "a@b.c",
        prefs: {},
      });
      await repository.getCurrentUserId();
      mockGet.mockResolvedValueOnce({
        $id: "user-2",
        email: "b@b.c",
        prefs: {},
      });

      await expect(
        repository.saveForMember("user-1", {
          version: "2026-12-10",
          acceptedAt: new Date(),
        }),
      ).rejects.toBeInstanceOf(InvalidOperationError);
      expect(mockUpdatePrefs).not.toHaveBeenCalled();
    });
  });
});
