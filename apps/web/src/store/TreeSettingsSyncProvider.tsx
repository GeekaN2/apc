import type { ReactNode } from "react";
import { TreeSettingsContext } from "./treeSettingsContext";
import { useTreeSettingsSync } from "./useTreeSettingsSync";

/** Keep pending saves alive when navigating between calculators. */
export function TreeSettingsSyncProvider({ children }: { children: ReactNode }) {
    const sync = useTreeSettingsSync();
    return <TreeSettingsContext value={sync}>{children}</TreeSettingsContext>;
}
