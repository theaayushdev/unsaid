"use client";

import { useEffect, useState, useRef } from "react";
import { supabaseBrowser } from "@/lib/supabaseBrowser";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { containsProfanity, canPost, recordPost } from "@/lib/safety";
import CommentItem from "./CommentItem";

interface Comment {
    id: string;
    content: string;
    created_at: string;
}

interface CommentModalProps {
    isOpen: boolean;
    onClose: () => void;
    feeling: {
        id: string;
        content: string;
        mood?: string | null;
        created_at: string;
    };
}

export default function CommentModal({ isOpen, onClose, feeling }: CommentModalProps) {
    const [comments, setComments] = useState<Comment[]>([]);
    const [newComment, setNewComment] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isOpen) return;

        const fetchComments = async () => {
            setIsLoading(true);
            const { data, error } = await supabaseBrowser
                .from("comments")
                .select("*")
                .eq("feeling_id", feeling.id)
                .order("created_at", { ascending: true });

            if (!error && data) {
                setComments(data || []);
            }
            setIsLoading(false);
        };

        fetchComments();

        const channel = supabaseBrowser
            .channel(`comments-${feeling.id}`)
            .on(
                "postgres_changes",
                {
                    event: "INSERT",
                    schema: "public",
                    table: "comments",
                    filter: `feeling_id=eq.${feeling.id}`,
                },
                (payload) => {
                    setComments((prev) => [...prev, payload.new as Comment]);
                }
            )
            .on(
                "postgres_changes",
                {
                    event: "DELETE",
                    schema: "public",
                    table: "comments",
                },
                (payload) => {
                    setComments((prev) => prev.filter(c => c.id !== payload.old.id));
                }
            )
            .subscribe();

        document.body.style.overflow = "hidden";

        return () => {
            supabaseBrowser.removeChannel(channel);
            document.body.style.overflow = "auto";
        };
    }, [isOpen, feeling.id]);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTo({
                top: scrollRef.current.scrollHeight,
                behavior: "smooth"
            });
        }
    }, [comments]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newComment.trim() || isSubmitting) return;

        // Safety checks
        if (containsProfanity(newComment)) {
            alert("Please keep your echo kind and safe.");
            return;
        }

        const { allowed, remainingSeconds } = canPost("comment");
        if (!allowed) {
            alert(`Please wait ${remainingSeconds} seconds before sending another echo.`);
            return;
        }

        setIsSubmitting(true);
        const { error } = await supabaseBrowser
            .from("comments")
            .insert({
                feeling_id: feeling.id,
                content: newComment.trim(),
            });

        if (!error) {
            setNewComment("");
            recordPost("comment");
            const commentedFeelings = JSON.parse(localStorage.getItem("unsaid_comments") || "[]");
            if (!commentedFeelings.includes(feeling.id)) {
                commentedFeelings.push(feeling.id);
                localStorage.setItem("unsaid_comments", JSON.stringify(commentedFeelings));
            }
        }
        setIsSubmitting(false);
    };

    if (typeof document === "undefined") return null;

    return createPortal(
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 lg:p-12">
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-neutral-950/60 backdrop-blur-xl"
                        onClick={onClose}
                    />

                    {/* Modal Container */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 40 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 40 }}
                        transition={{ type: "spring", damping: 25, stiffness: 200 }}
                        className="relative w-full max-w-6xl h-[85vh] bg-white rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col md:flex-row border border-neutral-200"
                    >

                        <button
                            onClick={onClose}
                            className="absolute top-6 right-6 z-10 md:hidden p-3 rounded-full bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                        >
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>

                        {/* Left Side: Original Confession */}
                        <div className="w-full md:w-5/12 p-8 md:p-16 flex flex-col justify-center bg-stone-50/50 border-b md:border-b-0 md:border-r border-stone-100 overflow-y-auto">
                            <div className="w-full text-center">
                                <header className="mb-8 flex items-center justify-center gap-3 text-xs font-bold tracking-[0.2em] text-stone-400 uppercase">
                                    <span className="h-px w-8 bg-stone-200" />
                                    <span>The Unsaid Pulse</span>
                                    <span className="h-px w-8 bg-stone-200" />
                                </header>
                                <p className={`font-serif leading-[1.5] text-stone-900 whitespace-pre-wrap break-words ${feeling.content.length > 400 ? 'text-lg md:text-xl' : 'text-2xl md:text-3xl'
                                    }`}>
                                    {feeling.content}
                                </p>
                                <footer className="mt-10 pt-8 border-t border-stone-200/60 text-xs font-medium text-stone-400 uppercase tracking-widest">
                                    Captured {new Date(feeling.created_at).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}
                                </footer>
                            </div>
                        </div>

                        {/* Right Side: Comments */}
                        <div className="w-full md:w-7/12 flex flex-col h-full bg-white relative">
                            <header className="px-8 py-6 border-b border-stone-100 flex items-center justify-between bg-white z-10">
                                <div>
                                    <h3 className="font-serif font-bold text-2xl text-stone-900">Echoes</h3>
                                    <p className="text-xs text-stone-400 mt-1 font-medium italic">Gentle responses from the void</p>
                                </div>
                                <button
                                    onClick={onClose}
                                    className="hidden md:flex p-2.5 rounded-full text-stone-300 hover:text-stone-900 hover:bg-stone-50 transition-all duration-300"
                                >
                                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </header>

                            <div
                                ref={scrollRef}
                                className="flex-1 overflow-y-auto p-8 space-y-8 bg-white/50 scroll-smooth"
                                style={{ scrollbarWidth: 'thin' }}
                            >
                                {isLoading ? (
                                    <div className="flex flex-col items-center justify-center h-full space-y-4">
                                        <div className="w-8 h-8 border-2 border-stone-200 border-t-stone-800 rounded-full animate-spin" />
                                        <p className="text-sm text-stone-400 font-serif italic">Listening for the faintest echoes...</p>
                                    </div>
                                ) : comments.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center h-full text-center space-y-4 opacity-30">
                                        <svg className="w-12 h-12 text-stone-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                                        </svg>
                                        <p className="text-base font-serif italic text-stone-500">The room is quiet. Break the silence?</p>
                                    </div>
                                ) : (
                                    <div className="space-y-6">
                                        {comments.map((comment) => (
                                            <CommentItem
                                                key={comment.id}
                                                comment={comment}
                                                onDelete={(id) => setComments(prev => prev.filter(c => c.id !== id))}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="p-8 border-t border-stone-100 bg-stone-50/30">
                                <form onSubmit={handleSubmit} className="relative group">
                                    <textarea
                                        value={newComment}
                                        onChange={(e) => setNewComment(e.target.value)}
                                        placeholder="Whisper back a kind word..."
                                        className="w-full resize-none rounded-3xl border border-stone-200 bg-white px-6 py-5 pr-16 text-[15px] text-black focus:border-stone-400 focus:ring-0 focus:outline-none transition-all duration-300 shadow-sm placeholder:text-stone-300 leading-relaxed min-h-[100px]"
                                        rows={2}
                                        maxLength={500}
                                    />
                                    <button
                                        type="submit"
                                        disabled={!newComment.trim() || isSubmitting}
                                        className="absolute right-4 bottom-4 p-3 rounded-full bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-20 disabled:grayscale transition-all duration-300 shadow-lg active:scale-90"
                                        aria-label="Release echo"
                                    >
                                        <svg className="w-5 h-5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                                        </svg>
                                    </button>
                                </form>
                                <div className="mt-4 flex items-center justify-between px-2">
                                    <p className="text-[11px] text-stone-400 font-medium tracking-wide uppercase italic">
                                        Always Anonymous
                                    </p>
                                    <p className="text-[11px] text-stone-400 font-bold">
                                        {newComment.length} / 500
                                    </p>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>,
        document.body
    );
}
