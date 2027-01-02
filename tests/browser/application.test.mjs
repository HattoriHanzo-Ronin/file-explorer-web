import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import process from "node:process";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { Buffer } from "node:buffer";
import openBrowser from "./browser-session.mjs";

const BROWSER_PATH = process.env.BROWSER_PATH;
const APP_URL = process.env.APP_URL ?? "http://127.0.0.1:5173";
const SCREENSHOT_DIR = process.env.SCREENSHOT_DIR;

async function screenshot(browser, name) {
    if (!SCREENSHOT_DIR) {
        return;
    }

    await mkdir(SCREENSHOT_DIR, { recursive: true });
    const { data } = await browser.command("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
    await writeFile(join(SCREENSHOT_DIR, `${name}.png`), Buffer.from(data, "base64"));
}

test("web layout, navigation and shared UI", { skip: !BROWSER_PATH, timeout: 60000 }, async (suite) => {
    const browser = await openBrowser(BROWSER_PATH);
    try {
        await suite.test("desktop layout, automatic color scheme and dialog keyboard focus", async () => {
            await browser.command("Emulation.setDeviceMetricsOverride", {
                width: 1440,
                height: 1000,
                deviceScaleFactor: 1,
                mobile: false
            });
            await browser.command("Emulation.setEmulatedMedia", {
                features: [{ name: "prefers-color-scheme", value: "light" }]
            });
            await browser.navigate(APP_URL);
            assert.equal(await browser.evaluate("document.querySelector('h1').textContent"), "Tu espacio de archivos");
            assert.equal(await browser.evaluate("document.documentElement.scrollWidth <= innerWidth"), true);
            assert.equal(
                await browser.evaluate("getComputedStyle(document.querySelector('.menu-toggle')).display"),
                "none"
            );
            await screenshot(browser, "desktop-light");
            await browser.click("Sobre este espacio");
            await browser.waitFor("document.querySelector('.app-dialog').open");
            assert.equal(
                await browser.evaluate("document.querySelector('.app-dialog').contains(document.activeElement)"),
                true
            );
            await browser.key("Tab", "Tab", 9);
            assert.equal(
                await browser.evaluate("document.querySelector('.app-dialog').contains(document.activeElement)"),
                true
            );
            await browser.key("Escape", "Escape", 27);
            await browser.waitFor("!document.querySelector('.app-dialog').open");
            assert.match(await browser.evaluate("document.activeElement.textContent"), /Sobre este espacio/);
            await browser.command("Emulation.setEmulatedMedia", {
                features: [{ name: "prefers-color-scheme", value: "dark" }]
            });
            assert.equal(await browser.evaluate("document.querySelector('[aria-label=Tema]')"), null);
            assert.equal(await browser.evaluate("document.documentElement.hasAttribute('data-theme')"), false);
            await browser.waitFor("getComputedStyle(document.documentElement).colorScheme === 'dark'");
            assert.equal(await browser.evaluate("getComputedStyle(document.body).backgroundColor"), "rgb(11, 14, 13)");
            assert.equal(
                await browser.evaluate("getComputedStyle(document.querySelector('.button-primary')).color"),
                "rgb(16, 37, 24)"
            );
            await screenshot(browser, "desktop-dark");
            await browser.command("Emulation.setEmulatedMedia", {
                features: [{ name: "prefers-color-scheme", value: "light" }]
            });
            await browser.waitFor("getComputedStyle(document.documentElement).colorScheme === 'light'");
            assert.equal(
                await browser.evaluate("getComputedStyle(document.body).backgroundColor"),
                "rgb(245, 247, 245)"
            );
        });
        await suite.test("protected routes, browser history and unknown locations", async () => {
            await browser.navigate(`${APP_URL}/files`);
            await browser.waitFor("location.pathname === '/login'");
            assert.match(await browser.evaluate("document.querySelector('h1').textContent"), /conexión/);
            assert.equal(await browser.evaluate("document.querySelectorAll('input[type=password]').length"), 1);
            await browser.navigate(`${APP_URL}/transfers`);
            await browser.waitFor("location.pathname === '/login'");
            await browser.click("Volver al inicio");
            await browser.waitFor("location.pathname === '/'");
            await browser.evaluate("history.back()");
            await browser.waitFor("location.pathname === '/login'");
            await browser.navigate(`${APP_URL}/not-a-route`);
            assert.equal(await browser.evaluate("document.querySelector('h1').textContent"), "Este lugar no existe");
            await browser.click("Volver al inicio");
            await browser.waitFor("location.pathname === '/'");
        });
        await suite.test("mobile menu focus, closing and narrow-screen layout", async () => {
            for (const width of [320, 390, 768]) {
                await browser.command("Emulation.setDeviceMetricsOverride", {
                    width,
                    height: 844,
                    deviceScaleFactor: 1,
                    mobile: true
                });
                assert.equal(
                    await browser.evaluate("document.documentElement.scrollWidth <= innerWidth"),
                    true,
                    `Overflow at ${width}px`
                );
            }

            await browser.evaluate(
                "document.querySelector('[aria-label=\"Abrir menú\"]').focus(); document.querySelector('[aria-label=\"Abrir menú\"]').click()"
            );
            await browser.waitFor("document.querySelector('.mobile-navigation')?.open");
            assert.equal(
                await browser.evaluate("document.querySelector('.mobile-navigation').contains(document.activeElement)"),
                true
            );
            await browser.key("Escape", "Escape", 27);
            await browser.waitFor("!document.querySelector('.mobile-navigation')");
            assert.equal(await browser.evaluate("document.activeElement.getAttribute('aria-label')"), "Abrir menú");
            await browser.evaluate("document.querySelector('[aria-label=\"Abrir menú\"]').click()");
            await browser.waitFor("document.querySelector('.mobile-navigation')?.open");
            await browser.command("Emulation.setDeviceMetricsOverride", {
                width: 1440,
                height: 900,
                deviceScaleFactor: 1,
                mobile: false
            });
            await browser.waitFor("!document.querySelector('.mobile-navigation')");
            await browser.command("Emulation.setDeviceMetricsOverride", {
                width: 390,
                height: 844,
                deviceScaleFactor: 1,
                mobile: true
            });
            await browser.evaluate("document.querySelector('[aria-label=\"Abrir menú\"]').click()");
            await browser.waitFor("document.querySelector('.mobile-navigation')?.open");
            await browser.evaluate("document.querySelector('.mobile-navigation a[href=\"/files\"]').click()");
            await browser.waitFor("location.pathname === '/login' && !document.querySelector('.mobile-navigation')");
            await browser.command("Emulation.setEmulatedMedia", {
                features: [{ name: "prefers-color-scheme", value: "light" }]
            });
            await browser.navigate(APP_URL);
            await browser.waitFor("document.activeElement.id === 'main-content'");
            await browser.command("Emulation.setDeviceMetricsOverride", {
                width: 390,
                height: 844,
                deviceScaleFactor: 1,
                mobile: true
            });
            await screenshot(browser, "mobile-light");
        });
        await suite.test("reusable dialogs, notifications, loading and authenticated navigation", async () => {
            await browser.navigate(`${APP_URL}/tests/components/index.html`);
            await browser.waitFor("document.querySelector('button')?.textContent === 'Open dialog'");
            await browser.click("Open disabled dialog");
            await browser.waitFor("document.querySelector('dialog').open");
            assert.equal(
                await browser.evaluate("document.querySelector('.dialog-actions .button-primary').disabled"),
                true
            );
            await browser.key("Escape", "Escape", 27);
            await browser.waitFor("document.querySelector('output').textContent === 'cancelled'");
            await browser.click("Open dialog");
            await browser.waitFor("document.querySelector('dialog').open");
            await browser.click("Aceptar");
            await browser.waitFor("document.querySelector('output').textContent === 'accepted'");
            await browser.click("Notify success");
            await browser.click("Notify error");
            await browser.waitFor("document.querySelectorAll('.notification').length === 2");
            assert.equal(
                await browser.evaluate("document.querySelector('.notification-error [role=alert]').textContent"),
                "Operation failed"
            );
            await browser.evaluate("document.querySelector('.notification-success button').focus()");
            const pointerPosition = await browser.evaluate(`(() => {
                const { left, top } = document.querySelector('.notification-success').getBoundingClientRect();
                return { x: left + 10, y: top + 10 };
            })()`);
            await browser.command("Input.dispatchMouseEvent", { type: "mouseMoved", ...pointerPosition });
            await browser.command("Input.dispatchMouseEvent", { type: "mouseMoved", x: 0, y: 0 });
            assert.equal(
                await browser.evaluate(
                    "document.querySelector('.notification-success').contains(document.activeElement)"
                ),
                true
            );
            await delay(6300);
            assert.equal(await browser.evaluate("document.querySelectorAll('.notification').length"), 2);
            await browser.click("Start loading");
            await browser.waitFor("document.querySelector('.loading-window [role=status]') !== null");
            await browser.click("Complete loading");
            await browser.waitFor("!document.querySelector('.loading-window')");
            await delay(6300);
            await browser.waitFor("!document.querySelector('.notification-success')");
            assert.equal(await browser.evaluate("document.querySelectorAll('.notification-error').length"), 1);
            await browser.evaluate("document.querySelector('.notification-error button').click()");
            await browser.waitFor("!document.querySelector('.notification')");
            await browser.click("Authenticate fixture");
            await browser.waitFor("document.querySelector('h1').textContent === 'Mis archivos'");
            await browser.evaluate("document.querySelector('[aria-label=\"Vista de lista\"]').click()");
            await browser.waitFor(
                "document.querySelector('[aria-label=\"Vista de lista\"]').getAttribute('aria-pressed') === 'true'"
            );
            await browser.evaluate("document.querySelector('[aria-label=\"Vista de cuadrícula\"]').click()");
            await browser.waitFor(
                "document.querySelector('[aria-label=\"Vista de cuadrícula\"]').getAttribute('aria-pressed') === 'true'"
            );
        });
        await suite.test("restores the requested protected destination after authentication", async () => {
            await browser.navigate(`${APP_URL}/tests/components/index.html?route=/transfers`);
            await browser.waitFor("document.querySelector('h1')?.textContent.includes('conexión')");
            await browser.click("Authenticate fixture");
            await browser.waitFor("document.querySelector('h1')?.textContent === 'Transferencias'");
        });
        assert.deepEqual(browser.errors, [], "Unexpected browser errors");
    } finally {
        await browser.close();
    }
});
