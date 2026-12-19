"use client";

import { useTranslations } from "next-intl";
import { useGame } from "./game-provider";
import type { Phase } from "./types";

export function usePhaseLabel(phase: Phase, round: number) {
  const t = useTranslations("Phase");
  const original = useGame().view?.config.ruleset === "original";

  switch (phase) {
    case "lobby":
      return t("lobby");
    case "roleReveal":
      return t("roleReveal");
    case "night":
      return t("night", { round: original ? Math.max(0, round - 1) : round });
    case "nightReport":
      return t("nightReport", { round });
    case "dayDiscussion":
      return t("dayDiscussion", { round });
    case "voting":
      return t("voting", { round });
    case "trialDefense":
      return t("trialDefense");
    case "trialVote":
      return t("trialVote");
    case "voteResult":
      return t("voteResult");
    case "gameOver":
      return t("gameOver");
  }
}
