import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

type RequestBody = {
  content?: string;
  mood?: string;
};

const MAX_LENGTH = 800;

export async function POST(req: Request) {
  const now = Date.now();

  const body = (await req.json().catch(() => null)) as RequestBody | null;
  if (!body || typeof body.content !== "string") {
    return NextResponse.json(
      { error: "Content is required." },
      { status: 400 },
    );
  }

  const content = body.content.trim();
  if (!content) {
    return NextResponse.json(
      { error: "Please write something before releasing." },
      { status: 400 },
    );
  }

  if (content.length > MAX_LENGTH) {
    return NextResponse.json(
      { error: `Please keep it within ${MAX_LENGTH} characters.` },
      { status: 400 },
    );
  }

  const mood =
    typeof body.mood === "string" && body.mood.length <= 40
      ? body.mood
      : null;

  const { data, error } = await supabaseServer
    .from("feelings")
    .insert({ content, mood })
    .select("*")
    .single();

  if (error) {
    console.error("Error inserting feeling", error);
    return NextResponse.json(
      { error: "Could not release this right now. Please try again." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      feeling: data,
      receivedAt: now,
    },
    { status: 201 },
  );
}


