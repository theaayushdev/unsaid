import "server-only";
import { db } from "./db";
import { isId, readVisitor, unwrap } from "./security";
import { MOODS, type Comment, type FeedPage, type Feeling } from "./types";

const PAGE_SIZE = 24;
const FEELING = "id, content, mood, created_at, like_count, comment_count";
const COMMENT = "id, content, created_at, like_count";
const TIMESTAMP = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|\+00:00)$/;

type Row<T> = Omit<T, "liked">;

async function likedIds(
  table: "likes" | "comment_likes",
  column: "feeling_id" | "comment_id",
  ids: string[],
): Promise<Set<string>> {
  const visitor = await readVisitor();
  if (!visitor || !ids.length) return new Set();
  const rows = unwrap(
    await db().from(table).select(column).eq("visitor", visitor).in(column, ids),
  ) as unknown as Record<string, string>[];
  return new Set(rows.map((row) => row[column]));
}

async function withLikes(rows: Row<Feeling>[]): Promise<Feeling[]> {
  const liked = await likedIds("likes", "feeling_id", rows.map((row) => row.id));
  return rows.map((row) => ({ ...row, liked: liked.has(row.id) }));
}

export async function getFeed(cursor?: string | null, mood?: string | null): Promise<FeedPage> {
  let query = db()
    .from("feelings")
    .select(FEELING)
    .eq("hidden", false)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);

  if (mood && (MOODS as readonly string[]).includes(mood)) query = query.eq("mood", mood);

  // Checked strictly, because these values go into a filter expression.
  const [at, id] = (cursor ?? "").split("_");
  if (TIMESTAMP.test(at) && isId(id)) {
    query = query.or(`created_at.lt."${at}",and(created_at.eq."${at}",id.lt.${id})`);
  }

  const rows = unwrap(await query) as Row<Feeling>[];
  const page = rows.slice(0, PAGE_SIZE);
  const last = page.at(-1);
  return {
    feelings: await withLikes(page),
    next: rows.length > PAGE_SIZE && last ? `${last.created_at}_${last.id}` : null,
  };
}

export async function getFeeling(id: string): Promise<Feeling | null> {
  if (!isId(id)) return null;
  const row = unwrap(
    await db().from("feelings").select(FEELING).eq("id", id).eq("hidden", false).maybeSingle(),
  ) as Row<Feeling> | null;
  return row ? (await withLikes([row]))[0] : null;
}

export async function getRandomFeeling(): Promise<Feeling | null> {
  const rows = unwrap(await db().rpc("random_feeling").select(FEELING)) as unknown as Row<Feeling>[];
  return rows.length ? (await withLikes(rows))[0] : null;
}

export async function addFeeling(content: string, mood: string | null): Promise<Feeling> {
  const row = unwrap(
    await db().from("feelings").insert({ content, mood }).select(FEELING).single(),
  ) as Row<Feeling>;
  return { ...row, liked: false };
}

export async function getComments(feelingId: string): Promise<Comment[]> {
  // The newest 200, shown oldest first.
  const rows = (
    unwrap(
      await db()
        .from("comments")
        .select(COMMENT)
        .eq("feeling_id", feelingId)
        .eq("hidden", false)
        .order("created_at", { ascending: false })
        .limit(200),
    ) as Row<Comment>[]
  ).reverse();
  const liked = await likedIds("comment_likes", "comment_id", rows.map((row) => row.id));
  return rows.map((row) => ({ ...row, liked: liked.has(row.id) }));
}

export async function addComment(feelingId: string, content: string): Promise<Comment> {
  const row = unwrap(
    await db().from("comments").insert({ feeling_id: feelingId, content }).select(COMMENT).single(),
  ) as Row<Comment>;
  return { ...row, liked: false };
}

/** True when the item exists and is publicly visible. */
export async function isVisible(type: "feeling" | "comment", id: string): Promise<boolean> {
  const table = type === "feeling" ? "feelings" : "comments";
  return !!unwrap(
    await db().from(table).select("id").eq("id", id).eq("hidden", false).maybeSingle(),
  );
}
