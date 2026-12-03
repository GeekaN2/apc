import type { Catalog } from "@apc/calc";
import type { City, CraftingCity } from "../catalog/cities";
import { marketVariant } from "../catalog/recipeAmounts";

/** Where each kind of thing is bought and sold. */
export interface CraftCities {
    sell: City;
    craft: CraftingCity;
    resources: City;
    components: City;
    journals: City;
    resourceCities?: Readonly<Record<string, City>>;
}

export function isRefined(catalog: Catalog, marketId: string): boolean {
    return catalog.item(marketId.split("@")[0]!)?.shopSubcategory1 === "refinedresources";
}

/** One buying city for every tier and enchantment of the same material. */
export function resourceBuyCity(
    catalog: Catalog,
    marketId: string,
    cities: CraftCities,
): City {
    return isRefined(catalog, marketId)
        ? (cities.resourceCities?.[marketVariant(marketId).key] ?? cities.resources)
        : cities.components;
}
