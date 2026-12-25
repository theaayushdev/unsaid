import { db } from "@/lib/db";
import { isVisible } from "@/lib/feelings";
import { ApiError, ensureVisitor, rateLimit, readBody, requireId, route, unwrap } from "@/lib/security";

export const POST = route(async (req) => {
  const body = await readBody(req);
  const id = requireId(body.id);
  if (body.type !== "feeling" && body.type !== "comment") {
    throw new ApiError(400, "That request wasn’t valid.");
  }
  await rateLimit(req, "like", 120, 600);

  const visitor = await ensureVisitor();
  const table = body.type === "feeling" ? "likes" : "comment_likes";
  const column = body.type === "feeling" ? "feeling_id" : "comment_id";

  if (body.liked === false) {
    unwrap(await db().from(table).delete().eq(column, id).eq("visitor", visitor));
    return;
  }
  if (!(await isVisible(body.type, id))) throw new ApiError(404, "This is no longer here.");
  unwrap(
    await db()
      .from(table)
      .upsert({ [column]: id, visitor }, { onConflict: `${column},visitor`, ignoreDuplicates: true }),
  );
});
