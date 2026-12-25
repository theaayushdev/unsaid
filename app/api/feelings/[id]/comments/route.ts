import { addComment, findThread, getComments, getFeeling } from "@/lib/feelings";
import { cleanText, findProblem } from "@/lib/safety";
import { ApiError, rateLimit, readBody, requireId, route } from "@/lib/security";
import { MAX_COMMENT, type Feeling } from "@/lib/types";

type Context = { params: Promise<{ id: string }> };

async function visibleFeeling({ params }: Context): Promise<Feeling> {
  const feeling = await getFeeling(requireId((await params).id));
  if (!feeling) throw new ApiError(404, "This is no longer here.");
  return feeling;
}

export const GET = route<Context>(async (_req, ctx) => ({
  comments: await getComments((await visibleFeeling(ctx)).id),
}));

export const POST = route<Context>(async (req, ctx) => {
  const body = await readBody(req);
  const content = typeof body.content === "string" ? cleanText(body.content) : "";
  if (!content) throw new ApiError(400, "Please write something first.");
  if (content.length > MAX_COMMENT) {
    throw new ApiError(400, `Please keep it within ${MAX_COMMENT} characters.`);
  }
  const problem = findProblem(content);
  if (problem) throw new ApiError(422, problem);

  await rateLimit(req, "comment", 15, 600);
  const feeling = await visibleFeeling(ctx);
  if (!feeling.allow_replies) throw new ApiError(403, "The writer only wanted to be heard, so replies are off.");

  let thread: string | null = null;
  if (body.reply_to !== undefined) {
    thread = await findThread(feeling.id, requireId(body.reply_to));
    if (!thread) throw new ApiError(404, "That comment is no longer here.");
  }
  return { comment: await addComment(feeling.id, content, thread) };
});
