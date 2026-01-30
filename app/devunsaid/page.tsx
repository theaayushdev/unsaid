"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabaseBrowser";

type Comment = {
    id: string;
    content: string;
    created_at: string;
};

type Feeling = {
    id: string;
    content: string;
    created_at: string;
    mood: string | null;
    comments?: Comment[];
    showComments?: boolean;
};

export default function AdminPage() {
    const [password, setPassword] = useState("");
    const [isAuthorized, setIsAuthorized] = useState(false);
    const [feelings, setFeelings] = useState<Feeling[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const saved = localStorage.getItem("admin_pass");
        if (saved) {
            setPassword(saved);
            setIsAuthorized(true);
        }
    }, []);

    useEffect(() => {
        if (isAuthorized) {
            loadFeelings();
        }
    }, [isAuthorized]);

    const loadFeelings = async () => {
        setLoading(true);
        const { data, error } = await supabaseBrowser
            .from("feelings")
            .select("*")
            .order("created_at", { ascending: false });

        if (!error && data) {
            setFeelings(data.map(f => ({ ...f, showComments: false })));
        }
        setLoading(false);
    };

    const handleLogin = (e: React.FormEvent) => {
        e.preventDefault();
        localStorage.setItem("admin_pass", password);
        setIsAuthorized(true);
    };

    const handleDeleteFeeling = async (id: string, content: string) => {
        if (!confirm(`Are you sure you want to delete this confession?\n\n"${content.substring(0, 50)}..."`)) return;

        const res = await fetch(`/api/feelings/${id}`, {
            method: "DELETE",
            headers: {
                "Authorization": `Bearer ${password}`
            }
        });

        if (res.ok) {
            setFeelings(feelings.filter(f => f.id !== id));
        } else {
            alert("Unauthorized or failed to delete. Check your password.");
            if (res.status === 401) {
                setIsAuthorized(false);
                localStorage.removeItem("admin_pass");
            }
        }
    };

    const toggleComments = async (feelingId: string) => {
        const feeling = feelings.find(f => f.id === feelingId);
        if (!feeling) return;

        if (feeling.showComments) {
            setFeelings(feelings.map(f => f.id === feelingId ? { ...f, showComments: false } : f));
            return;
        }

        // Fetch comments if not already loaded or just refresh
        const { data, error } = await supabaseBrowser
            .from("comments")
            .select("*")
            .eq("feeling_id", feelingId)
            .order("created_at", { ascending: true });

        if (!error && data) {
            setFeelings(feelings.map(f =>
                f.id === feelingId ? { ...f, comments: data, showComments: true } : f
            ));
        }
    };

    const handleDeleteComment = async (feelingId: string, commentId: string) => {
        if (!confirm("Are you sure you want to delete this comment?")) return;

        const res = await fetch(`/api/comments/${commentId}`, {
            method: "DELETE",
            headers: {
                "Authorization": `Bearer ${password}`
            }
        });

        if (res.ok) {
            setFeelings(feelings.map(f => {
                if (f.id === feelingId && f.comments) {
                    return { ...f, comments: f.comments.filter(c => c.id !== commentId) };
                }
                return f;
            }));
        } else {
            alert("Failed to delete comment.");
        }
    };

    if (!isAuthorized) {
        return (
            <main className="min-h-screen bg-neutral-50 flex items-center justify-center px-4">
                <form onSubmit={handleLogin} className="w-full max-w-sm space-y-4">
                    <h1 className="text-2xl font-light text-center mb-8">Admin Access</h1>
                    <input
                        type="password"
                        placeholder="Admin Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-xl border border-neutral-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-neutral-500"
                    />
                    <button
                        type="submit"
                        className="w-full rounded-xl bg-neutral-900 text-white py-2 hover:bg-neutral-800 transition-colors"
                    >
                        Enter
                    </button>
                </form>
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-neutral-50 p-4 sm:p-8">
            <div className="max-w-4xl mx-auto">
                <header className="flex justify-between items-center mb-10">
                    <h1 className="text-3xl font-light">Unsaid Management</h1>
                    <button
                        onClick={() => { setIsAuthorized(false); localStorage.removeItem("admin_pass"); }}
                        className="text-sm text-neutral-500 hover:text-neutral-900"
                    >
                        Logout
                    </button>
                </header>

                {loading ? (
                    <p>Loading...</p>
                ) : (
                    <div className="space-y-6">
                        {feelings.map((feeling) => (
                            <article
                                key={feeling.id}
                                className="bg-white border border-neutral-200 rounded-2xl p-6 shadow-sm transition-shadow hover:shadow-md"
                            >
                                <div className="flex justify-between items-start gap-4 mb-4">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-3 mb-2 text-[10px] text-neutral-400 uppercase tracking-[0.2em] font-bold">
                                            <span>{new Date(feeling.created_at).toLocaleString()}</span>
                                            {feeling.mood && (
                                                <span className="bg-neutral-100 px-2 py-0.5 rounded text-neutral-600 font-medium">{feeling.mood}</span>
                                            )}
                                        </div>
                                        <p className="text-neutral-900 text-lg leading-relaxed whitespace-pre-wrap">{feeling.content}</p>
                                    </div>
                                    <div className="flex flex-col gap-2">
                                        <button
                                            onClick={() => handleDeleteFeeling(feeling.id, feeling.content)}
                                            className="px-4 py-1.5 rounded-full bg-red-50 text-red-600 text-xs font-bold hover:bg-red-100 transition-colors uppercase tracking-wider"
                                        >
                                            Delete Post
                                        </button>
                                        <button
                                            onClick={() => toggleComments(feeling.id)}
                                            className="px-4 py-1.5 rounded-full bg-neutral-100 text-neutral-600 text-xs font-bold hover:bg-neutral-200 transition-colors uppercase tracking-wider"
                                        >
                                            {feeling.showComments ? "Hide Comments" : "View Comments"}
                                        </button>
                                    </div>
                                </div>

                                {feeling.showComments && (
                                    <div className="mt-6 pt-6 border-t border-neutral-100 space-y-4">
                                        <h4 className="text-[10px] font-bold uppercase tracking-widest text-neutral-400 mb-2">Echoes (Comments)</h4>
                                        {feeling.comments && feeling.comments.length > 0 ? (
                                            feeling.comments.map(comment => (
                                                <div key={comment.id} className="flex justify-between items-center bg-neutral-50/50 p-4 rounded-xl border border-neutral-100">
                                                    <div>
                                                        <p className="text-sm text-neutral-800">{comment.content}</p>
                                                        <span className="text-[9px] text-neutral-400 uppercase tracking-widest font-bold mt-1 inline-block">
                                                            {new Date(comment.created_at).toLocaleString()}
                                                        </span>
                                                    </div>
                                                    <button
                                                        onClick={() => handleDeleteComment(feeling.id, comment.id)}
                                                        className="text-[10px] font-bold text-red-400 uppercase hover:text-red-600 transition-colors"
                                                    >
                                                        Delete
                                                    </button>
                                                </div>
                                            ))
                                        ) : (
                                            <p className="text-sm text-neutral-400 italic">No echoes yet.</p>
                                        )}
                                    </div>
                                )}
                            </article>
                        ))}
                        {feelings.length === 0 && <p className="text-center text-neutral-500 py-20">No feelings found.</p>}
                    </div>
                )}
            </div>
        </main>
    );
}
