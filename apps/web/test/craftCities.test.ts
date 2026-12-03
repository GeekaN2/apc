import { craft, recipesOf } from "@apc/calc";
import { describe, expect, it } from "vitest";
import { loadCatalog, getItem } from "../../../packages/calc/test/catalog.ts";
import { type CraftCities, resourceBuyCity } from "../src/prices/craftCities";
import { createPriceBook } from "../src/prices/priceBook";
import { quoteKey } from "../src/prices/quotes";

const catalog = loadCatalog();
const cities: CraftCities = {
    sell: "Caerleon",
    craft: "Caerleon",
    resources: "Lymhurst",
    components: "Bridgewatch",
    journals: "Martlock",
    resourceCities: { PLANKS: "Fort Sterling", METALBAR: "Thetford" },
};

describe("resource buying cities", () => {
    it("prices a spear from planks and bars bought in different cities", () => {
        const quote = (price: number) => ({
            sellPriceMin: price,
            sellPriceMinDate: 0,
            buyPriceMax: 0,
            buyPriceMaxDate: null,
        });
        const book = createPriceBook({
            quotes: new Map([
                [quoteKey("T4_PLANKS", "Fort Sterling"), quote(100)],
                [quoteKey("T4_METALBAR", "Thetford"), quote(200)],
                [quoteKey("T4_PLANKS", "Lymhurst"), quote(999)],
                [quoteKey("T4_METALBAR", "Lymhurst"), quote(999)],
            ]),
            manual: () => undefined,
            marketPlace: catalog.constants.marketPlace,
            premium: true,
            now: 0,
        });
        const item = getItem(catalog, "T4_MAIN_SPEAR");
        const result = craft({
            catalog,
            item,
            recipe: recipesOf(item)[0]!,
            resourcePrice: (id) =>
                book.buy(id, resourceBuyCity(catalog, id, cities))?.price,
            sale: { kind: "sellOrder", price: 10000 },
            returnRate: 0,
            feePer100Nutrition: 0,
            crafts: 1,
            premium: true,
        });
        expect(result.profit).toBeCloseTo(10000 * 0.935 - (16 * 100 + 8 * 200));
    });

    it("applies cities across tiers and enchantments with defaults for other materials", () => {
        expect(resourceBuyCity(catalog, "T8_PLANKS_LEVEL3@3", cities)).toBe(
            "Fort Sterling",
        );
        expect(resourceBuyCity(catalog, "T5_METALBAR_LEVEL2@2", cities)).toBe("Thetford");
        expect(resourceBuyCity(catalog, "T4_CLOTH", cities)).toBe("Lymhurst");
        expect(resourceBuyCity(catalog, "QUESTITEM_TOKEN_AVALON", cities)).toBe(
            "Bridgewatch",
        );
        expect(
            resourceBuyCity(catalog, "T4_PLANKS", {
                ...cities,
                resourceCities: undefined,
            }),
        ).toBe("Lymhurst");
    });
});
