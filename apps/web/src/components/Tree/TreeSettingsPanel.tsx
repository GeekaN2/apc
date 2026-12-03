import { Button, Label, ToggleButton, ToggleButtonGroup, toast } from "@heroui/react";
import { FloppyDisk } from "@gravity-ui/icons";
import { useTranslation } from "react-i18next";
import { CITIES, CRAFTING_CITIES } from "../../catalog/catalog";
import { useTreeStore } from "../../store/tree";
import type { useTreeSettingsSync } from "../../store/useTreeSettingsSync";
import { CitySelect, NumberInput, Toggle } from "../SettingsControls/SettingsControls";

const QUALITIES = ["1", "2", "3", "4", "5"] as const;

export const TreeSettingsPanel: React.FC<{
    resourceKinds: readonly string[];
    sync: ReturnType<typeof useTreeSettingsSync>;
}> = ({ resourceKinds, sync }) => {
    const { t } = useTranslation();
    const { settings, update, setCity } = useTreeStore();
    const { cities } = settings;

    return (
        <section className="flex flex-col gap-4" aria-label={t("profit.settings")}>
            <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-medium">{t("profit.settings")}</h2>
                <div
                    className="flex min-w-0 items-center gap-1"
                    title={t("tree.saveSettings")}
                >
                    <Button
                        variant="tertiary"
                        size="sm"
                        isIconOnly
                        aria-label={t("tree.saveSettings")}
                        className={`size-7 min-w-7 ${sync.status === "error" ? "text-danger" : "text-muted"}`}
                        onPress={async () => {
                            const result = await sync.save();
                            if (result === "cancelled") return;
                            if (result === "error") {
                                toast.danger(t("tree.saveFeedback.error"), {
                                    timeout: 5000,
                                });
                            } else {
                                toast.success(t(`tree.saveFeedback.${result}`), {
                                    timeout: 3000,
                                });
                            }
                        }}
                        isDisabled={sync.isPending || sync.status === "loading"}
                        isPending={sync.status === "saving"}
                    >
                        <FloppyDisk className="size-4" />
                    </Button>
                </div>
            </div>
            <Toggle
                label={t("profit.sameCity")}
                isSelected={settings.sameCity}
                onChange={(sameCity) => {
                    update({ sameCity });

                    if (sameCity) {
                        setCity("sell", cities.sell);
                    }
                }}
            />
            {settings.sameCity ? (
                <CitySelect
                    label={t("profit.city")}
                    value={cities.sell}
                    cities={CITIES}
                    onChange={(city) => setCity("sell", city)}
                />
            ) : (
                <>
                    <CitySelect
                        label={t("profit.sellCity")}
                        value={cities.sell}
                        cities={CITIES}
                        onChange={(city) => setCity("sell", city)}
                    />
                    <CitySelect
                        label={t("profit.craftCity")}
                        value={cities.craft}
                        cities={CRAFTING_CITIES}
                        onChange={(city) => setCity("craft", city)}
                    />
                    <CitySelect
                        label={t("tree.resourcesCity")}
                        value={cities.resources}
                        cities={CRAFTING_CITIES}
                        onChange={(city) => setCity("resources", city)}
                    />
                    {resourceKinds.map((resource) => (
                        <CitySelect
                            key={resource}
                            label={t("tree.resourceCity", {
                                resource: t(
                                    `tree.resourceNames.${resource}` as "tree.resourceNames.PLANKS",
                                ),
                            })}
                            value={settings.resourceCities[resource] ?? cities.resources}
                            cities={CRAFTING_CITIES}
                            onChange={(city) =>
                                update({
                                    resourceCities: {
                                        ...settings.resourceCities,
                                        [resource]: city,
                                    },
                                })
                            }
                        />
                    ))}
                    <CitySelect
                        label={t("tree.componentsCity")}
                        value={cities.components}
                        cities={CRAFTING_CITIES}
                        onChange={(city) => setCity("components", city)}
                    />
                    {settings.useJournals && (
                        <CitySelect
                            label={t("tree.journalsCity")}
                            value={cities.journals}
                            cities={CRAFTING_CITIES}
                            onChange={(city) => setCity("journals", city)}
                        />
                    )}
                </>
            )}
            <Toggle
                label={t("profit.focus")}
                isSelected={settings.useFocus}
                onChange={(useFocus) => update({ useFocus })}
            />
            <Toggle
                label={t("profit.premium")}
                isSelected={settings.premium}
                onChange={(premium) => update({ premium })}
            />
            <Toggle
                label={t("profit.useJournals")}
                isSelected={settings.useJournals}
                onChange={(useJournals) => update({ useJournals })}
            />
            <NumberInput
                label={t("profit.fee")}
                value={settings.fee}
                onChange={(fee) => update({ fee })}
                step={50}
            />
            <NumberInput
                label={t("profit.crafts")}
                value={settings.crafts}
                onChange={(crafts) => update({ crafts: Math.max(1, Math.round(crafts)) })}
                minValue={1}
            />
            <Toggle
                label={t("profit.ownReturnRate")}
                isSelected={settings.ownReturnRate !== undefined}
                onChange={(on) => update({ ownReturnRate: on ? 15.2 : undefined })}
            />
            {settings.ownReturnRate !== undefined && (
                <NumberInput
                    label={t("profit.returnRate")}
                    value={settings.ownReturnRate}
                    onChange={(ownReturnRate) => update({ ownReturnRate })}
                    maxValue={99}
                    step={0.1}
                />
            )}
            <div className="flex flex-col gap-1.5">
                <Label>{t("profit.qualities")}</Label>
                <ToggleButtonGroup
                    aria-label={t("profit.qualities")}
                    selectionMode="multiple"
                    disallowEmptySelection
                    selectedKeys={settings.qualities.map(String)}
                    onSelectionChange={(keys) =>
                        update({ qualities: [...keys].map(Number).sort() })
                    }
                    className="flex-wrap"
                >
                    {QUALITIES.map((quality) => (
                        <ToggleButton
                            key={quality}
                            id={quality}
                            size="sm"
                            aria-label={t(`profit.qualityNames.${quality}`)}
                        >
                            {quality}
                        </ToggleButton>
                    ))}
                </ToggleButtonGroup>
            </div>
        </section>
    );
};
