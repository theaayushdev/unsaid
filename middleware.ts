import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(_request: NextRequest) {
    const response = NextResponse.next();

    // Security Headers
    const headers = response.headers;

    // Prevent clickjacking
    headers.set("X-Frame-Options", "DENY");

    // Prevent MIME type sniffing
    headers.set("X-Content-Type-Options", "nosniff");

    // Enforce HTTPS
    headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");

    // Control referrer information
    headers.set("Referrer-Policy", "origin-when-cross-origin");

    // Basic Content Security Policy (Optional: Adjust based on needs)
    // checks validation scripts, images, etc.
    // headers.set("Content-Security-Policy", "default-src 'self'; img-src 'self' data: https:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline';");

    return response;
}

export const config = {
    matcher: "/:path*",
};
