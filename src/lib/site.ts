// Cross-page selections: next game, last result, our place in the table, ticker.
import "./archive"; // links club reports to games before any page renders
import { currentMatches, currentStandings } from "./current";
import { pragueToday } from "./format";
import type { MatchView } from "./model";

const today = pragueToday();
const played = currentMatches.filter((m) => m.status === "played" || m.status === "live");

export const nextMatch = (): MatchView | null =>
  currentMatches.find((m) => m.status === "upcoming" && m.date && m.date >= today) ?? null;

export const upcomingMatches = (n = 3): MatchView[] =>
  currentMatches.filter((m) => m.status === "upcoming" && m.date && m.date >= today).slice(0, n);

export const liveMatch = (): MatchView | null => currentMatches.find((m) => m.status === "live") ?? null;

export const lastResult = (): MatchView | null => played.filter((m) => m.status === "played").at(-1) ?? null;

export const recentResults = (n = 8): MatchView[] => played.slice(-n).reverse();

export const ourStanding = () => currentStandings.find((t) => t.ours) ?? null;

export const BUILD_TODAY = today;
