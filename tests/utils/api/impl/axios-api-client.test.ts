import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers";
import axios, { AxiosError } from "axios";
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from "axios";
import AxiosApiClient from "../../../../src/utils/api/impl/axios-api-client.ts";
import API_PATHS from "../../../../src/config/api-paths.ts";
import { API_CONFIG } from "../../../../src/config/api.ts";
import type { FtpEntry } from "../../../../src/types/ftp.ts";

const { AUTH, REFRESH, CSRF, USERS, PASSWORD, FTP, MKDIR, COPY, MOVE, RENAME, THUMBNAIL } = API_PATHS;
const ENTRIES: FtpEntry[] = [{ name: "foto ñ.webp", type: "FILE", supportsThumbnail: true }];
const CSRF_TOKEN = { token: "csrf-token", headerName: "X-XSRF-TOKEN", parameterName: "_csrf" };
const USER = { id: "user-1", username: "tester", roles: ["FTP"] };

interface ResponseParams {
    readonly config: InternalAxiosRequestConfig;
    readonly data?: unknown;
    readonly status?: number;
    readonly headers?: AxiosResponse<unknown>["headers"];
}

function response(params: ResponseParams): AxiosResponse<unknown> {
    const { config, data, status = 200, headers = {} } = params;
    return { data, status, statusText: String(status), headers, config };
}

function createClient(adapter: AxiosAdapter) {
    const httpClient = axios.create({ adapter });
    return { httpClient, client: new AxiosApiClient({ httpClient }) };
}

function body(config: InternalAxiosRequestConfig): unknown {
    const { data } = config;
    return typeof data === "string" ? JSON.parse(data) : data;
}

test("reads root and nested directories with their opaque versions", async () => {
    const calls: InternalAxiosRequestConfig[] = [];
    const { client } = createClient(async (config) => {
        calls.push(config);
        return response({ config, data: ENTRIES, headers: { "data-version": "opaque-v1" } });
    });
    assert.deepEqual(await client.getDirectory(" "), {
        success: true,
        data: { entries: ENTRIES, version: "opaque-v1" }
    });
    await client.getDirectory("Fotos/Verano ñ");
    assert.equal(calls[0].url, FTP);
    assert.equal(calls[0].params.dir, undefined);
    assert.equal(calls[1].params.dir, "Fotos/Verano ñ");
    assert.equal(calls.length, 2);
});

test("rejects malformed entries and missing versions instead of treating HTML as directory data", async () => {
    for (const [data, headers] of [
        ["<!doctype html>", { "data-version": "v1" }],
        [[{ name: "bad", type: "OTHER" }], { "data-version": "v1" }],
        [ENTRIES, {}]
    ] as const) {
        const { client } = createClient(async (config) => response({ config, data, headers }));
        const result = await client.getDirectory();
        assert.equal(result.success, false);
        if (!result.success) {
            assert.equal(result.error.code, "INVALID_RESPONSE");
        }
    }
});

test("uses gateway web authentication, credentials and CSRF without browser-managed bearer tokens", async () => {
    const calls: InternalAxiosRequestConfig[] = [];
    const { client, httpClient } = createClient(async (config) => {
        calls.push(config);
        return response({ config, data: config.url === CSRF ? CSRF_TOKEN : { user: USER } });
    });
    assert.deepEqual(await client.login({ username: "tester", password: "password" }), {
        success: true,
        data: { user: USER }
    });
    await client.refreshToken();
    assert.deepEqual(await client.logout(), { success: true, data: undefined });
    await client.login({ username: "tester", password: "password" });
    assert.equal(httpClient.defaults.withCredentials, true);
    assert.equal(httpClient.defaults.timeout, API_CONFIG.REQUEST_TIMEOUT_MS);
    assert.deepEqual(
        calls.map(({ url }) => url),
        [CSRF, AUTH, REFRESH, AUTH, CSRF, AUTH]
    );
    const login = calls[1];
    assert.deepEqual(body(login), { username: "tester", password: "password" });
    assert.equal(login.timeout, API_CONFIG.AUTH_TIMEOUT_MS);
    assert.equal(login.headers.get("X-XSRF-TOKEN"), "csrf-token");
    assert.equal(login.headers.has("Authorization"), false);
    assert.equal(calls[2].data, undefined);
});

