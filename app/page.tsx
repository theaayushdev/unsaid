import { connection } from "next/server";
import Home from "@/components/Home";
import { getFeed } from "@/lib/feelings";

export default async function HomePage() {
  await connection(); // never contact the database at build time
  const feed = await getFeed().catch((error) => {
    console.error("Could not load the feed:", error);
    return null;
  });
  return <Home initial={feed} />;
}
