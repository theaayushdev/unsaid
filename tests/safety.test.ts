import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cleanText,
  containsBlockedWords,
  containsContactDetails,
  findProblem,
  mentionsCrisis,
} from "../lib/safety.ts";

test("ordinary feelings are never blocked", () => {
  for (const text of [
    "My dad died last year and I miss him",
    "I passed my class without you",
    "I was always your soldier",
    "I studied so hard for you",
    "I feel so stupid for loving you",
    "I think about suicide sometimes",
    "I want to kill myself",
    "I was raped and never told anyone",
    "I miss your embarrassing jokes",
    "She was diagnosed with cancer in 2019",
    "I graduated cum laude and you never called",
    "We met on 12.03.2019 and it ended 2021-05-06",
    "From 2019 - 2023 you were my everything",
    "I said a b c d to her",
    "Goodbye.Love you.Me",
    "म तिमीलाई सम्झिरहेको छु",
    "I waited 100 days, 5 hours!",
  ]) {
    assert.equal(findProblem(text), null, text);
  }
});

test("blocked words are caught, including disguised ones", () => {
  for (const text of [
    "fuck you", "FUCKING liar", "fuuuuck", "you sh1t", "a$$", "f u c k you",
    "f.u.c.k", "f\u200buck", "ｆｕｃｋ", "bitches", "kys", "go kill yourself",
    "Kill yourself",
  ]) {
    assert.equal(containsBlockedWords(text), true, text);
  }
});

test("contact details are caught", () => {
  for (const text of [
    "see https://spam.example", "visit cheap-stuff.com now", "me@mail.com",
    "call 9841 234 567", "+977-9841234567", "९८४१२३४५६७", "follow @someone_real",
  ]) {
    assert.equal(containsContactDetails(text), true, text);
  }
});

test("crisis language offers support", () => {
  for (const text of ["I want to die", "I don’t want to be here", "thinking of killing myself"]) {
    assert.equal(mentionsCrisis(text), true, text);
  }
  assert.equal(mentionsCrisis("My dog died and I miss him"), false);
});

test("text is tidied without harming other scripts", () => {
  assert.equal(cleanText("  a\r\nb\u202e\n\n\n\n\nc "), "a\nb \n\n\nc");
  assert.equal(cleanText("क्\u200dष 👩‍👧"), "क्\u200dष 👩‍👧");
});
