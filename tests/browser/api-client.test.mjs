import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { URL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import process from "node:process";
import { test } from "node:test";
import { createServer as createViteServer } from "vite";
import API_PATHS from "../../src/config/api-paths.ts";
import openBrowser from "./browser-session.mjs";

const BROWSER_PATH = process.env.BROWSER_PATH;
const ENTRIES = [{ name: "Documentos", type: "DIR" }];
const { AUTH, REFRESH, CSRF, FTP, MKDIR, USERS } = API_PATHS;

function send(response, data, status = 200, headers = {}) {
    response.writeHead(status, { "Content-Type": "application/json", ...headers });
    response.end(JSON.stringify(data));
}

test(
    "public gateway proxy, HttpOnly cookies and centralized request execution",
    { skip: !BROWSER_PATH, timeout: 45000 },
    async () => {
        const pending = [];
        const calls = [];
        async function waitForPending(count) {
            for (let attempt = 0; attempt < 100; attempt++) {
                if (pending.length >= count) {
                    return;
                }

                await delay(20);
            }

            throw new Error("Gateway did not receive the expected pending requests");
        }

        const gateway = createServer((request, response) => {
            void (async () => {
                const { url, method, headers } = request;
                const target = new URL(url, "http://gateway.test");
                calls.push({ path: target.pathname, method });
                if (method === "GET" && target.pathname === CSRF) {
                    send(response, { headerName: "X-XSRF-TOKEN", token: "csrf-token", parameterName: "_csrf" }, 200, {
                        "Set-Cookie": "csrf=fixture-csrf; HttpOnly; SameSite=Lax; Path=/"
                    });
                    return;
                }

                if (method === "POST") {
                    let body = "";
                    for await (const chunk of request) {
                        body += chunk.toString();
                    }

                    if (headers["x-xsrf-token"] !== "csrf-token" || !headers.cookie?.includes("csrf=fixture-csrf")) {
                        send(response, { code: "ACCESS_DENIED", message: "Missing CSRF" }, 403);
                        return;
                    }

                    if (target.pathname === REFRESH) {
                        send(response, { code: "AUTHENTICATION_REQUIRED", message: "Autenticación requerida" }, 401);
                        return;
                    }

                    if (target.pathname === AUTH) {
                        assert.deepEqual(JSON.parse(body), { username: "tester", password: "fixture-password" });
                        send(response, { user: { id: "user-1", username: "tester", roles: ["FTP"] } }, 200, {
                            "Set-Cookie": "session=fixture-session; HttpOnly; SameSite=Lax; Path=/"
                        });
                        return;
                    }

                    if (target.pathname === MKDIR) {
                        assert.ok(headers.cookie?.includes("session=fixture-session"));
                        assert.deepEqual(JSON.parse(body), { name: "Nueva" });
                        send(response, ENTRIES, 201, { "Data-Version": "created-v2" });
                        return;
                    }
                }

                if (method === "GET" && target.pathname === FTP) {
                    if (!headers.cookie?.includes("session=fixture-session")) {
                        send(response, { code: "AUTHENTICATION_REQUIRED", message: "Autenticación requerida" }, 401);
                        return;
                    }

                    if (target.searchParams.get("dir")?.startsWith("slow-")) {
                        pending.push(response);
                        return;
                    }

                    send(
                        response,
                        {
                            code: "VALIDATION_FAILED",
                            message: "Revisar datos",
                            details: [{ field: "dir", message: "Directorio no válido" }]
                        },
                        400
                    );
                    return;
                }

                send(response, { code: "ROUTE_NOT_FOUND", message: "Ruta no encontrada" }, 404);
            })().catch((error) => {
                send(response, { code: "FIXTURE_FAILURE", message: String(error) }, 500);
            });
        });
        gateway.listen(0, "127.0.0.1");
        await once(gateway, "listening");
        const address = gateway.address();
        assert.ok(address && typeof address !== "string");
        const target = `http://127.0.0.1:${address.port}`;
        const proxy = Object.fromEntries([AUTH, FTP, USERS].map((path) => [path, { target, changeOrigin: true }]));
        const cacheDir = await mkdtemp(join(tmpdir(), "file-explorer-web-api-"));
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
            const viteAddress = vite.httpServer.address();
            assert.ok(viteAddress && typeof viteAddress !== "string");
            browser = await openBrowser(BROWSER_PATH);
            await browser.navigate(`http://127.0.0.1:${viteAddress.port}/tests/components/api.html`);
            await browser.waitFor("document.querySelector('[data-fixture-ready]')?.dataset.fixtureReady === 'true'");
            await browser.click("Login");
            await browser.waitFor("document.querySelector('output').textContent.includes('tester')");
            assert.equal(
                await browser.evaluate(
                    "document.cookie.includes('fixture-session') || document.cookie.includes('fixture-csrf')"
                ),
                false
            );
            assert.equal(
                calls.filter(({ path }) => path === CSRF).length,
                1,
                "StrictMode must not register duplicate CSRF interceptors"
            );

            await browser.click("Read slow");
            await browser.click("Read slow");
            await browser.waitFor("document.querySelector('.loading-window') !== null");
            await waitForPending(2);
            send(pending.shift(), ENTRIES, 200, { "Data-Version": "first-v" });
            await browser.waitFor("document.querySelector('output').textContent.includes('first-v')");
            assert.equal(await browser.evaluate("document.querySelector('.loading-window') !== null"), true);
            send(pending.shift(), ENTRIES, 200, { "Data-Version": "second-v" });
            await browser.waitFor(
                "!document.querySelector('.loading-window') && document.querySelector('output').textContent.includes('second-v')"
            );

            await browser.click("Read background");
            await browser.waitFor("document.querySelector('output').textContent === 'pending'");
            assert.equal(await browser.evaluate("document.querySelector('.loading-window')"), null);
            await waitForPending(1);
            send(pending.shift(), ENTRIES, 200, { "Data-Version": "background-v" });
            await browser.waitFor("document.querySelector('output').textContent.includes('background-v')");

            await browser.click("Read error");
            await browser.waitFor("document.querySelector('.notification [role=alert]') !== null");
            assert.match(
                await browser.evaluate("document.querySelector('.notification').textContent"),
                /VALIDATION_FAILED/
            );
            assert.match(
                await browser.evaluate("document.querySelector('.notification').textContent"),
                /dir: Directorio no válido/
            );
            assert.deepEqual(JSON.parse(await browser.evaluate("document.querySelector('output').textContent")), {
                success: false,
                error: {
                    code: "VALIDATION_FAILED",
                    message: "Revisar datos",
                    details: [{ field: "dir", message: "Directorio no válido" }],
                    status: 400
                }
            });
            await browser.evaluate("document.querySelector('.notification button').click()");
            await browser.waitFor("!document.querySelector('.notification')");
            for (const label of ["Background error", "Silent error"]) {
                const completed = await browser.evaluate("Number(document.querySelector('output').dataset.completed)");
                await browser.click(label);
                await browser.waitFor(`Number(document.querySelector('output').dataset.completed) > ${completed}`);
                assert.match(
                    await browser.evaluate("document.querySelector('output').textContent"),
                    /VALIDATION_FAILED/
                );
                assert.equal(await browser.evaluate("document.querySelector('.notification')"), null);
            }

            await browser.click("Visible background error");
            await browser.waitFor("document.querySelector('.notification') !== null");
            await browser.evaluate("document.querySelector('.notification button').click()");
            await browser.waitFor("!document.querySelector('.notification')");
            await browser.click("Create directory");
            await browser.waitFor("document.querySelector('output').textContent.includes('created-v2')");
            assert.equal(calls.filter(({ path }) => path === CSRF).length, 1);
            await browser.click("Throw callback");
            await browser.waitFor(
                "document.querySelector('output').textContent === 'callback-error' && !document.querySelector('.loading-window')"
            );
            await browser.click("Cancelled request");
            await browser.waitFor("document.querySelector('output').textContent.includes('REQUEST_CANCELLED')");
            assert.equal(await browser.evaluate("document.querySelector('.notification')"), null);
            assert.deepEqual(browser.errors, []);
        } finally {
            await browser?.close();
            for (const response of pending) {
                response.destroy();
            }

            await vite?.close();
            await rm(cacheDir, { recursive: true, force: true });
            gateway.closeAllConnections();
            await new Promise((resolve) => gateway.close(resolve));
        }
    }
);
