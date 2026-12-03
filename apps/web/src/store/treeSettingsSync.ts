import type { TreeSettings } from "./treeSettings";

export type SettingsSaveStatus =
    "local" | "loading" | "unsaved" | "saving" | "saved" | "error";

/** Serializes account writes and keeps changes made while settings are loading. */
export function startTreeSettingsSync(options: {
    load: () => Promise<TreeSettings | undefined>;
    save: (settings: TreeSettings) => Promise<void>;
    get: () => TreeSettings;
    apply: (settings: TreeSettings) => void;
    subscribe: (changed: () => void) => () => void;
    status: (status: SettingsSaveStatus) => void;
}) {
    let stopped = false;
    let loaded = false;
    let loading: Promise<void> | undefined;
    let queue = Promise.resolve();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let revision = 0;
    const initial = options.get();

    function schedule() {
        if (stopped || !loaded) return;
        clearTimeout(timer);
        options.status("unsaved");
        timer = setTimeout(() => {
            void save().catch(() => {});
        }, 1_000);
    }

    function load(): Promise<void> {
        if (loading) return loading;
        options.status("loading");
        loading = options
            .load()
            .then((settings) => {
                if (stopped) return;
                const edited = options.get() !== initial;
                if (settings && !edited) options.apply(settings);
                loaded = true;
                options.status("saved");
                if (edited || !settings) schedule();
            })
            .catch((error: unknown) => {
                loading = undefined;
                if (!stopped) options.status("error");
                throw error;
            });
        return loading;
    }

    async function save() {
        if (stopped) return;
        if (!loaded) await load();
        clearTimeout(timer);
        if (stopped) return;
        const settings = options.get();
        const request = ++revision;
        options.status("saving");
        queue = queue
            .catch(() => {})
            .then(async () => {
                if (stopped) return;
                await options.save(settings);
            });
        try {
            await queue;
            if (!stopped && request === revision && options.get() === settings)
                options.status("saved");
        } catch (error) {
            if (!stopped && request === revision) options.status("error");
            throw error;
        }
    }

    const unsubscribe = options.subscribe(schedule);
    void load().catch(() => {});

    return {
        save,
        stop: () => {
            stopped = true;
            clearTimeout(timer);
            unsubscribe();
        },
    };
}
