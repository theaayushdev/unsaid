/**
 * content safety utilities for 'unsaid'
 * contains basic profanity lists and rate limiting
 */

const BANNED_WORDS = [
    // core profanity
    "fuck", "fucking", "fucker", "fuk", "fux", "fck",
    "shit", "shitting", "shitter", "shyt", "sh1t",
    "asshole", "ass", "arse", "a$$", "ahole",
    "bitch", "bitches", "bitched", "b!tch",
    "cunt", "cnut", "c*nt",
    "dick", "dildo", "dyke", "d1ck",
    "pussy", "pussies", "p*ssy",
    "bastard", "bollocks", "wanker",
    "faggot", "fag", "nigger", "nigga", "retard", // hate speech (always blocked)

    // sexual/explicit
    "porn", "porno", "sex", "sexy", "naked", "nude", "horny",
    "cum", "jizz", "orgasm", "clit", "vagina", "penis",
    "masturbate", "rape", "hentai", "milf",

    // aggression/spam
    "kill yourself", "kys", "suicide", "die", "dead",
    "stfu", "dumb", "stupid", "idiot", "loser",
    "spam", "scam", "hack", "buy", "crypto", "free money",

    // Add more as needed
];

/**
 * uses a combination of word list and common character substitutions
 */
export function containsProfanity(text: string): boolean {
    const cleanText = text
        .toLowerCase()
        .replace(/[0134578!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/g, (char) => {
            const map: { [key: string]: string } = {
                '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b',
                '!': 'i', '@': 'a', '$': 's', '*': 'u', '#': 'h', '+': 't'
            };
            return map[char] || char;
        })
        .replace(/\s+/g, ''); // check without spaces to catch "f u c k"

    // check for exact matches and substring matches
    return BANNED_WORDS.some(word => {
        const lowerText = text.toLowerCase();
        // check normal text
        if (lowerText.includes(word)) return true;
        // check cleaned "leetspeak" text
        if (cleanText.includes(word)) return true;
        return false;
    });
}

export function filterProfanity(text: string): string {
    let filtered = text;
    BANNED_WORDS.forEach(word => {
        const regex = new RegExp(`\\b${word}\\b`, "gi");
        filtered = filtered.replace(regex, "****");
    });
    return filtered;
}

export const MAX_CONFESSIONS = 5;

export function canPost(type: "confession" | "comment"): { allowed: boolean; remainingSeconds: number; countReached?: boolean } {
    if (typeof window === 'undefined') return { allowed: true, remainingSeconds: 0 };

    // Check lifetime limit for confessions
    if (type === "confession") {
        const countKey = 'unsaid_confession_count';
        const count = parseInt(localStorage.getItem(countKey) || "0");
        if (count >= 5) {
            return { allowed: false, remainingSeconds: 0, countReached: true };
        }
    }

    const key = `unsaid_last_${type}`;
    const lastPost = localStorage.getItem(key);
    const now = Date.now();
    const cooldown = type === "confession" ? 60000 : 10000; // 1 min for confessions, 10s for comments

    if (lastPost) {
        const elapsed = now - parseInt(lastPost);
        if (elapsed < cooldown) {
            return {
                allowed: false,
                remainingSeconds: Math.ceil((cooldown - elapsed) / 1000)
            };
        }
    }
    return { allowed: true, remainingSeconds: 0 };
}

export function recordPost(type: "confession" | "comment") {
    if (typeof window !== 'undefined') {
        const now = Date.now().toString();
        localStorage.setItem(`unsaid_last_${type}`, now);

        if (type === "confession") {
            const countKey = 'unsaid_confession_count';
            const currentCount = parseInt(localStorage.getItem(countKey) || "0");
            localStorage.setItem(countKey, (currentCount + 1).toString());
        }
    }
}
