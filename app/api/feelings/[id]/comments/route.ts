import { addComment, getComments, isVisible } from "@/lib/feelings";
import { cleanText, findProblem } from "@/lib/safety";
import { ApiError, rateLimit, readBody, requireId, route } from "@/lib/security";
import { MAX_COMMENT } from "@/lib/types";

type Context = { params: Promise<{ id: string }> };

async function visibleId({ params }: Context): Promise<string> {
  const id = requireId((await params).id);
  if (!(await isVisible("feeling", id))) throw new ApiError(404, "This is no longer here.");
  return id;
}

export const GET = route<Context>(async (_req, ctx) => ({
  comments: await getComments(await visibleId(ctx)),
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
  return { comment: await addComment(await visibleId(ctx), content) };
});
