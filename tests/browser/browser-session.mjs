import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout, clearTimeout } from "node:timers";
import { setTimeout as delay } from "node:timers/promises";

async function openBrowser(executable) {
    const profile = await mkdtemp(join(tmpdir(), "file-explorer-web-browser-"));
    const browser = spawn(
        executable,
        [
            "--headless",
            "--no-sandbox",
            "--disable-dev-shm-usage",
            "--remote-debugging-port=0",
            `--user-data-dir=${profile}`,
            "about:blank"
        ],
        { stdio: ["ignore", "ignore", "pipe"] }
    );
    try {
        const endpoint = await new Promise((resolve, reject) => {
            let output = "";
            const timeout = setTimeout(() => reject(new Error("Browser startup timed out")), 10000);
            browser.once("error", (error) => {
                clearTimeout(timeout);
                reject(error);
            });
            browser.once("exit", (code) => {
                clearTimeout(timeout);
                reject(new Error(`Browser exited: ${code}`));
            });
            browser.stderr.on("data", (chunk) => {
                output += chunk.toString();
                const match = output.match(/DevTools listening on (ws:\/\/[^\s]+)/);
                if (match) {
                    clearTimeout(timeout);
                    resolve(match[1]);
                }
            });
        });
        const socket = new globalThis.WebSocket(endpoint);
        await new Promise((resolve, reject) => {
            socket.addEventListener("open", resolve, { once: true });
            socket.addEventListener("error", reject, { once: true });
        });
        const pending = new Map();
        const errors = [];
        let nextId = 0;
        socket.addEventListener("message", ({ data }) => {
            const { id, method, params, error, result } = JSON.parse(data);
            if (method === "Runtime.exceptionThrown") {
                errors.push(
                    params.exceptionDetails.text + ": " + (params.exceptionDetails.exception?.description ?? "")
                );
            }

            const request = pending.get(id);
            if (request) {
                pending.delete(id);
                clearTimeout(request.timeout);
                if (error) {
                    request.reject(new Error(JSON.stringify(error)));
                    return;
                }

                request.resolve(result);
            }
        });
        function send(method, params = {}, sessionId) {
            return new Promise((resolve, reject) => {
                const id = ++nextId;
                const timeout = setTimeout(() => {
                    pending.delete(id);
                    reject(new Error(`CDP timeout: ${method}`));
                }, 10000);
                pending.set(id, { resolve, reject, timeout });
                socket.send(JSON.stringify({ id, method, params, sessionId }));
            });
        }

        const { targetId } = await send("Target.createTarget", { url: "about:blank" });
        const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
        const command = (method, params) => send(method, params, sessionId);
        await command("Page.enable");
        await command("Runtime.enable");
        const evaluate = async (expression) => {
            const { result, exceptionDetails } = await command("Runtime.evaluate", {
                expression,
                returnByValue: true,
                awaitPromise: true
            });
            if (exceptionDetails) {
                throw new Error(result.description ?? exceptionDetails.text);
            }

            return result.value;
        };
        const waitFor = async (expression) => {
            for (let attempt = 0; attempt < 100; attempt++) {
                if (await evaluate(expression)) {
                    return;
                }

                await delay(50);
            }

            throw new Error(`Condition did not become true: ${expression}`);
        };
        return {
            command,
            evaluate,
            waitFor,
            errors,
            navigate: async (url) => {
                await command("Page.navigate", { url });
                await waitFor("document.readyState === 'complete' && document.querySelector('h1') !== null");
            },
            async click(text) {
                return evaluate(`(() => {
                    const element = Array.from(document.querySelectorAll('button, a')).find(({ textContent }) => textContent.trim() === ${JSON.stringify(text)});
                    if (!element) {
                        throw new Error('Control not found');
                    }

                    element.focus();
                    element.click();
                })()`);
            },
            key: async (key, code, windowsVirtualKeyCode) => {
                await command("Input.dispatchKeyEvent", { type: "keyDown", key, code, windowsVirtualKeyCode });
                if (key === "Enter") {
                    await command("Input.dispatchKeyEvent", {
                        type: "char",
                        text: "\r",
                        key,
                        code,
                        windowsVirtualKeyCode
                    });
                }

                await command("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode });
            },
            close: async () => {
                socket.close();
                const exited = new Promise((resolve) => browser.once("exit", resolve));
                browser.kill();
                await exited;
                await rm(profile, { recursive: true, force: true });
            }
        };
    } catch (error) {
        browser.kill();
        await rm(profile, { recursive: true, force: true });
        throw error;
    }
}

export default openBrowser;
