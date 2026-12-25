import { db } from "@/lib/db";
import { ApiError, isOwner, readBody, requireId, route, unwrap } from "@/lib/security";

type Context = { params: Promise<{ id: string }> };

/** Lets a writer take back their own post, using the token they got on release. */
export const DELETE = route<Context>(async (req, { params }) => {
  const id = requireId((await params).id);
  const { token } = await readBody(req);
  if (!isOwner(id, token)) throw new ApiError(403, "Only the writer can take this back.");
  unwrap(await db().from("feelings").delete().eq("id", id));
});
