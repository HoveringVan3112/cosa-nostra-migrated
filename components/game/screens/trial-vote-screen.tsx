"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { TrialVerdict } from "@/game-core/rules/types";
import { PlayerAvatar } from "../player-avatar";
import type { Player } from "../types";

const verdicts: readonly TrialVerdict[] = ["guilty", "innocent", "abstain"];

interface TrialVoteScreenProps {
  accused: Player;
  isAccused: boolean;
  canVote: boolean;
  verdict: TrialVerdict | null;
  onVote: (verdict: TrialVerdict) => void;
}

export function TrialVoteScreen({
  accused,
  isAccused,
  canVote,
  verdict,
  onVote,
}: TrialVoteScreenProps) {
  const t = useTranslations("Trial");

  return (
    <section className="space-y-5">
      <header className="space-y-3">
        <PlayerAvatar player={accused} />
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("voteTitle", { name: accused.name })}
        </h1>
      </header>
      {canVote && !isAccused ? (
        <div className="grid gap-2 sm:grid-cols-3">
          {verdicts.map((option) => (
            <Button
              key={option}
              type="button"
              variant={verdict === option ? "default" : "outline"}
              className="h-12"
              aria-pressed={verdict === option}
              onClick={() => onVote(option)}
            >
              {verdict === option && <Check aria-hidden="true" />}
              {t(option)}
            </Button>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t(isAccused ? "accusedHint" : "spectatorHint")}
        </p>
      )}
    </section>
  );
}