test("preserves remote mutation bodies, root normalization and independent move versions", async () => {
    const calls: InternalAxiosRequestConfig[] = [];
    const { client } = createClient(async (config) => {
        calls.push(config);
        if (config.url === CSRF) {
            return response({ config, data: CSRF_TOKEN });
        }

        if (config.url === MOVE) {
            return response({
                config,
                data: { origin: [], destination: ENTRIES },
                headers: { "origin-version": "origin-v", "destination-version": "target-v" }
            });
        }

        return response({ config, data: ENTRIES, headers: { "data-version": "v2" } });
    });
    await client.createDirectory({ dir: " ", name: "Nueva" });
    await client.copyEntries({ dir: "Fotos", destination: " ", entries: ENTRIES });
    const moved = await client.moveEntries({ dir: "Fotos", destination: "Copias", entries: ENTRIES });
    await client.renameEntry({ dir: "Fotos", entry: ENTRIES[0], newName: "nueva.webp" });
    await client.deleteEntries({ dir: "Fotos", entries: ENTRIES });
    assert.deepEqual(moved, {
        success: true,
        data: { origin: { entries: [], version: "origin-v" }, destination: { entries: ENTRIES, version: "target-v" } }
    });
    const mutations = calls.filter(({ url }) => url !== CSRF);
    assert.deepEqual(
        mutations.map(({ method, url }) => [method, url]),
        [
            ["post", MKDIR],
            ["post", COPY],
            ["post", MOVE],
            ["post", RENAME],
            ["delete", FTP]
        ]
    );
    assert.deepEqual(body(mutations[0]), { name: "Nueva" });
    assert.deepEqual(body(mutations[1]), { dir: "Fotos", entries: ENTRIES });
    assert.deepEqual(body(mutations[3]), { dir: "Fotos", entry: ENTRIES[0], newName: "nueva.webp" });
    assert.deepEqual(body(mutations[4]), { dir: "Fotos", entries: ENTRIES });
    assert.equal(
        mutations.every(({ headers }) => headers.get("X-XSRF-TOKEN") === "csrf-token"),
        true
    );
});

test("rejects same-directory moves before sending a request", async () => {
    const { client } = createClient(async () => {
        throw new Error("No request expected");
    });
    const result = await client.moveEntries({ dir: " ", destination: "", entries: ENTRIES });
    assert.equal(result.success, false);
    if (!result.success) {
        assert.equal(result.error.code, "INVALID_DESTINATION");
    }
});

test("keeps username and password request contracts", async () => {
    const calls: InternalAxiosRequestConfig[] = [];
    const { client } = createClient(async (config) => {
        calls.push(config);
        return response({ config, data: config.url === CSRF ? CSRF_TOKEN : { username: "new" } });
    });
    await client.updateUsername({ id: "user-1", username: " new " });
    assert.deepEqual(body(calls[1]), { id: "user-1", username: "new" });
    assert.equal(calls[1].url, USERS);
    await client.updatePassword({ currentPassword: "current", newPassword: "next" });
    assert.equal(calls[2].url, PASSWORD);
    assert.equal(calls[2].method, "patch");
    assert.deepEqual(body(calls[2]), { currentPassword: "current", newPassword: "next" });
});

test("maps thumbnail HEAD responses and encodes the complete original file name", async () => {
    const cases = [
        [200, "image/webp", "AVAILABLE"],
        [200, "image/png", "UNAVAILABLE"],
        [204, "", "UNAVAILABLE"],
        [404, "", "PENDING"]
    ] as const;
    for (const [status, contentType, expected] of cases) {
        const { client } = createClient(async (config) => {
            assert.equal(config.url, `${THUMBNAIL}/${encodeURIComponent("foto ñ.webp")}`);
            assert.equal(config.method, "head");
            assert.equal(config.params.dir, undefined);
            assert.equal(config.validateStatus?.(status), true);
            return response({ config, status, headers: { "content-type": contentType } });
        });
        assert.deepEqual(await client.getThumbnailStatus({ dir: " ", name: "foto ñ.webp" }), {
            success: true,
            data: expected
        });
    }
});

