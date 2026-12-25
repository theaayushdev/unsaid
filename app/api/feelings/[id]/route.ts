import { db } from "@/lib/db";
import { ApiError, readBody, requireId, requireOwner, route, unwrap } from "@/lib/security";

type Context = { params: Promise<{ id: string }> };

// Both need the token from the writer's private link.

export const PATCH = route<Context>(async (req, { params }) => {
  const id = requireId((await params).id);
  const { token, allow_replies } = await readBody(req);
  await requireOwner(id, token);
  if (typeof allow_replies !== "boolean") throw new ApiError(400, "That request wasn’t valid.");
  unwrap(await db().from("feelings").update({ allow_replies }).eq("id", id));
});

export const DELETE = route<Context>(async (req, { params }) => {
  const id = requireId((await params).id);
  await requireOwner(id, (await readBody(req)).token);
  unwrap(await db().from("feelings").delete().eq("id", id));
});
