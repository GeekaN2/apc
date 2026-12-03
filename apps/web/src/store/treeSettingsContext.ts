import { createContext, useContext } from "react";
import type { useTreeSettingsSync } from "./useTreeSettingsSync";

export const TreeSettingsContext = createContext<ReturnType<
    typeof useTreeSettingsSync
> | null>(null);

export function useSavedTreeSettings() {
    const sync = useContext(TreeSettingsContext);
    if (!sync) throw new Error("Tree settings provider is missing");
    return sync;
}
