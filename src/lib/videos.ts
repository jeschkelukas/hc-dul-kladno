// Game videos from the club's archive (data/club/videos.json, files in public/video/).
import data from "../../data/club/videos.json";

export interface Clip { file: string; poster: string; recorded: string; seconds: number }
const byGame: Record<string, Clip[]> = data.games;

export const videosOfGame = (slug: string): Clip[] => byGame[slug] ?? [];

/** Every game with clips, newest first. */
export const gamesWithVideos: { slug: string; clips: Clip[] }[] = Object.entries(byGame)
  .map(([slug, clips]) => ({ slug, clips }))
  .sort((a, b) => b.slug.localeCompare(a.slug));

/** "2:30" for 150 seconds. */
export const clipLength = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
