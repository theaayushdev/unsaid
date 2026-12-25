import { getOwnFeeling } from "@/lib/feelings";
import { readBody, requireId, requireOwner, route } from "@/lib/security";

/** Opens a post through its private link. The token travels in the body, never in the address. */
export const POST = route(async (req) => {
  const body = await readBody(req);
  const id = requireId(body.id);
  await requireOwner(id, body.token);
  return getOwnFeeling(id);
});
