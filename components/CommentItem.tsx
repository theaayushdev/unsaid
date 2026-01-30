"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabaseBrowser";
import { motion } from "framer-motion";
import { isAdmin } from "@/lib/admin";

interface CommentItemProps {
    comment: {
        id: string;
        content: string;
        created_at: string;
    };
    onDelete: (id: string) => void;
}

export default function CommentItem({ comment, onDelete }: CommentItemProps) {
    const [likes, setLikes] = useState(0);
    const [hasLiked, setHasLiked] = useState(false);
    const [isLiking, setIsLiking] = useState(false);
    const [admin, setAdmin] = useState(false);

    useEffect(() => {
        setAdmin(isAdmin());
        const likedComments = JSON.parse(localStorage.getItem("unsaid_comment_likes") || "[]");
        setHasLiked(likedComments.includes(comment.id));

        const fetchLikes = async () => {
            const { count, error } = await supabaseBrowser
                .from("comment_likes")
                .select("*", { count: "exact", head: true })
                .eq("comment_id", comment.id);

            if (!error && count !== null) {
                setLikes(count);
            }
        };

        fetchLikes();

        const channel = supabaseBrowser
            .channel(`comment-likes-${comment.id}`)
            .on(
                "postgres_changes",
                {
                    event: "INSERT",
                    schema: "public",
                    table: "comment_likes",
                    filter: `comment_id=eq.${comment.id}`,
                },
                () => {
                    setLikes(prev => prev + 1);
                }
            )
            .subscribe();

        return () => {
            supabaseBrowser.removeChannel(channel);
        };
    }, [comment.id]);

    const handleLike = async () => {
        if (hasLiked || isLiking) return;
        setIsLiking(true);

        const { error } = await supabaseBrowser
            .from("comment_likes")
            .insert({ comment_id: comment.id });

        if (!error) {
            const likedComments = JSON.parse(localStorage.getItem("unsaid_comment_likes") || "[]");
            likedComments.push(comment.id);
            localStorage.setItem("unsaid_comment_likes", JSON.stringify(likedComments));
            setHasLiked(true);
        }
        setIsLiking(false);
    };

    const handleDelete = async () => {
        if (!confirm("Delete this echo?")) return;
        const { error } = await supabaseBrowser
            .from("comments")
            .delete()
            .eq("id", comment.id);

        if (!error) {
            onDelete(comment.id);
        }
    };

    return (
        <motion.div
            layout
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex flex-col space-y-1 group items-start"
        >
            <div className="flex items-start gap-2 max-w-[90%] group">
                <p className="text-[16px] leading-[1.6] text-black bg-stone-100/80 backdrop-blur-sm rounded-[1.5rem] rounded-bl-none px-5 py-3 shadow-sm group-hover:bg-stone-200/90 transition-colors duration-300 break-words w-fit">
                    {comment.content}
                </p>

                {/* Comment Like Button */}
                <button
                    onClick={handleLike}
                    disabled={hasLiked || isLiking}
                    className={`mt-4 p-1 rounded-full transition-all active:scale-90 ${hasLiked ? "text-rose-500" : "text-stone-300 hover:text-rose-400"
                        }`}
                >
                    <svg className={`w-4 h-4 ${hasLiked ? "fill-current" : "fill-none"}`} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path d="M12.1 5.21C11.24 4.34 10.09 3.9 8.94 3.9C6.5 3.9 4.5 5.9 4.5 8.34C4.5 12.04 8.4 14.88 11.37 17.39C11.58 17.57 11.79 17.74 12 17.9C12.21 17.74 12.42 17.57 12.63 17.39C15.6 14.88 19.5 12.04 19.5 8.34C19.5 5.9 17.5 3.9 15.06 3.9C13.91 3.9 12.76 4.34 11.9 5.21L12 5.31L12.1 5.21Z" />
                    </svg>
                </button>
            </div>

            <div className="flex items-center gap-3 ml-2">
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">
                    {new Date(comment.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
                {likes > 0 && (
                    <span className="text-[10px] font-bold text-rose-400 uppercase tracking-tighter">
                        {likes} {likes === 1 ? "pulse" : "pulses"}
                    </span>
                )}
                {hasLiked && (
                    <span className="text-[10px] font-bold text-rose-500 uppercase tracking-tighter">Felt</span>
                )}
                {admin && (
                    <button
                        onClick={handleDelete}
                        className="text-[10px] font-bold text-red-400 uppercase tracking-widest hover:text-red-600 transition-colors"
                    >
                        Delete
                    </button>
                )}
            </div>
        </motion.div>
    );
}
