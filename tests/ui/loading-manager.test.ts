import assert from "node:assert/strict";
import { test } from "node:test";
import LoadingManager from "../../src/ui/loading-manager.ts";

test("returns the result and clears loading when the operation completes", async () => {
    const states: boolean[] = [];
    const manager = new LoadingManager((isLoading) => states.push(isLoading));
    assert.equal(await manager.run(async () => "result"), "result");
    assert.deepEqual(states, [true, false]);
});

test("keeps loading active when a concurrent operation fails", async () => {
    const states: boolean[] = [];
    const manager = new LoadingManager((isLoading) => states.push(isLoading));
    let completeFirst!: () => void;
    const first = manager.run(function () {
        return new Promise<void>((resolve) => {
            completeFirst = resolve;
        });
    });
    const error = new Error("Operation failed");
    await assert.rejects(
        manager.run(async () => {
            throw error;
        }),
        error
    );
    assert.deepEqual(states, [true]);
    completeFirst();
    await first;
    assert.deepEqual(states, [true, false]);
});

test("clears loading after synchronous failures and can run again", async () => {
    const states: boolean[] = [];
    const manager = new LoadingManager((isLoading) => states.push(isLoading));
    const error = new Error("Synchronous failure");
    await assert.rejects(
        manager.run(() => {
            throw error;
        }),
        error
    );
    assert.equal(await manager.run(async () => 42), 42);
    assert.deepEqual(states, [true, false, true, false]);
});
