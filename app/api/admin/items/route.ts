import { db } from "@/lib/db";
import { ApiError, readBody, requireAdmin, requireId, route, unwrap } from "@/lib/security";
import type { AdminItem, ItemType } from "@/lib/types";

const COLUMNS = "id, content, created_at, hidden, reviewed";
const LIMIT = 200;
const TABLES = { feeling: "feelings", comment: "comments" } as const;

type Row = Omit<AdminItem, "type" | "reasons">;
type ReportRow = { reason: string; feelings: Row | null; comments: Row | null };

async function list(type: ItemType, onlyHidden: boolean): Promise<AdminItem[]> {
  let query = db()
    .from(TABLES[type])
    .select(COLUMNS)
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (onlyHidden) query = query.eq("hidden", true);
  return (unwrap(await query) as Row[]).map((row) => ({ ...row, type, reasons: [] }));
}

async function listReported(): Promise<AdminItem[]> {
  const rows = unwrap(
    await db()
      .from("reports")
      .select(`reason, feelings(${COLUMNS}), comments(${COLUMNS})`)
      .order("created_at", { ascending: false })
      .limit(1000),
  ) as unknown as ReportRow[];

  const items = new Map<string, AdminItem>();
  for (const { reason, feelings, comments } of rows) {
    const row = feelings ?? comments;
    if (!row) continue;
    const item = items.get(row.id) ?? {
      ...row,
      type: feelings ? ("feeling" as const) : ("comment" as const),
      reasons: [],
    };
    item.reasons.push(reason);
    items.set(row.id, item);
  }
  return [...items.values()].sort((a, b) => b.reasons.length - a.reasons.length);
}

export const GET = route(async (req) => {
  await requireAdmin();
  switch (new URL(req.url).searchParams.get("view")) {
    case "reported":
      return { items: await listReported() };
    case "hidden":
      return { items: (await Promise.all([list("feeling", true), list("comment", true)])).flat() };
    case "comments":
      return { items: await list("comment", false) };
    default:
      return { items: await list("feeling", false) };
  }
});

export const POST = route(async (req) => {
  await requireAdmin();
  const body = await readBody(req);
  const id = requireId(body.id);
  if (body.type !== "feeling" && body.type !== "comment") throw new ApiError(400, "Unknown type.");
  const table = TABLES[body.type];

  if (body.action === "delete") {
    unwrap(await db().from(table).delete().eq("id", id));
    return;
  }
  if (body.action !== "approve" && body.action !== "hide") throw new ApiError(400, "Unknown action.");

  const approved = body.action === "approve";
  unwrap(await db().from(table).update({ hidden: !approved, reviewed: approved }).eq("id", id));
  // Handled either way, so it leaves the reported list.
  unwrap(await db().from("reports").delete().eq(`${body.type}_id`, id));
});
