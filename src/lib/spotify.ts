/** The ID in a Spotify link, or null if it goes to something else. */
export function spotifyIdIn(
  url: string | undefined,
  kind: "artist" | "track",
): string | null {
  const match = url?.match(
    /^https?:\/\/open\.spotify\.com\/(?:intl-\w+\/)?(\w+)\/(\w{22})\b/,
  );
  return match?.[1] === kind ? match[2] : null;
}
