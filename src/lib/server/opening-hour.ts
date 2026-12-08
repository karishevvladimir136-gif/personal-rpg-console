import "server-only";
import { authorizeCampaign } from "./campaign-authorization";
import { PersistenceError } from "./errors";
import { firstJsonObject, haikuJson } from "./haiku-call";
import { hourFromWords, openingHourRequest, parseOpeningHour, type HourReading } from "../adventures/opening-hour";

/** WIZARD_POLISH_1 item 5: the opening's hour for the hour line. The word table first (no call); the Haiku pass only when
 * no word names a time of day. Never fails the opening: a failed call is «no reading». */
export async function readOpeningHourFor(campaignId: string, value: unknown): Promise<HourReading & { costUsdMicros: number }> {
  await authorizeCampaign(campaignId);
  const text = value && typeof value === "object" && typeof (value as { text?: unknown }).text === "string" ? (value as { text: string }).text : null;
  if (text === null || !text.trim() || text.length > 40_000) throw new PersistenceError("validation");
  const words = hourFromWords(text);
  if (words.source === "words") return { ...words, costUsdMicros: 0 };
  const answer = await haikuJson(openingHourRequest(text));
  return { ...parseOpeningHour(firstJsonObject(answer.text)), costUsdMicros: answer.costUsdMicros };
}
