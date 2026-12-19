"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { OriginalAbility, OriginalAbilityInput } from "@/game-core/types";
import { useGame } from "./game-provider";
import { PlayerAvatar } from "./player-avatar";

export function OriginalAbilityPanel() {
  const { view, submitAbility, state, markReady, unready, isReady } = useGame();
  const t = useTranslations("Action");
  const abilityT = useTranslations("Abilities");
  const [picked, setPicked] = useState<string>();
  const abilities = view?.abilities ?? [];
  const selected = abilities.find(({ id }) => id === picked)
    ?? abilities.find(({ id }) => id === view?.abilitySelection?.abilityId)
    ?? abilities[0];

  if (!submitAbility) return null;
  if (!selected) {
    return state.phase === "night" ? (
      <p className="text-sm text-muted-foreground">{t("noActionBody")}</p>
    ) : null;
  }

  return (
    <section className="space-y-4 rounded-xl border bg-card p-4">
      {abilities.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {abilities.map((ability) => (
            <Button
              key={ability.id}
              type="button"
              variant={ability.id === selected.id ? "default" : "outline"}
              aria-pressed={ability.id === selected.id}
              onClick={() => setPicked(ability.id)}
            >
              {abilityT(ability.id)}
            </Button>
          ))}
        </div>
      )}
      <AbilityForm
        key={selected.id}
        ability={selected}
        selection={view?.abilitySelection?.abilityId === selected.id ? view.abilitySelection : undefined}
        onSubmit={submitAbility}
      />
      {state.phase === "night" && (
        <Button type="button" variant="ghost" onClick={isReady ? unready : markReady}>
          {t(isReady ? "undoAbility" : "skipAbility")}
        </Button>
      )}
    </section>
  );
}

function AbilityForm({ ability, selection, onSubmit }: {
  ability: OriginalAbility;
  selection?: OriginalAbilityInput;
  onSubmit: (input: OriginalAbilityInput) => void;
}) {
  const { state } = useGame();
  const t = useTranslations("Action");
  const abilityT = useTranslations("Abilities");
  const alertsT = useTranslations("RuleAlerts");
  const [groups, setGroups] = useState(() => ability.slots.map((slot, index) =>
    (selection?.groups[index] ?? []).filter((id) => slot.ids.includes(id)),
  ));
  const [alertKey, setAlertKey] = useState(selection?.alertKey);
  const valid = ability.slots.every((slot, index) => {
    const ids = groups[index] ?? [];
    return ids.length >= slot.min && ids.length <= slot.max && ids.every((id) => slot.ids.includes(id));
  });
  const submitted = selection && JSON.stringify(selection.groups) === JSON.stringify(groups)
    && selection.alertKey === alertKey;

  return (
    <div className="space-y-3">
      <h2 className="font-medium">{abilityT(ability.id)}</h2>
      {ability.slots.map((slot, index) => (
        <fieldset key={index} className="space-y-2">
          <legend className="text-sm text-muted-foreground">
            {index === 0 && ability.slots.length > 1 ? t("chooseActor") : t("chooseTarget")}
          </legend>
          <div className="grid grid-cols-2 gap-2">
            {state.players.filter((player) => slot.ids.includes(player.id)).map((player) => {
              const selected = groups[index]?.includes(player.id);
              return (
                <button
                  key={player.id}
                  type="button"
                  aria-pressed={!!selected}
                  className={`flex min-w-0 items-center gap-2 rounded-lg border p-2 text-left text-sm ${selected ? "border-primary bg-primary/10" : ""}`}
                  onClick={() => {
                    setGroups((previous) => previous.map((ids, groupIndex) => {
                      if (index !== groupIndex) return ids;
                      if (ids.includes(player.id)) return ids.filter((id) => id !== player.id);
                      if (slot.max === 1) return [player.id];
                      return ids.length < slot.max ? [...ids, player.id] : ids;
                    }));
                  }}
                >
                  <PlayerAvatar player={player} />
                  <span className="truncate">{player.name}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      {!!ability.alertKeys?.length && (
        <label className="block space-y-1 text-sm">
          <span>{t("chooseAlert")}</span>
          <select
            className="w-full rounded-lg border bg-background p-2"
            value={alertKey ?? ""}
            onChange={(event) => setAlertKey(ability.alertKeys?.find((key) => key === event.target.value))}
          >
            <option value="">{t("randomAlert")}</option>
            {ability.alertKeys.map((key) => <option key={key} value={key}>{alertsT(key)}</option>)}
          </select>
        </label>
      )}
      <Button
        type="button"
        className="w-full"
        disabled={!valid || !!submitted}
        onClick={() => onSubmit({ abilityId: ability.id, groups, alertKey })}
      >
        {t(submitted ? "submitted" : "confirm")}
      </Button>
    </div>
  );
}
