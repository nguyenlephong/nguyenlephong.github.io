import assert from "node:assert/strict";
import test from "node:test";
import { englishSlangDeck } from "../src/content/english.ts";
import { noteTopics } from "../src/content/english-notes.ts";
import {
  blankSentence,
  dayNumber,
  decodeProgress,
  EMPTY_PROGRESS,
  encodeProgress,
  gradeCard,
  isDue,
  isNearMiss,
  isSolid,
  mergeProgress,
  normalizeAnswer,
  parseProgress,
  pickDistractors,
  pickSession,
  sameAnswer,
  SESSION_SIZE
} from "../src/components/apps/english/review.ts";

const topics = [{ id: "slang", label: "Slang", entries: englishSlangDeck }, ...noteTopics];
const cards = topics.flatMap(({ entries }) => entries);

test("every card can be asked in every mode", () => {
  assert.equal(new Set(cards.map(({ id }) => id)).size, cards.length);
  for (const card of cards) {
    assert.ok(card.term && card.meaning && card.examples.length > 0, card.id);
    for (const { text, highlight } of card.examples) {
      // The blank replaces the first match, and must not leave the answer elsewhere in the sentence.
      assert.equal(text.toLowerCase().split(highlight.toLowerCase()).length, 2, `${card.id}: ${text}`);
      assert.doesNotMatch(text, /[[\]]/, card.id);
    }
  }
});

test("quiz choices never hold a second right answer", () => {
  for (const card of cards) {
    const picked = pickDistractors(card, topics);
    assert.equal(new Set([card.term, ...picked]).size, 4, card.id);
    for (const term of picked) {
      assert.ok(!card.acceptedAnswers.includes(term), `${card.id}: ${term}`);
    }
  }
});

test("answers that mean the same are accepted", () => {
  const accepts = (id, answer) => cards.find((card) => card.id === id).acceptedAnswers.includes(answer);
  assert.ok(accepts("words-rush", "hurry"));
  assert.ok(accepts("toeic-abide-by", "obey"));
  // A receipt comes after the payment, so it is not the invoice.
  assert.ok(!accepts("toeic-invoice", "receipt"));
  // "I present simple English" is not a sentence.
  assert.ok(!accepts("tenses-present-simple", "Present simple"));
  assert.ok(accepts("tenses-present-simple", "study"));
  for (const { id, acceptedAnswers } of cards) {
    assert.equal(new Set(acceptedAnswers.map((answer) => answer.toLowerCase())).size, acceptedAnswers.length, id);
  }
});

test("a synonym is never offered as a wrong choice, whichever card lists it", () => {
  const lists = (card, term) => card.acceptedAnswers.some((answer) => sameAnswer(answer, term));
  const pairs = cards.flatMap((card) => {
    const offered = new Set(Array.from({ length: 200 }, () => pickDistractors(card, topics)).flat());
    return cards.filter((other) => offered.has(other.term) && (lists(other, card.term) || lists(card, other.term))).map((other) => `${card.term}: ${other.term}`);
  });
  assert.deepEqual(pairs, []);
});

test("no word is a card in two decks", () => {
  const terms = [englishSlangDeck, ...noteTopics.map(({ entries }) => entries)].flat().map(({ term }) => normalizeAnswer(term));
  assert.deepEqual(terms.filter((term, index) => terms.indexOf(term) !== index), []);
});

test("short and long forms are the same answer", () => {
  for (const answer of ["I'm broke", "I’m broke.", "im broke", "I am broke"]) assert.ok(sameAnswer(answer, "I'm broke"), answer);
  assert.ok(sameAnswer("You cannot make me", "you can't make me"));
  assert.ok(sameAnswer("it is not a big deal", "it's not a big deal"));
  assert.ok(!sameAnswer("I was broke", "I'm broke"));
});

test("a blank shows how many words are missing", () => {
  assert.equal(blankSentence("Can you take my picture?", "take my picture"), "Can you ____ ____ ____?");
  assert.equal(blankSentence("She's a novice.", "novice"), "She's a ____.");
});

test("one wrong letter is a near miss, another word is not", () => {
  for (const typo of ["acommodation", "accomodation", "accommodatoin", "accommodations", "accommodetion"]) {
    assert.ok(isNearMiss(typo, "accommodation"), typo);
  }
  for (const [answer, target] of [["accommodation", "accommodation"], ["send", "lend"], ["housing", "accommodation"], ["", "until"]]) {
    assert.ok(!isNearMiss(answer, target), `${answer} / ${target}`);
  }
});

test("a remembered card waits longer each time, a forgotten one starts over", () => {
  let reviews = {};
  let today = 100;
  const waits = [];
  for (let round = 0; round < 7; round += 1) {
    reviews = gradeCard(reviews, "a", true, today);
    waits.push(reviews.a.due - today);
    assert.equal(isSolid(reviews.a), round >= 3);
    today = reviews.a.due;
  }
  assert.deepEqual(waits, [1, 3, 7, 14, 30, 60, 60]);
  assert.equal(gradeCard(reviews, "a", true, today - 1), reviews, "early practice keeps the schedule");
  reviews = gradeCard(reviews, "a", false, today);
  assert.ok(isDue(reviews.a, today));
  assert.equal(gradeCard(reviews, "a", true, today).a.due, today + 1);
});

test("a session takes due cards first, then unseen ones, and skips the rest", () => {
  const ids = Array.from({ length: 40 }, (_, index) => `c${index}`);
  const reviews = { c0: { box: 0, due: 9 }, c1: { box: 2, due: 10 }, c2: { box: 0, due: 11 } };
  const session = pickSession(ids, reviews, 10);
  assert.equal(session.length, SESSION_SIZE);
  assert.deepEqual(session.slice(0, 2).sort(), ["c0", "c1"]);
  assert.ok(!session.includes("c2"));
});

test("the day turns at local midnight and broken storage reads as empty", () => {
  assert.equal(dayNumber(new Date(2026, 11, 30, 0, 1)) - dayNumber(new Date(2026, 11, 29, 23, 59)), 1);
  const empty = { reviews: {}, hard: [] };
  for (const raw of [null, "null", "not json", "[]", '{"reviews":3,"hard":"x"}']) {
    assert.deepEqual(parseProgress(raw), empty);
  }
  assert.deepEqual(
    parseProgress('{"reviews":{"a":{"box":1,"due":5},"b":null,"c":{"box":99,"due":1}},"hard":["a",3]}'),
    { reviews: { a: { box: 1, due: 5 } }, hard: ["a"] }
  );
});

test("progress moves to another device and keeps the newer review of each card", async () => {
  const here = { reviews: { a: { box: 1, due: 103 }, b: { box: 0, due: 105 }, same: { box: 0, due: 101 } }, hard: ["a"] };
  // a: here on day 100, there on day 102. b: here on day 104, there on day 100. same: both on day 100.
  const there = {
    reviews: { a: { box: -1, due: 102 }, b: { box: 3, due: 114 }, c: { box: 0, due: 101 }, same: { box: -1, due: 100 } },
    hard: ["c"]
  };
  const received = await decodeProgress(` ${await encodeProgress(there)}\n`);
  assert.deepEqual(received, there);
  assert.deepEqual(mergeProgress(here, received), {
    reviews: { a: there.reviews.a, b: here.reviews.b, c: there.reviews.c, same: there.reviews.same },
    hard: ["a", "c"]
  });
  const code = await encodeProgress(there);
  for (const broken of ["", "hello", code.slice(0, -20), await encodeProgress(EMPTY_PROGRESS)]) {
    assert.equal(await decodeProgress(broken), null);
  }
});
