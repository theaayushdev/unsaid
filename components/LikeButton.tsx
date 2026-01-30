"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabaseBrowser";
import { isAdmin } from "@/lib/admin";

interface LikeButtonProps {
    feelingId: string;
    onDelete?: () => void;
}

export default function LikeButton({ feelingId, onDelete }: LikeButtonProps) {
    const [likes, setLikes] = useState(0);
    const [hasLiked, setHasLiked] = useState(false);
    const [isLiking, setIsLiking] = useState(false);
    const [admin, setAdmin] = useState(false);

    useEffect(() => {
        setAdmin(isAdmin());
        const likedFeelings = JSON.parse(localStorage.getItem("unsaid_likes") || "[]");
        setHasLiked(likedFeelings.includes(feelingId));

        const fetchLikes = async () => {
            const { count, error } = await supabaseBrowser
                .from("likes")
                .select("*", { count: "exact", head: true })
                .eq("feeling_id", feelingId);

            if (!error && count !== null) {
                setLikes(count);
            }
        };

        fetchLikes();

        const channel = supabaseBrowser
            .channel(`likes-${feelingId}`)
            .on(
                "postgres_changes",
                {
                    event: "INSERT",
                    schema: "public",
                    table: "likes",
                    filter: `feeling_id=eq.${feelingId}`,
                },
                () => {
                    setLikes((prev) => prev + 1);
                }
            )
            .subscribe();

        return () => {
            supabaseBrowser.removeChannel(channel);
        };
    }, [feelingId]);

    const handleLike = async () => {
        if (hasLiked || isLiking) return;
        setIsLiking(true);
        const { error } = await supabaseBrowser
            .from("likes")
            .insert({ feeling_id: feelingId });

        if (!error) {
            const likedFeelings = JSON.parse(localStorage.getItem("unsaid_likes") || "[]");
            likedFeelings.push(feelingId);
            localStorage.setItem("unsaid_likes", JSON.stringify(likedFeelings));
            setHasLiked(true);
        }
        setIsLiking(false);
    };

    const handleDelete = async () => {
        if (!confirm("Are you sure you want to delete this confession?")) return;
        const { error } = await supabaseBrowser
            .from("feelings")
            .delete()
            .eq("id", feelingId);

        if (!error && onDelete) {
            onDelete();
        }
    };

    return (
        <div className="flex items-center gap-2">
            <button
                type="button"
                onClick={handleLike}
                disabled={hasLiked || isLiking}
                className={`group flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all active:scale-95 ${hasLiked
                    ? "border-rose-200 bg-rose-50 text-rose-600"
                    : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-900 hover:text-neutral-900"
                    } disabled:cursor-default`}
            >
                <svg
                    viewBox="0 0 24 24"
                    className={`h-4 w-4 transition-transform ${hasLiked ? "fill-rose-500 stroke-rose-500 scale-110" : "fill-none stroke-current group-hover:scale-110"
                        }`}
                    strokeWidth={2}
                >
                    <path d="M12.1 5.21C11.24 4.34 10.09 3.9 8.94 3.9C6.5 3.9 4.5 5.9 4.5 8.34C4.5 12.04 8.4 14.88 11.37 17.39C11.58 17.57 11.79 17.74 12 17.9C12.21 17.74 12.42 17.57 12.63 17.39C15.6 14.88 19.5 12.04 19.5 8.34C19.5 5.9 17.5 3.9 15.06 3.9C13.91 3.9 12.76 4.34 11.9 5.21L12 5.31L12.1 5.21Z" />
                </svg>
                <span>{likes}</span>
                {hasLiked && <span className="ml-1 text-[10px] font-bold uppercase tracking-tighter">Felt</span>}
            </button>

            {admin && (
                <button
                    onClick={handleDelete}
                    className="p-1.5 text-neutral-400 hover:text-red-500 transition-colors"
                    title="Admin: Delete Post"
                >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                </button>
            )}
        </div>
    );
}
