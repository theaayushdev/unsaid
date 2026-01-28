import Link from "next/link";

export default function NotFound() {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-neutral-50 px-4 text-center">
            <h2 className="mb-2 text-xl font-light text-neutral-900">
                Page not found
            </h2>
            <p className="mb-6 text-sm text-neutral-500">
                The page you are looking for does not exist.
            </p>
            <Link
                href="/"
                className="rounded-full border border-neutral-300 bg-white px-4 py-2 text-sm text-neutral-700 transition-colors hover:border-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-500 focus:ring-offset-2"
            >
                Return home
            </Link>
        </div>
    );
}
