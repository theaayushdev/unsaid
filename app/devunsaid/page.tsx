"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabaseBrowser";

type Feeling = {
    id: string;
    content: string;
    created_at: string;
    mood: string | null;
};

export default function AdminPage() {
    const [password, setPassword] = useState("");
    const [isAuthorized, setIsAuthorized] = useState(false);
    const [feelings, setFeelings] = useState<Feeling[]>([]);
    const [loading, setLoading] = useState(false);

    // Check local storage for existing session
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
            setFeelings(data);
        }
        setLoading(false);
    };

    const handleLogin = (e: React.FormEvent) => {
        e.preventDefault();
        // We don't verify the password here (client-side), 
        // but the DELETE requests will fail if it's wrong.
        localStorage.setItem("admin_pass", password);
        setIsAuthorized(true);
    };

    const handleDelete = async (id: string, content: string) => {
        if (!confirm(`Are you sure you want to delete this?\n\n"${content.substring(0, 50)}..."`)) return;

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
                    <div className="space-y-4">
                        {feelings.map((feeling) => (
                            <article
                                key={feeling.id}
                                className="bg-white border border-neutral-200 rounded-xl p-6 flex justify-between items-start gap-4"
                            >
                                <div className="flex-1">
                                    <div className="flex items-center gap-3 mb-2 text-xs text-neutral-500 uppercase tracking-wider">
                                        <span>{new Date(feeling.created_at).toLocaleString()}</span>
                                        {feeling.mood && (
                                            <span className="bg-neutral-100 px-2 py-0.5 rounded text-neutral-700">{feeling.mood}</span>
                                        )}
                                    </div>
                                    <p className="text-neutral-800 whitespace-pre-wrap">{feeling.content}</p>
                                </div>
                                <button
                                    onClick={() => handleDelete(feeling.id, feeling.content)}
                                    className="px-4 py-2 rounded-lg border border-red-200 text-red-600 text-sm hover:bg-red-50 transition-colors"
                                >
                                    Delete
                                </button>
                            </article>
                        ))}
                        {feelings.length === 0 && <p className="text-center text-neutral-500 py-20">No feelings found.</p>}
                    </div>
                )}
            </div>
        </main>
    );
}
