// /og/hrac/<slug>.jpg – link-preview image of a player profile (src/lib/share-card.ts); only players
// with a portrait get one, the others share the default team photo.
import type { APIRoute } from "astro";
import { players } from "../../../lib/data";
import { shareCard } from "../../../lib/share-card";

export const getStaticPaths = () => players.flatMap((p) => (p.photo ? [{ params: { slug: p.slug }, props: { photo: p.photo } }] : []));

export const GET: APIRoute<{ photo: string }> = async ({ props }) =>
  new Response(new Uint8Array(await shareCard(props.photo)), { headers: { "Content-Type": "image/jpeg" } });
