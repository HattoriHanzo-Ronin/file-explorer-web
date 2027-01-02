import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers";
import axios from "axios";
import type ApiClient from "../../../../src/utils/api/api-client.ts";
import AxiosApiClient from "../../../../src/utils/api/impl/axios-api-client.ts";
import CookieAuthManager from "../../../../src/utils/auth/impl/cookie-auth-manager.ts";
import type { ApiResponse } from "../../../../src/types/api-response.ts";
import type { ApiError } from "../../../../src/types/api-error.ts";
import type { AuthUser, LoginResponse } from "../../../../src/types/auth.ts";

const ALICE: AuthUser = { id: "alice", username: "Alice", roles: ["FTP"] };
const EXPIRED: ApiError = { code: "INVALID_TOKEN", message: "Sesión caducada", status: 401 };
const NETWORK: ApiError = { code: "NETWORK_ERROR", message: "Sin conexión" };

function authenticated(user = ALICE): ApiResponse<LoginResponse> {
    return { success: true, data: { user } };
}

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((resolvePending) => {
        resolve = resolvePending;
    });
    return { promise, resolve };
}

async function tick(): Promise<void> {
    await new Promise<void>((resolve) => setImmediate(resolve));
}

function createManager(overrides: Partial<ApiClient> = {}) {
    const state: { authenticated: boolean; user: AuthUser | null } = { authenticated: false, user: null };
    const directory = { entries: [], version: "v1" };
    const apiClient: ApiClient = {
        login: async () => authenticated(),
        refreshToken: async () => authenticated(),
        logout: async () => ({ success: true, data: undefined }),
        getDirectory: async () => ({ success: true, data: directory }),
        getThumbnailStatus: async () => ({ success: true, data: "UNAVAILABLE" }),
        createDirectory: async () => ({ success: true, data: directory }),
        copyEntries: async () => ({ success: true, data: directory }),
        moveEntries: async () => ({ success: true, data: { origin: directory, destination: directory } }),
        renameEntry: async () => ({ success: true, data: directory }),
        deleteEntries: async () => ({ success: true, data: directory }),
        updateUsername: async () => ({ success: true, data: { username: "Alice" } }),
        updatePassword: async () => ({ success: true, data: undefined }),
        ...overrides
    };
    const manager = new CookieAuthManager({
        apiClient,
        setIsAuthenticated: (value) => {
            state.authenticated = typeof value === "function" ? value(state.authenticated) : value;
        },
        setUser: (value) => {
            state.user = typeof value === "function" ? value(state.user) : value;
        }
    });
    return { manager, state };
}

test("login publishes the complete user and advances the session revision", async () => {
    const { manager, state } = createManager();
    const revision = manager.getRevision();
    assert.deepEqual(await manager.login({ username: "Alice", password: "password" }), { success: true });
    assert.deepEqual(state, { authenticated: true, user: ALICE });
    assert.equal(manager.getRevision(), revision + 1);
});

test("shares one refresh and reuses its result for a late unauthorized request", async () => {
    const pending = deferred<ApiResponse<LoginResponse>>();
    let calls = 0;
    const { manager, state } = createManager({
        refreshToken: async () => {
            calls++;
            return pending.promise;
        }
    });
    const revision = manager.getRevision();
    const first = manager.restoreSessionResult({ requestRevision: revision });
    const second = manager.restoreSessionResult({ requestRevision: revision });
    assert.equal(calls, 1);
    pending.resolve(authenticated());
    assert.deepEqual(await Promise.all([first, second]), [{ success: true }, { success: true }]);
    assert.deepEqual(await manager.restoreSessionResult({ requestRevision: revision }), { success: true });
    assert.equal(calls, 1);
    assert.deepEqual(state, { authenticated: true, user: ALICE });
});

test("keeps a known session on refresh connection failure and permits a retry", async () => {
    let calls = 0;
    const { manager, state } = createManager({
        refreshToken: async () => (++calls === 1 ? { success: false, error: NETWORK } : authenticated())
    });
    await manager.login({ username: "Alice", password: "password" });
    assert.deepEqual(await manager.restoreSessionResult(), { success: false, error: NETWORK });
    assert.deepEqual(state, { authenticated: true, user: ALICE });
    assert.deepEqual(await manager.restoreSessionResult(), { success: true });
    assert.equal(calls, 2);
});

test("rejected refresh clears authentication and does not repeat for an old revision", async () => {
    let calls = 0;
    const { manager, state } = createManager({
        refreshToken: async () => {
            calls++;
            return { success: false, error: EXPIRED };
        }
    });
    await manager.login({ username: "Alice", password: "password" });
    const revision = manager.getRevision();
    assert.deepEqual(await manager.restoreSessionResult(), { success: false, error: EXPIRED });
    assert.deepEqual(state, { authenticated: false, user: null });
    assert.deepEqual(await manager.restoreSessionResult({ requestRevision: revision }), { success: false });
    assert.equal(calls, 1);
});

test("login waits for a pending restoration before sending credentials", async () => {
    const pending = deferred<ApiResponse<LoginResponse>>();
    const calls: string[] = [];
    const { manager, state } = createManager({
        refreshToken: async () => {
            calls.push("refresh");
            return pending.promise;
        },
        login: async () => {
            calls.push("login");
            return authenticated();
        }
    });
    const restoring = manager.restoreSessionResult();
    const loggingIn = manager.login({ username: "Alice", password: "password" });
    await tick();
    assert.deepEqual(calls, ["refresh"]);
    pending.resolve({ success: false, error: EXPIRED });
    await restoring;
    assert.deepEqual(await loggingIn, { success: true });
    assert.deepEqual(calls, ["refresh", "login"]);
    assert.equal(state.authenticated, true);
});

