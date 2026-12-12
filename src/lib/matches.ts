// All matches with a detail page (/zapas/<slug>/): the current season from GameStats plus archived
// games with extra data (report: scorers, periods, penalties).
import { currentMatches } from "./current";
import { archiveMatches } from "./archive";
import type { MatchView } from "./model";

export const allMatches: MatchView[] = [...archiveMatches, ...currentMatches];
export const detailMatches: MatchView[] = allMatches.filter((m) => m.slug);
