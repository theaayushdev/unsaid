/**
 * Content rules. Pure functions: the server enforces them, and the browser uses
 * mentionsCrisis to offer support while someone is still writing.
 *
 * People write here about death, abuse and illness. Those words must never be
 * blocked, so terms match whole words only, never parts of words.
 */

const BLOCKED_WORDS = [
  // slurs
  "nigger", "nigga", "faggot", "fag", "retard", "tranny",
  // swearing and insults
  "fuck", "fucker", "motherfucker", "fuk", "fck", "shit", "bullshit", "asshole", "ass",
  "bitch", "cunt", "dick", "dickhead", "pussy", "bastard", "wanker", "stfu",
  // explicit
  "porn", "porno", "hentai", "milf", "jizz", "cumshot", "dildo",
];

const ENDINGS = "(?:s|es|ed|er|ers|in|ing|ty|y)?";

// "fuck" also matches "fuuuck": each letter may repeat.
const WORDS = BLOCKED_WORDS.map((word) =>
  [...word].map((letter) => `${letter}+`).join(""),
).join("|");
const BLOCKED = new RegExp(`(?<![\\p{L}\\p{M}])(?:${WORDS})${ENDINGS}(?![\\p{L}\\p{M}])`, "u");
const BLOCKED_SPELLED_OUT = new RegExp(
  BLOCKED_WORDS.filter((word) => word.length > 3).join("|"),
);

const ABUSE = /\b(?:kys|(?:go|please|should|just)\s+(?:and\s+)?(?:kill|hang)\s+(?:yourself|urself)|^\s*(?:kill|hang)\s+(?:yourself|urself))\b/;

const LEET: Record<string, string> = {
  "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t",
  "!": "i", "@": "a", $: "s",
};

function normalise(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, "")
    .replace(/[\u2018\u2019]/g, "'");
}

export function containsBlockedWords(text: string): boolean {
  const plain = normalise(text);
  if (BLOCKED.test(plain) || ABUSE.test(plain)) return true;

  // "sh1t", "a$$": only inside tokens that also contain a letter.
  const unleeted = plain.replace(/\S+/g, (token) =>
    /[a-z]/.test(token) ? token.replace(/[013457!@$]/g, (c) => LEET[c]) : token,
  );
  if (BLOCKED.test(unleeted)) return true;

  // "f u c k", "f.u.c.k"
  const spelledOut = unleeted.match(/(?<![a-z])[a-z](?:[\s.*_-]+[a-z](?![a-z])){3,}/g) ?? [];
  return spelledOut.some((run) => BLOCKED_SPELLED_OUT.test(run.replace(/[^a-z]/g, "")));
}

/** Links, emails, handles and phone numbers: spam, or a way to expose someone. */
export function containsContactDetails(text: string): boolean {
  const plain = normalise(text);
  if (/https?:\/\/|\bwww\./.test(plain)) return true;
  if (/\b[a-z0-9-]+\.(?:com|net|org|io|co|ly|gg|xyz|ru)\b(?!\p{L})/u.test(plain)) return true;
  if (/[\w.+-]+@[\w-]+\.\w+/.test(plain)) return true;
  if (/(?:^|\s)@[a-z0-9_.]{3,}/.test(plain)) return true;
  return (plain.match(/\+?\p{Nd}[\p{Nd}\s().-]{7,}\p{Nd}/gu) ?? []).some(
    (run) => (run.match(/\p{Nd}/gu) ?? []).length >= 9,
  );
}

const CRISIS = new RegExp(
  [
    "suicid(?:e|al)",
    "kill(?:ing)? my ?self",
    "hang(?:ing)? my ?self",
    "(?:end|ending|take|taking) my (?:own )?life",
    "end it all",
    "(?:want|wanted|wanna|ready|going) (?:to )?die",
    "(?:wish|wished) i (?:was|were) (?:dead|never born)",
    "(?:don'?t|do not|didn'?t) (?:want to|wanna) (?:live|be alive|exist|be here|wake up)",
    "no reason to live",
    "better off without me",
    "self[ -]?harm",
    "(?:hurt|hurting|cut|cutting) my ?self",
  ].join("|"),
);

export function mentionsCrisis(text: string): boolean {
  return CRISIS.test(normalise(text));
}

/** Tidies text for storage: no control or direction-override characters. */
export function cleanText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
}

/** Returns a message for the writer, or null when the text is fine. */
export function findProblem(text: string): string | null {
  if (containsContactDetails(text)) {
    return "Please leave out links, phone numbers, emails and usernames, so everyone stays anonymous.";
  }
  if (containsBlockedWords(text)) {
    return "A word in here isn’t allowed. Your text is still here, so you can change it and try again.";
  }
  return null;
}