test("a delayed restoration cannot authenticate after logout", async () => {
    const pending = deferred<ApiResponse<LoginResponse>>();
    const { manager, state } = createManager({ refreshToken: () => pending.promise });
    const restoring = manager.restoreSessionResult();
    assert.equal((await manager.logout()).success, true);
    pending.resolve(authenticated());
    const result = await restoring;
    assert.equal(result.success, false);
    if (!result.success) {
        assert.equal(result.error?.code, "SESSION_INVALIDATED");
    }

    assert.deepEqual(state, { authenticated: false, user: null });
});

test("an outdated login cannot replace a completed authentication", async () => {
    const pending = deferred<ApiResponse<LoginResponse>>();
    const user: AuthUser = { id: "bob", username: "Bob", roles: ["FTP"] };
    const { manager, state } = createManager({
        login: async ({ username }) => (username === "Alice" ? pending.promise : authenticated(user))
    });
    const first = manager.login({ username: "Alice", password: "password" });
    assert.deepEqual(await manager.login({ username: "Bob", password: "password" }), { success: true });
    pending.resolve(authenticated());
    const result = await first;
    assert.equal(result.success, false);
    if (!result.success) {
        assert.equal(result.error.code, "SESSION_INVALIDATED");
    }

    assert.deepEqual(state, { authenticated: true, user });
});

test("retains login validation failures for the form", async () => {
    const error: ApiError = {
        code: "VALIDATION_FAILED",
        message: "Datos incorrectos",
        status: 400,
        details: [{ field: "username", message: "Usuario inválido" }]
    };
    const { manager, state } = createManager({ login: async () => ({ success: false, error }) });
    assert.deepEqual(await manager.login({ username: "Alice", password: "password" }), { success: false, error });
    assert.deepEqual(state, { authenticated: false, user: null });
});

test("an absent saved session stays anonymous without an expiration error", async () => {
    const { manager, state } = createManager({ refreshToken: async () => ({ success: false, error: EXPIRED }) });
    assert.deepEqual(await manager.restoreSessionResult(), { success: false, error: EXPIRED });
    assert.deepEqual(state, { authenticated: false, user: null });
});

test("logout renews once when access has expired and then revokes the cookies", async () => {
    const calls: string[] = [];
    let logoutCalls = 0;
    const { manager, state } = createManager({
        logout: async () => {
            calls.push("logout");
            return ++logoutCalls === 1 ? { success: false, error: EXPIRED } : { success: true, data: undefined };
        },
        refreshToken: async () => {
            calls.push("refresh");
            return authenticated();
        }
    });
    await manager.login({ username: "Alice", password: "password" });
    assert.deepEqual(await manager.logout(), { success: true, data: undefined });
    assert.deepEqual(calls, ["logout", "refresh", "logout"]);
    assert.equal(state.authenticated, false);
});

test("logout stops after a rejected refresh or a second unauthorized revocation", async () => {
    for (const refreshSucceeds of [false, true]) {
        let refreshCalls = 0;
        let logoutCalls = 0;
        const { manager, state } = createManager({
            logout: async () => {
                logoutCalls++;
                return { success: false, error: EXPIRED };
            },
            refreshToken: async () => {
                refreshCalls++;
                return refreshSucceeds ? authenticated() : { success: false, error: EXPIRED };
            }
        });
        await manager.login({ username: "Alice", password: "password" });
        assert.deepEqual(await manager.logout(), { success: false, error: EXPIRED });
        assert.equal(refreshCalls, 1);
        assert.equal(logoutCalls, refreshSucceeds ? 2 : 1);
        assert.equal(state.authenticated, false);
    }
});

test("a failed logout keeps the current session available and allows another attempt", async () => {
    let calls = 0;
    const { manager, state } = createManager({
        logout: async () => (++calls === 1 ? { success: false, error: NETWORK } : { success: true, data: undefined })
    });
    await manager.login({ username: "Alice", password: "password" });
    assert.deepEqual(await manager.logout(), { success: false, error: NETWORK });
    assert.equal(state.authenticated, true);
    assert.deepEqual(state.user, ALICE);
    assert.equal((await manager.logout()).success, true);
    assert.equal(state.authenticated, false);
});

test("preserves gateway authentication responses without applying a client role filter", async () => {
    const user = {
        id: "administrator",
        username: "Administrator",
        roles: ["FTP", "NET", "DEV", "ADMIN"],
        scope: ["ADMIN", "FTP", "NET"]
    };
    const client = new AxiosApiClient({
        httpClient: axios.create({
            async adapter(config) {
                return {
                    config,
                    status: 200,
                    statusText: "OK",
                    headers: {},
                    data: config.url?.endsWith("/csrf")
                        ? { token: "csrf", headerName: "X-XSRF-TOKEN", parameterName: "_csrf" }
                        : { user }
                };
            }
        })
    });
    const { manager, state } = createManager({
        login: (credentials) => client.login(credentials),
        refreshToken: () => client.refreshToken()
    });
    assert.deepEqual(await manager.login({ username: "Administrator", password: "password" }), { success: true });
    assert.deepEqual(state.user, user);
    assert.equal(state.authenticated, true);
    manager.clearSession();
    assert.deepEqual(await manager.restoreSessionResult(), { success: true });
    assert.deepEqual(state.user, user);
    assert.equal(state.authenticated, true);
});
