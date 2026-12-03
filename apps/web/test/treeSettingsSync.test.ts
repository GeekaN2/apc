import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_TREE_SETTINGS, type TreeSettings } from "../src/store/treeSettings";
import { startTreeSettingsSync } from "../src/store/treeSettingsSync";

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((done) => {
        resolve = done;
    });
    return { promise, resolve };
}

function setup(load = vi.fn(async () => DEFAULT_TREE_SETTINGS)) {
    let settings = { ...DEFAULT_TREE_SETTINGS };
    let changed = () => {};
    const save = vi.fn<(settings: TreeSettings) => Promise<void>>(async () => {});
    const status = vi.fn();
    const controller = startTreeSettingsSync({
        load,
        save,
        get: () => settings,
        apply: (value) => {
            settings = value;
            changed();
        },
        subscribe: (listener) => {
            changed = listener;
            return () => {
                changed = () => {};
            };
        },
        status,
    });
    return {
        ...controller,
        saveRemote: save,
        status,
        edit: (fee: number) => {
            settings = { ...settings, fee };
            changed();
        },
        get: () => settings,
    };
}

afterEach(() => {
    vi.useRealTimers();
});

describe("tree settings saving", () => {
    it("saves manually without waiting for the autosave delay", async () => {
        vi.useFakeTimers();
        const sync = setup();
        await vi.advanceTimersByTimeAsync(0);
        sync.edit(750);
        await sync.save();
        expect(sync.saveRemote).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ fee: 750 }),
        );
        expect(sync.status).toHaveBeenLastCalledWith("saved");
        await vi.advanceTimersByTimeAsync(1000);
        expect(sync.saveRemote).toHaveBeenCalledTimes(1);
        sync.stop();
    });

    it("retains edits made while account settings are loading", async () => {
        vi.useFakeTimers();
        const response = deferred<TreeSettings>();
        const sync = setup(vi.fn(() => response.promise));
        sync.edit(800);
        response.resolve({ ...DEFAULT_TREE_SETTINGS, fee: 200 });
        await vi.advanceTimersByTimeAsync(1000);
        expect(sync.get().fee).toBe(800);
        expect(sync.saveRemote).toHaveBeenCalledWith(
            expect.objectContaining({ fee: 800 }),
        );
        sync.stop();
    });

    it("shows a failed write and allows manual retry", async () => {
        vi.useFakeTimers();
        const sync = setup();
        await vi.advanceTimersByTimeAsync(0);
        sync.saveRemote.mockRejectedValueOnce(new Error("offline"));
        sync.edit(900);
        await expect(sync.save()).rejects.toThrow("offline");
        expect(sync.status).toHaveBeenLastCalledWith("error");
        await sync.save();
        expect(sync.status).toHaveBeenLastCalledWith("saved");
        sync.stop();
    });

    it("serializes writes so an old save cannot overwrite a newer one", async () => {
        vi.useFakeTimers();
        const sync = setup();
        await vi.advanceTimersByTimeAsync(0);
        const firstResponse = deferred<void>();
        sync.saveRemote.mockImplementationOnce(() => firstResponse.promise);
        sync.edit(700);
        const first = sync.save();
        await vi.advanceTimersByTimeAsync(0);
        sync.edit(800);
        const second = sync.save();
        expect(sync.saveRemote).toHaveBeenCalledTimes(1);
        firstResponse.resolve();
        await Promise.all([first, second]);
        expect(sync.saveRemote.mock.calls.map(([settings]) => settings.fee)).toEqual([
            700, 800,
        ]);
        expect(sync.status).toHaveBeenLastCalledWith("saved");
        sync.stop();
    });

    it("cancels account loads and pending autosaves on sign-out", async () => {
        vi.useFakeTimers();
        const response = deferred<TreeSettings>();
        const sync = setup(vi.fn(() => response.promise));
        sync.edit(800);
        sync.stop();
        response.resolve(DEFAULT_TREE_SETTINGS);
        await vi.advanceTimersByTimeAsync(2000);
        expect(sync.get().fee).toBe(800);
        expect(sync.saveRemote).not.toHaveBeenCalled();
    });

    it("does not report a late save failure after the session is stopped", async () => {
        vi.useFakeTimers();
        const sync = setup();
        await vi.advanceTimersByTimeAsync(0);
        let fail!: (error: Error) => void;
        sync.saveRemote.mockImplementationOnce(
            () =>
                new Promise<void>((_resolve, reject) => {
                    fail = reject;
                }),
        );
        const saving = sync.save();
        await vi.advanceTimersByTimeAsync(0);
        sync.stop();
        const statuses = sync.status.mock.calls.length;
        fail(new Error("offline"));
        await expect(saving).rejects.toThrow("offline");
        expect(sync.status).toHaveBeenCalledTimes(statuses);
    });

    it("retries a failed load without overwriting local edits", async () => {
        vi.useFakeTimers();
        const load = vi.fn(async () => DEFAULT_TREE_SETTINGS);
        load.mockRejectedValueOnce(new Error("offline"));
        const sync = setup(load);
        await vi.advanceTimersByTimeAsync(0);
        expect(sync.status).toHaveBeenLastCalledWith("error");
        sync.edit(850);
        await sync.save();
        expect(sync.saveRemote).toHaveBeenCalledWith(
            expect.objectContaining({ fee: 850 }),
        );
        expect(sync.status).toHaveBeenLastCalledWith("saved");
        sync.stop();
    });
});
