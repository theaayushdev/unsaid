"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabaseBrowser";
import CommentModal from "./CommentModal";

interface CommentButtonProps {
    feeling: {
        id: string;
        content: string;
        mood?: string | null;
        created_at: string;
    };
}

export default function CommentButton({ feeling }: CommentButtonProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [commentCount, setCommentCount] = useState(0);

    useEffect(() => {
        // Initial comment count
        const fetchCount = async () => {
            const { count, error } = await supabaseBrowser
                .from("comments")
                .select("*", { count: "exact", head: true })
                .eq("feeling_id", feeling.id);

            if (!error && count !== null) {
                setCommentCount(count);
            }
        };

        fetchCount();

        // Real-time subscription for comment count
        const channel = supabaseBrowser
            .channel(`comment-count-${feeling.id}`)
            .on(
                "postgres_changes",
                {
                    event: "INSERT",
                    schema: "public",
                    table: "comments",
                    filter: `feeling_id=eq.${feeling.id}`,
                },
                () => {
                    setCommentCount((prev) => prev + 1);
                }
            )
            .subscribe();

        return () => {
            supabaseBrowser.removeChannel(channel);
        };
    }, [feeling.id]);

    return (
        <>
            <button
                type="button"
                onClick={() => setIsOpen(true)}
                className="group flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-600 transition-all hover:border-neutral-900 hover:text-neutral-900 active:scale-95"
                aria-label="View comments ."
            >
                <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4 fill-none stroke-current"
                    strokeWidth={2}
                >
                    <path d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>{commentCount}</span>
            </button>

            <CommentModal
                isOpen={isOpen}
                onClose={() => setIsOpen(false)}
                feeling={feeling}
            />
        </>
    );
}
