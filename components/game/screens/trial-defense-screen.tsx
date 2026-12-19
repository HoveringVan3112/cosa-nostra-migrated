"use client";

import { useTranslations } from "next-intl";
import { Card, CardContent } from "@/components/ui/card";
import { PlayerAvatar } from "../player-avatar";
import type { Player } from "../types";

export function TrialDefenseScreen({ accused }: { accused: Player }) {
  const t = useTranslations("Trial");

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <PlayerAvatar player={accused} />
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("defenseTitle", { name: accused.name })}
        </h1>
        <p className="text-sm text-muted-foreground">{t("defenseHint")}</p>
      </CardContent>
    </Card>
  );
}
