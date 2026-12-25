"use client";

import { useState } from "react";
import type { Feeling } from "@/lib/types";
import Comments from "./Comments";
import { FeelingMeta, FeelingText } from "./FeelingDialog";

export default function SingleFeeling({ feeling: initial }: { feeling: Feeling }) {
  const [feeling, setFeeling] = useState(initial);
  return (
    <article className="mt-10 space-y-6">
      <FeelingText feeling={feeling} />
      <FeelingMeta feeling={feeling} onLike={(state) => setFeeling((f) => ({ ...f, ...state }))} />
      <hr className="border-line" />
      <Comments feelingId={feeling.id} open={feeling.allow_replies} />
    </article>
  );
}
