"use client";

import { useEffect, useRef } from "react";
import { resumePlaySession } from "@/lib/gameplay/client";
import { useCampaignData } from "./persistence-context";

/** Mounted once per live game route, outside the layout switch, polling and synthetic previews. */
export function GameSessionEntry() {
  const { campaignId, data, refresh } = useCampaignData();
  const entered = useRef<string | null>(null);
  useEffect(() => {
    if (data?.campaign.id !== campaignId || !data.timeline) return;
    const id = `${campaignId}:${data.timeline.timelineId}:${data.timeline.epoch}`;
    if (entered.current === id) return;
    entered.current = id;
    void resumePlaySession(campaignId, data.timeline).then(({ digest }) => {
      if (digest && entered.current === id) return refresh();
    }).catch(() => { /* Entry work is optional. A failed request never blocks play or retries on polling. */ });
  }, [campaignId, data, refresh]);
  return null;
}
