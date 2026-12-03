import { useEffect, useRef, useState } from "react";
import { useSession } from "../api/auth";
import { api } from "../api/client";
import { useTreeStore } from "./tree";
import { treeSettingsFromServer, treeSettingsToServer } from "./treeSettings";
import { type SettingsSaveStatus, startTreeSettingsSync } from "./treeSettingsSync";

/** Local persistence for everyone; account sync after sign-in, with visible errors. */
export function useTreeSettingsSync() {
    const { data: session, isPending } = useSession();
    const userId = session?.user.id;
    const [state, setState] = useState<{ owner?: string; status: SettingsSaveStatus }>({
        status: "local",
    });
    const sync = useRef<ReturnType<typeof startTreeSettingsSync> | undefined>(undefined);

    useEffect(() => {
        if (!userId) return;
        const controller = startTreeSettingsSync({
            load: async () => {
                const response = await api.settings.tree.$get();
                if (!response.ok) throw new Error("Failed to load settings");
                const { treeSettings } = await response.json();
                return treeSettingsFromServer(treeSettings);
            },
            save: async (settings) => {
                const response = await api.settings.tree.$put({
                    json: treeSettingsToServer(settings),
                });
                if (!response.ok) throw new Error("Failed to save settings");
            },
            get: () => useTreeStore.getState().settings,
            apply: (settings) => useTreeStore.setState({ settings }),
            subscribe: (changed) =>
                useTreeStore.subscribe((state, previous) => {
                    if (state.settings !== previous.settings) changed();
                }),
            status: (status) => setState({ owner: userId, status }),
        });
        sync.current = controller;
        return () => {
            controller.stop();
            sync.current = undefined;
        };
    }, [userId]);

    return {
        status:
            state.owner === userId
                ? state.status
                : userId
                  ? "loading"
                  : ("local" as SettingsSaveStatus),
        isPending,
        save: async (): Promise<"local" | "saved" | "error" | "cancelled"> => {
            if (userId) {
                const controller = sync.current;
                if (!controller) return "cancelled";
                try {
                    await controller.save();
                    return sync.current === controller ? "saved" : "cancelled";
                } catch {
                    return sync.current === controller ? "error" : "cancelled";
                }
            }
            try {
                // Also flush explicitly to local storage when the button is used.
                useTreeStore.setState(({ settings }) => ({
                    settings: { ...settings },
                }));
                setState({ status: "local" });
                return "local";
            } catch {
                setState({ status: "error" });
                return "error";
            }
        },
    };
}
