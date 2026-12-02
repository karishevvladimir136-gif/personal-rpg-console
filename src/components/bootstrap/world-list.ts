// MERGE_PLAY_2 a13 (TWO_HANDS_1 «Found» 4): «New campaign» pressed before the library had read its world list left the
// wizard's world step on «Loading Worlds…» for good — on `next start` every time. The picker mounted without the list,
// began its own read, and when the library's list arrived a moment later the read was cancelled for it; but the picker
// had kept the list it was mounted with (none) and the cancelled read never cleared its «loading». The root: the
// picker's list and its wait are read from what it holds — its own read, else the list it was given, whenever that came.
// Pure; the picker (src/components/adventures/worlds.tsx) renders from this.
import type { WorldCatalog } from "../../lib/adventures/contracts";

export function worldListView(own: WorldCatalog | null, given: WorldCatalog | null, reading: boolean): { catalog: WorldCatalog | null; loading: boolean } {
  const catalog = own ?? given;
  // A list in hand ends the wait for the first read: the read that was cancelled for it never answers.
  return { catalog, loading: reading && !(own === null && given !== null) };
}