test("preserves server codes, messages, status and singular or array validation details", async () => {
    const details = [{ field: "name", message: "Nombre no válido" }, { message: "Detalle general" }];
    for (const errorBody of [
        { code: "VALIDATION_FAILED", message: "Revisar datos", details },
        { code: "UPSTREAM_TIMEOUT", message: "Tiempo agotado", details: details[0] }
    ]) {
        const { client } = createClient(async (config) => {
            throw new AxiosError(
                "HTTP failure",
                "ERR_BAD_RESPONSE",
                config,
                undefined,
                response({ config, data: JSON.stringify(errorBody), status: 503 })
            );
        });
        assert.deepEqual(await client.getDirectory(), { success: false, error: { ...errorBody, status: 503 } });
    }
});

test("handles unstructured HTTP failures, transport failures, timeouts and expected cancellation", async () => {
    for (const [failureCode, expectedCode] of [
        ["ERR_NETWORK", "NETWORK_ERROR"],
        ["ECONNABORTED", "NETWORK_ERROR"],
        ["ERR_CANCELED", "REQUEST_CANCELLED"]
    ]) {
        const { client } = createClient(async () => {
            throw new AxiosError("Transport failure", failureCode);
        });
        const result = await client.getDirectory();
        assert.equal(result.success, false);
        if (!result.success) {
            assert.equal(result.error.code, expectedCode);
        }
    }

    for (const [status, expectedCode] of [
        [502, "NETWORK_ERROR"],
        [401, "HTTP_ERROR"]
    ] as const) {
        const { client } = createClient(async (config) => {
            throw new AxiosError(
                "HTTP failure",
                "ERR_BAD_RESPONSE",
                config,
                undefined,
                response({ config, data: "<html>Unavailable</html>", status })
            );
        });
        const result = await client.getDirectory();
        assert.equal(result.success, false);
        if (!result.success) {
            assert.equal(result.error.code, expectedCode);
            assert.equal(result.error.status, status);
        }
    }
});

test("shares one CSRF bootstrap across concurrent writes", async () => {
    let csrfRequests = 0;
    let release!: () => void;
    const { client } = createClient(async (config) => {
        if (config.url === CSRF) {
            csrfRequests++;
            await new Promise<void>((resolve) => {
                release = resolve;
            });
            return response({ config, data: CSRF_TOKEN });
        }

        assert.equal(config.headers.get("X-XSRF-TOKEN"), "csrf-token");
        return response({ config, data: ENTRIES, headers: { "data-version": "v1" } });
    });
    const first = client.createDirectory({ name: "A" });
    const second = client.createDirectory({ name: "B" });
    await new Promise<void>((resolve) => setImmediate(resolve));
    assert.equal(csrfRequests, 1);
    release();
    const results = await Promise.all([first, second]);
    assert.equal(
        results.every(({ success }) => success),
        true
    );
});

test("retries failed CSRF bootstrap on the next call without sending the first mutation", async () => {
    let csrfRequests = 0;
    let mutations = 0;
    const { client } = createClient(async (config) => {
        if (config.url === CSRF) {
            if (++csrfRequests === 1) {
                throw new AxiosError("Network unavailable", "ERR_NETWORK");
            }

            return response({ config, data: CSRF_TOKEN });
        }

        mutations++;
        return response({ config, data: ENTRIES, headers: { "data-version": "v1" } });
    });
    assert.equal((await client.createDirectory({ name: "A" })).success, false);
    assert.equal(mutations, 0);
    assert.equal((await client.createDirectory({ name: "B" })).success, true);
    assert.equal(csrfRequests, 2);
    assert.equal(mutations, 1);
});

test("invalidates rejected CSRF state for the next call without replaying a mutation", async () => {
    let csrfRequests = 0;
    let mutations = 0;
    const { client } = createClient(async (config) => {
        if (config.url === CSRF) {
            csrfRequests++;
            return response({ config, data: CSRF_TOKEN });
        }

        if (++mutations === 1) {
            throw new AxiosError(
                "Forbidden",
                "ERR_BAD_REQUEST",
                config,
                undefined,
                response({ config, data: { code: "ACCESS_DENIED", message: "Acceso denegado" }, status: 403 })
            );
        }

        return response({ config, data: ENTRIES, headers: { "data-version": "v1" } });
    });
    assert.deepEqual(await client.createDirectory({ name: "A" }), {
        success: false,
        error: { code: "ACCESS_DENIED", message: "Acceso denegado", status: 403 }
    });
    assert.equal(mutations, 1);
    assert.equal((await client.createDirectory({ name: "B" })).success, true);
    assert.equal(csrfRequests, 2);
});
