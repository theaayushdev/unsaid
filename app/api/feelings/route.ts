import { addFeeling, getFeed } from "@/lib/feelings";
import { cleanText, findProblem } from "@/lib/safety";
import { ApiError, newOwnerToken, rateLimit, readBody, route } from "@/lib/security";
import { MAX_FEELING, MAX_RECIPIENT, MAX_SEAL_YEARS, MOODS } from "@/lib/types";

const DAY = 86_400_000;

export const GET = route(async (req) => {
  const params = new URL(req.url).searchParams;
  return getFeed({
    cursor: params.get("cursor"),
    mood: params.get("mood"),
    to: params.get("to"),
    sort: params.get("sort"),
  });
});

/** Tidies the name, and drops a "To:" typed in front of it. */
function readRecipient(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = cleanText(value).replace(/\s+/g, " ").replace(/^to\s*:\s*|^to\s+/i, "");
  if (name.length > MAX_RECIPIENT) {
    throw new ApiError(400, `Please keep who it’s for within ${MAX_RECIPIENT} characters.`);
  }
  return name || null;
}

/** When the post becomes public: now, or a date the writer chose. */
function readOpening(value: unknown): { created_at: string; sealed: boolean } {
  if (value === undefined || value === null) {
    return { created_at: new Date().toISOString(), sealed: false };
  }
  const time = typeof value === "string" ? Date.parse(value) : NaN;
  if (!(time > Date.now()) || time > Date.now() + MAX_SEAL_YEARS * 366 * DAY) {
    throw new ApiError(400, `Please pick a day after today, within ${MAX_SEAL_YEARS} years.`);
  }
  return { created_at: new Date(time).toISOString(), sealed: true };
}

export const POST = route(async (req) => {
  const body = await readBody(req);
  const content = typeof body.content === "string" ? cleanText(body.content) : "";
  if (!content) throw new ApiError(400, "Please write something before releasing.");
  if (content.length > MAX_FEELING) {
    throw new ApiError(400, `Please keep it within ${MAX_FEELING} characters.`);
  }
  const recipient = readRecipient(body.recipient);
  const { created_at, sealed } = readOpening(body.open_at);
  const problem = findProblem(content) ?? (recipient && findProblem(recipient));
  if (problem) throw new ApiError(422, problem);

  await rateLimit(req, "post", 5, 600);
  await rateLimit(req, "post-day", 30, 86_400);

  const { token, hash } = newOwnerToken();
  const feeling = await addFeeling({
    content,
    recipient,
    created_at,
    mood: MOODS.find((tag) => tag === body.mood) ?? null,
    allow_replies: body.allow_replies !== false,
    owner_hash: hash,
  });
  return { feeling, token, sealed };
});
