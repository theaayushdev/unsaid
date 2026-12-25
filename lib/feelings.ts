import "server-only";
import { db } from "./db";
import { isId, readVisitor, unwrap } from "./security";
import { MOODS, type Comment, type FeedPage, type Feeling, type OwnFeeling } from "./types";

const PAGE_SIZE = 24;
const FEELING = "id, content, mood, recipient, allow_replies, created_at, like_count, comment_count";
const COMMENT = "id, parent_id, content, created_at, like_count";
const TIMESTAMP = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|\+00:00)$/;

const now = () => new Date().toISOString();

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

type FeedOptions = {
  cursor?: string | null;
  mood?: string | null;
  to?: string | null;
  sort?: string | null;
};

/** The most felt posts of the last 30 days. One page only. */
async function getMostFelt(): Promise<FeedPage> {
  const rows = unwrap(
    await db()
      .from("feelings")
      .select(FEELING)
      .eq("hidden", false)
      .gt("like_count", 0)
      .lte("created_at", now())
      .gte("created_at", new Date(Date.now() - 30 * 86_400_000).toISOString())
      .order("like_count", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(PAGE_SIZE),
  ) as Row<Feeling>[];
  return { feelings: await withLikes(rows), next: null };
}

export async function getFeed({ cursor, mood, to, sort }: FeedOptions = {}): Promise<FeedPage> {
  if (sort === "felt") return getMostFelt();

  let query = db()
    .from("feelings")
    .select(FEELING)
    .eq("hidden", false)
    .lte("created_at", now())
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);

  if (mood && (MOODS as readonly string[]).includes(mood)) query = query.eq("mood", mood);
  if (to) query = query.eq("recipient_key", to.toLowerCase());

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
    await db()
      .from("feelings")
      .select(FEELING)
      .eq("id", id)
      .eq("hidden", false)
      .lte("created_at", now())
      .maybeSingle(),
  ) as Row<Feeling> | null;
  return row ? (await withLikes([row]))[0] : null;
}

export async function getRandomFeeling(): Promise<Feeling | null> {
  const rows = unwrap(await db().rpc("random_feeling").select(FEELING)) as unknown as Row<Feeling>[];
  return rows.length ? (await withLikes(rows))[0] : null;
}

/** The writer's own post, even while it is sealed or hidden. Check the owner first. */
export async function getOwnFeeling(id: string): Promise<OwnFeeling> {
  const { hidden, ...row } = unwrap(
    await db().from("feelings").select(`${FEELING}, hidden`).eq("id", id).single(),
  ) as Row<Feeling> & { hidden: boolean };
  const sealed = new Date(row.created_at).getTime() > Date.now();
  return {
    feeling: (await withLikes([row]))[0],
    state: hidden ? "hidden" : sealed ? "sealed" : "public",
  };
}

type NewFeeling = Pick<Feeling, "content" | "mood" | "recipient" | "allow_replies" | "created_at"> & {
  owner_hash: string;
};

export async function addFeeling(values: NewFeeling): Promise<Feeling> {
  const row = unwrap(
    await db().from("feelings").insert(values).select(FEELING).single(),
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

/** The top-level comment a reply belongs under, or null if it can't be replied to. */
export async function findThread(feelingId: string, commentId: string): Promise<string | null> {
  const row = unwrap(
    await db()
      .from("comments")
      .select("id, parent_id")
      .eq("id", commentId)
      .eq("feeling_id", feelingId)
      .eq("hidden", false)
      .maybeSingle(),
  ) as { id: string; parent_id: string | null } | null;
  return row && (row.parent_id ?? row.id);
}

export async function addComment(
  feelingId: string,
  content: string,
  parentId: string | null,
): Promise<Comment> {
  const row = unwrap(
    await db().from("comments").insert({ feeling_id: feelingId, content, parent_id: parentId }).select(COMMENT).single(),
  ) as Row<Comment>;
  return { ...row, liked: false };
}

/** True when the item exists and is publicly visible. */
export async function isVisible(type: "feeling" | "comment", id: string): Promise<boolean> {
  const table = type === "feeling" ? "feelings" : "comments";
  return !!unwrap(
    await db().from(table).select("id").eq("id", id).eq("hidden", false).lte("created_at", now()).maybeSingle(),
  );
}
