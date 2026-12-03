import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CraftingCity } from "../catalog/cities";
import {
    DEFAULT_TREE_SETTINGS,
    type TreeCities,
    type TreeSettings,
    TREE_SETTINGS_VERSION,
    treeSettingsFromServer,
} from "./treeSettings";

/** What is shown: crafting station, group of items and item family */
export interface TreeSelection {
    /** Crafting station, see `BRANCHES` of the tree */
    category: string;
    subcategory?: string;
    family?: string;
    /** Recipe variant of the family */
    variant: number;
}

interface TreeState extends TreeSelection {
    settings: TreeSettings;
    select: (selection: Partial<TreeSelection>) => void;
    update: (settings: Partial<TreeSettings>) => void;
    setCity: <R extends keyof TreeCities>(role: R, city: TreeCities[R]) => void;
}

export const useTreeStore = create<TreeState>()(
    persist(
        (set) => ({
            category: "WARRIOR",
            subcategory: undefined,
            family: undefined,
            variant: 0,
            settings: DEFAULT_TREE_SETTINGS,
            select: (selection) => set(selection),
            update: (settings) =>
                set((state) => ({ settings: { ...state.settings, ...settings } })),
            setCity: (role, city) =>
                set(({ settings }) => {
                    if (settings.sameCity) {
                        // The Black Market only buys: craft and buy in Caerleon next to it
                        const local: CraftingCity =
                            city === "Black Market" ? "Caerleon" : city;

                        return {
                            settings: {
                                ...settings,
                                cities: {
                                    sell: city,
                                    craft: local,
                                    resources: local,
                                    components: local,
                                    journals: local,
                                },
                            },
                        };
                    }

                    return {
                        settings: {
                            ...settings,
                            cities: { ...settings.cities, [role]: city },
                        },
                    };
                }),
        }),
        {
            name: "apc-tree",
            merge: (persisted, current) => {
                const saved = persisted as Partial<TreeState> | undefined;
                return {
                    ...current,
                    ...saved,
                    settings:
                        treeSettingsFromServer({
                            version: TREE_SETTINGS_VERSION,
                            ...saved?.settings,
                        }) ?? current.settings,
                };
            },
            partialize: (state) => ({
                category: state.category,
                subcategory: state.subcategory,
                family: state.family,
                variant: state.variant,
                settings: state.settings,
            }),
        },
    ),
);
