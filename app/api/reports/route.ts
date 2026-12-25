import { db } from "@/lib/db";
import { isVisible } from "@/lib/feelings";
import { ApiError, rateLimit, readBody, reporterId, requireId, route, unwrap } from "@/lib/security";
import { REPORT_REASONS } from "@/lib/types";

export const POST = route(async (req) => {
  const body = await readBody(req);
  const id = requireId(body.id);
  const reason = REPORT_REASONS.find((item) => item === body.reason);
  if (!reason || (body.type !== "feeling" && body.type !== "comment")) {
    throw new ApiError(400, "Please choose a reason.");
  }
  await rateLimit(req, "report", 10, 3600);
  if (!(await isVisible(body.type, id))) return;
  unwrap(
    await db().rpc("report_item", {
      p_type: body.type,
      p_id: id,
      p_reporter: reporterId(req),
      p_reason: reason,
    }),
  );
});
