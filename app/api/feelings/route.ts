import { addFeeling, getFeed } from "@/lib/feelings";
import { cleanText, findProblem } from "@/lib/safety";
import { ApiError, ownerToken, rateLimit, readBody, route } from "@/lib/security";
import { MAX_FEELING, MOODS } from "@/lib/types";

export const GET = route(async (req) => {
  const params = new URL(req.url).searchParams;
  return getFeed(params.get("cursor"), params.get("mood"));
});

export const POST = route(async (req) => {
  const body = await readBody(req);
  const content = typeof body.content === "string" ? cleanText(body.content) : "";
  if (!content) throw new ApiError(400, "Please write something before releasing.");
  if (content.length > MAX_FEELING) {
    throw new ApiError(400, `Please keep it within ${MAX_FEELING} characters.`);
  }
  const problem = findProblem(content);
  if (problem) throw new ApiError(422, problem);

  await rateLimit(req, "post", 5, 600);
  await rateLimit(req, "post-day", 30, 86_400);

  const mood = MOODS.find((tag) => tag === body.mood) ?? null;
  const feeling = await addFeeling(content, mood);
  return { feeling, token: ownerToken(feeling.id) };
});
