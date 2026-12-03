import {
    EQUIPMENT_CATEGORIES,
    craftableFamilies,
    familyMarketIds,
    recipeVariantCount,
} from "@apc/calc";
import { useMemo } from "react";
import { useEquipmentCatalog, useNames } from "../../catalog/catalog";
import { useTreeStore } from "../../store/tree";
import { useFamilyCraft } from "../Craft/useFamilyCraft";
import { placeFamilies } from "./branches";
import { isRefined } from "../../prices/craftCities";
import { marketVariant } from "../../catalog/recipeAmounts";

export function useTree() {
    const { family: familyKey, variant, settings } = useTreeStore();
    const catalog = useEquipmentCatalog();
    const names = useNames();
    const families = useMemo(
        () => (catalog.data ? craftableFamilies(catalog.data, EQUIPMENT_CATEGORIES) : []),
        [catalog.data],
    );
    const places = useMemo(
        () => (catalog.data ? placeFamilies(catalog.data, families) : new Map()),
        [catalog.data, families],
    );
    const family = families.find((f) => f.key === familyKey);
    const variants = family ? recipeVariantCount(family) : 1;
    const recipeVariant = Math.min(variant, variants - 1);
    const resourceKinds = [
        ...new Set(
            catalog.data && family
                ? familyMarketIds(catalog.data, family, recipeVariant)
                      .filter((id) => isRefined(catalog.data!, id))
                      .map((id) => marketVariant(id).key)
                : [],
        ),
    ];
    const craft = useFamilyCraft(catalog.data, family, recipeVariant, settings, {
        ...settings.cities,
        resourceCities: settings.sameCity ? undefined : settings.resourceCities,
    });

    return {
        ...craft,
        catalog: catalog.data,
        names: names.data,
        families,
        places,
        family,
        variants,
        recipeVariant,
        resourceKinds,
        isCatalogPending: catalog.isPending || names.isPending,
    };
}
