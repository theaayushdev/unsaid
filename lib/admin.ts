"use client";

// Simple secret key for admin features
// In a real app, this would be an environment variable or actual Auth
const ADMIN_SECRET = undefined; // retired

export function isAdmin(): boolean {
    if (typeof window === "undefined") return false;

    // Check URL first
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("admin") === ADMIN_SECRET) {
        localStorage.setItem("unsaid_admin_mode", "true");
        return true;
    }

    // Check localStorage
    return localStorage.getItem("unsaid_admin_mode") === "true";
}

export function logoutAdmin() {
    localStorage.removeItem("unsaid_admin_mode");
}
