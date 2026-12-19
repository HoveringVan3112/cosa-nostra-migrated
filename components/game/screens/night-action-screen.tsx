"use client";

import { useTranslations } from "next-intl";
import { useGame } from "../game-provider";
import { OriginalAbilityPanel } from "../original-ability-panel";
import { ActionPanel } from "../action-panel";
import { ActionScreen } from "../action-screen";
import { ReadyFooter } from "../ready-footer";

export function NightActionScreen() {
  const t = useTranslations("Action");
  const { yourRole, view } = useGame();

  return (
    <ActionScreen phase="night" title={t("nightTitle")}>
      {view?.config.ruleset === "original" ? <OriginalAbilityPanel /> : (
        <>
          <ActionPanel />
          {yourRole.abilityPhase !== "night" ? <ReadyFooter /> : null}
        </>
      )}
    </ActionScreen>
  );
}
