import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { URL } from "node:url";
import process from "node:process";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { createServer as createViteServer } from "vite";
import API_PATHS from "../../src/config/api-paths.ts";
import openBrowser from "./browser-session.mjs";

const BROWSER_PATH = process.env.BROWSER_PATH;
const { AUTH, REFRESH, CSRF, FTP, USERS } = API_PATHS;
const USER = {
    id: "alice",
    username: "Alice",
    roles: ["FTP", "NET", "DEV", "ADMIN"],
    scope: ["ADMIN", "FTP", "NET"]
};

const EXPIRED = { code: "INVALID_TOKEN", message: "Sesión caducada" };
const COOKIE_HEADERS = {
    "Set-Cookie": ["session=alice; HttpOnly; SameSite=Lax; Path=/", "refresh=alice; HttpOnly; SameSite=Lax; Path=/"]
};

function send(response, data, status = 200, headers = {}) {
    response.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers });
    response.end(JSON.stringify(data));
}

async function fill({ evaluate }, id, value) {
    await evaluate(`(() => {
        const input = document.getElementById(${JSON.stringify(id)});
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)});
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.focus();
    })()`);
}

test(
    "browser authentication, restoration, request renewal and session expiration",
    { skip: !BROWSER_PATH, timeout: 60000 },
    async () => {
        const counts = { login: 0, refresh: 0, logout: 0, reads: 0 };
        const pendingRefresh = [];
        let refreshAvailable = true;
        let refreshValid = true;
        let accessValid = true;
        let logoutAvailable = true;
        let holdRefresh = false;
        let denyReads = false;
        const gateway = createServer((request, response) => {
            void (async () => {
                const { method, url, headers } = request;
                const path = new URL(url, "http://gateway.test").pathname;
                const cookies = headers.cookie ?? "";
                if (method === "GET" && path === CSRF) {
                    send(response, { token: "csrf-token", headerName: "X-XSRF-TOKEN", parameterName: "_csrf" }, 200, {
                        "Set-Cookie": "csrf=fixture; HttpOnly; SameSite=Lax; Path=/"
                    });
                    return;
                }

                if (
                    method !== "GET" &&
                    (headers["x-xsrf-token"] !== "csrf-token" || !cookies.includes("csrf=fixture"))
                ) {
                    send(response, { code: "ACCESS_DENIED", message: "Missing CSRF" }, 403);
                    return;
                }

                if (path === REFRESH && method === "POST") {
                    counts.refresh++;
                    if (!refreshAvailable) {
                        send(
                            response,
                            { code: "UPSTREAM_UNAVAILABLE", message: "No se pudo restaurar la sesión" },
                            503
                        );
                        return;
                    }

                    if (!refreshValid || !cookies.includes("refresh=alice")) {
                        send(response, EXPIRED, 401);
                        return;
                    }

                    if (holdRefresh) {
                        pendingRefresh.push(response);
                        return;
                    }

                    accessValid = true;
                    send(response, { user: USER }, 200, COOKIE_HEADERS);
                    return;
                }

                if (path === AUTH && method === "POST") {
                    counts.login++;
                    let body = "";
                    for await (const chunk of request) {
                        body += chunk.toString();
                    }
                    const credentials = JSON.parse(body);
                    if (credentials.username === "invalid") {
                        send(
                            response,
                            {
                                code: "VALIDATION_FAILED",
                                message: "Revisa tus datos",
                                details: [{ field: "username", message: "Usuario inválido" }]
                            },
                            400
                        );
                        return;
                    }

                    assert.deepEqual(credentials, { username: "Alice", password: "fixture-password" });
                    accessValid = true;
                    refreshValid = true;
                    send(response, { user: USER }, 200, COOKIE_HEADERS);
                    return;
                }

                if (path === AUTH && method === "DELETE") {
                    counts.logout++;
                    if (!logoutAvailable) {
                        send(response, { code: "UPSTREAM_UNAVAILABLE", message: "No se pudo cerrar la sesión" }, 503);
                        return;
                    }

                    if (!accessValid || !cookies.includes("session=alice")) {
                        send(response, EXPIRED, 401);
                        return;
                    }

                    send(response, undefined, 204, {
                        "Set-Cookie": [
                            "session=; Max-Age=0; Path=/",
                            "refresh=; Max-Age=0; Path=/",
                            "csrf=; Max-Age=0; Path=/"
                        ]
                    });
                    return;
                }

                if (path === FTP && method === "GET") {
                    counts.reads++;
                    if (denyReads || !accessValid || !cookies.includes("session=alice")) {
                        send(response, EXPIRED, 401);
                        return;
                    }

                    send(response, [{ name: "Documentos", type: "DIR" }], 200, { "Data-Version": "read-v" });
                    return;
                }

                send(response, { code: "ROUTE_NOT_FOUND", message: "Ruta no encontrada" }, 404);
            })().catch((error) => send(response, { code: "FIXTURE_FAILED", message: String(error) }, 500));
        });
        gateway.listen(0, "127.0.0.1");
        await once(gateway, "listening");
        const gatewayAddress = gateway.address();
        assert.ok(gatewayAddress && typeof gatewayAddress !== "string");
        const target = `http://127.0.0.1:${gatewayAddress.port}`;
        const proxy = Object.fromEntries([AUTH, FTP, USERS].map((path) => [path, { target, changeOrigin: true }]));
        const cacheDir = await mkdtemp(join(tmpdir(), "file-explorer-web-auth-"));
        let vite;
        let browser;
        try {
            vite = await createViteServer({
                cacheDir,
                logLevel: "error",
                define: { "import.meta.env.VITE_API_URL": JSON.stringify("") },
                server: { host: "127.0.0.1", port: 0, proxy }
            });
            await vite.listen();
            const address = vite.httpServer.address();
            assert.ok(address && typeof address !== "string");
            const origin = `http://127.0.0.1:${address.port}`;
            browser = await openBrowser(BROWSER_PATH);

            await browser.navigate(`${origin}/transfers?view=active#queue`);
            await browser.waitFor(
                "location.pathname === '/login' && !document.querySelector('button[type=submit]').disabled"
            );
            assert.equal(counts.refresh, 1, "Startup restoration must be shared under StrictMode");
            await fill(browser, "login-username", "invalid");
            await fill(browser, "login-password", "fixture-password");
            await browser.click("Iniciar sesión");
            await browser.waitFor("document.querySelector('#login-username').getAttribute('aria-invalid') === 'true'");
            assert.match(
                await browser.evaluate("document.querySelector('.access-notice').textContent"),
                /VALIDATION_FAILED/
            );
            assert.equal(await browser.evaluate("document.getElementById('login-password').value"), "");
            await fill(browser, "login-username", "Alice");
            await fill(browser, "login-password", "fixture-password");
            await browser.key("Enter", "Enter", 13);
            await browser.waitFor(
                "location.pathname === '/transfers' && location.search === '?view=active' && location.hash === '#queue'"
            );
            assert.equal(
                await browser.evaluate(
                    "document.cookie.includes('alice') || localStorage.length > 0 || sessionStorage.length > 0"
                ),
                false
            );
            const restoredBeforeReload = counts.refresh;
            await browser.navigate(`${origin}/files`);
            await browser.waitFor("document.querySelector('h1')?.textContent === 'Mis archivos'");
            assert.equal(counts.refresh, restoredBeforeReload + 1);
            assert.match(await browser.evaluate("document.querySelector('.session-actions').textContent"), /Alice/);

            logoutAvailable = false;
            await browser.click("Cerrar sesión");
            await browser.waitFor("document.querySelector('.notification [role=alert]') !== null");
            assert.equal(await browser.evaluate("location.pathname"), "/files");
            await browser.evaluate("document.querySelector('.notification button').click()");
            logoutAvailable = true;
            accessValid = false;
            const logoutBefore = counts.logout;
            const refreshBeforeLogout = counts.refresh;
            await browser.click("Cerrar sesión");
            await browser.waitFor("location.pathname === '/login'");
            assert.equal(counts.logout, logoutBefore + 2);
            assert.equal(counts.refresh, refreshBeforeLogout + 1);
            assert.equal(await browser.evaluate("document.querySelector('.access-notice')"), null);

            refreshAvailable = false;
            await browser.navigate(`${origin}/files`);
            await browser.waitFor(
                "document.querySelector('.access-notice')?.textContent.includes('UPSTREAM_UNAVAILABLE')"
            );
            assert.equal(await browser.evaluate("document.getElementById('login-username').disabled"), false);
            refreshAvailable = true;
            await browser.click("Reintentar sesión");
            await browser.waitFor("!document.querySelector('.access-notice')");
            await fill(browser, "login-username", "Alice");
            await fill(browser, "login-password", "fixture-password");
            await browser.click("Iniciar sesión");
            await browser.waitFor("location.pathname === '/files'");

            await browser.navigate(`${origin}/tests/components/api.html`);
            await browser.waitFor(
                "document.querySelector('[data-fixture-ready]')?.dataset.fixtureReady === 'true' && document.querySelector('#fixture-route h1')?.textContent === 'Mis archivos'"
            );
            accessValid = false;
            holdRefresh = true;
            const refreshBeforeRequests = counts.refresh;
            const readsBeforeRequests = counts.reads;
            await browser.click("Read slow");
            await browser.click("Read slow");
            for (
                let attempt = 0;
                attempt < 100 && (pendingRefresh.length < 1 || counts.reads < readsBeforeRequests + 2);
                attempt++
            ) {
                await delay(20);
            }
            assert.equal(pendingRefresh.length, 1);
            assert.equal(counts.refresh, refreshBeforeRequests + 1);
            assert.equal(await browser.evaluate("document.querySelector('.loading-window')"), null);
            accessValid = true;
            holdRefresh = false;
            send(pendingRefresh.shift(), { user: USER }, 200, COOKIE_HEADERS);
            await browser.waitFor(
                "Number(document.querySelector('output').dataset.completed) === 2 && !document.querySelector('.loading-window')"
            );
            assert.equal(counts.reads, readsBeforeRequests + 4);
            assert.equal(counts.refresh, refreshBeforeRequests + 1);
            assert.match(await browser.evaluate("document.querySelector('output').textContent"), /read-v/);

            denyReads = true;
            const rejectedReads = counts.reads;
            const refreshBeforeRejection = counts.refresh;
            await browser.click("Read slow");
            await browser.waitFor("document.querySelector('#fixture-route #login-password') !== null");
            assert.equal(counts.reads, rejectedReads + 2);
            assert.equal(counts.refresh, refreshBeforeRejection + 1);
            assert.match(
                await browser.evaluate("document.querySelector('#fixture-route .access-notice').textContent"),
                /Tu sesión ha caducado/
            );
            denyReads = false;
            await fill(browser, "login-username", "Alice");
            await fill(browser, "login-password", "fixture-password");
            await browser.click("Iniciar sesión");
            await browser.waitFor("document.querySelector('#fixture-route h1')?.textContent === 'Mis archivos'");

            accessValid = false;
            refreshValid = false;
            await browser.click("Read slow");
            await browser.waitFor("document.querySelector('#fixture-route #login-password') !== null");
            assert.match(
                await browser.evaluate("document.querySelector('#fixture-route .access-notice').textContent"),
                /Tu sesión ha caducado/
            );
            assert.equal(await browser.evaluate("document.querySelector('.notification')"), null);
            await fill(browser, "login-username", "Alice");
            await fill(browser, "login-password", "fixture-password");
            await browser.click("Iniciar sesión");
            await browser.waitFor("document.querySelector('#fixture-route h1')?.textContent === 'Mis archivos'");

            await browser.click("Cerrar sesión");
            await browser.waitFor("document.querySelector('#fixture-route #login-password') !== null");
            assert.equal(await browser.evaluate("document.querySelector('.notification')"), null);
            assert.deepEqual(browser.errors, []);
        } finally {
            await browser?.close();
            for (const response of pendingRefresh) {
                response.destroy();
            }
            await vite?.close();
            await rm(cacheDir, { recursive: true, force: true });
            gateway.closeAllConnections();
            await new Promise((resolve) => gateway.close(resolve));
        }
    }
);
