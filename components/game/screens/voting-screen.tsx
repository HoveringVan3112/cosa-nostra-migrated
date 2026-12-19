"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Vote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useGame } from "../game-provider";
import { PlayerGrid } from "../player-grid";
import { OriginalAbilityPanel } from "../original-ability-panel";
import { ReadyStatus } from "../ready-status";

export function VotingScreen() {
  const t = useTranslations("Vote");
  const phaseT = useTranslations("Phase");
  const trialT = useTranslations("Trial");
  const {
    state,
    you,
    alivePlayers,
    castVote,
    clearNomination,
    isReady,
    waitingCount,
  } = useGame();
  const [selected, setSelected] = useState<string | null>(null);
  const nomination = !!clearNomination && state.roomConfig.phaseDurations.trialDefense !== undefined;
  const selectedId = selected ?? (nomination ? state.yourVote : null);

  const selectedName = alivePlayers.find(
    (player) => player.id === selectedId,
  )?.name;

  return (
    <div className="space-y-5">
      <header className="space-y-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          <Vote className="size-3" />
          {phaseT("voting", { round: state.round })}
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">
          {nomination ? trialT("nominationTitle") : t("title")}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {nomination ? trialT("nominationHint") : t("subtitle")}
        </p>
      </header>

      <PlayerGrid
        players={alivePlayers}
        selectedId={selectedId}
        onSelect={setSelected}
        excludeId={you.id}
        disabled={!nomination && isReady}
        voteTally={nomination ? state.voteTally ?? {} : undefined}
      />

      {!nomination && <p className="text-center text-xs text-muted-foreground">{t("hint")}</p>}

      <Button
        type="button"
        className="h-12 w-full gap-2"
        disabled={!selectedId || (!nomination && isReady) || (nomination && state.yourVote === selectedId)}
        onClick={() => {
          if (selectedId) castVote(selectedId);
        }}
      >
        {isReady ? <Check className="size-4" /> : null}
        {selectedName
          ? t("confirmTarget", { name: selectedName })
          : t("confirm")}
      </Button>
      {nomination && state.yourVote && clearNomination && (
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => {
            setSelected(null);
            clearNomination();
          }}
        >
          {trialT("clearNomination")}
        </Button>
      )}
      <OriginalAbilityPanel />
      {!nomination && <ReadyStatus show={isReady} waitingCount={waitingCount} />}
    </div>
  );
}
