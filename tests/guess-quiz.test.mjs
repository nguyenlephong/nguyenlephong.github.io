import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { calibrate, heightOf, packGuesses, unpackGuesses, missOf, parseGuesses, sideOf, withGuess } from "../src/components/play/guesses.ts";

const quiz = JSON.parse(readFileSync("src/content/guess-quiz.json", "utf8"));
const words = JSON.parse(readFileSync("src/components/play/play-text.json", "utf8"));

test("the quiz asks every figure in the articles once, in both languages", () => {
  const listed = quiz.questions.map(({ id, slug }) => `${id} ${slug}`).sort();
  for (const sub of ["", "vi/"]) {
    const placed = ["blog", "notes"].flatMap((kind) => {
      const dir = `content/${kind}-data/${sub}posts`;
      return readdirSync(dir)
        .filter((file) => file.endsWith(".json"))
        .flatMap((file) =>
          [...readFileSync(`${dir}/${file}`, "utf8").matchAll(/<div data-play=\\"([\w-]+)\\">/g)].map(
            ([, id]) => `${id} ${file.replace(".json", "")}`
          )
        );
    });
    assert.deepEqual(placed.sort(), listed);
  }
  for (const locale of ["en", "vi"]) {
    for (const { id } of quiz.questions) assert.ok(words[locale][id].question);
  }
  assert.deepEqual(Object.keys(quiz.copy.en), Object.keys(quiz.copy.vi));
});

test("a guess is placed by how much of the slider it missed", () => {
  const scale = { min: 0, max: 200 };
  assert.equal(missOf(50, 100, scale), -0.25);
  assert.deepEqual(
    [80, 79, 121, 100].map((guess) => sideOf(missOf(guess, 100, scale))),
    ["near", "low", "high", "near"]
  );
});

test("the dots keep the order of the misses and stay on the board", () => {
  assert.deepEqual([-1, -0.25, 0, 0.5, 1].map(heightOf), [-1, -0.375, 0, 0.75, 1]);
});

test("the intro counts the questions of each topic right", () => {
  const count = (name) => quiz.questions.filter(({ topic }) => topic === name).length;
  assert.deepEqual([count("money"), count("work")], [7, 5]);
  assert.match(quiz.copy.en.intro, /seven about money, five about software/);
  assert.match(quiz.copy.vi.intro, /bảy câu chuyện tiền, năm câu chuyện làm phần mềm/);
});

test("the first guess counts, and broken storage starts empty", () => {
  assert.deepEqual(withGuess({ a: 1 }, "a", 2), { a: 1 });
  assert.deepEqual(withGuess({ a: 1 }, "b", 2), { a: 1, b: 2 });
  assert.deepEqual(parseGuesses('{"a":1,"b":"x"}'), { a: 1 });
  for (const raw of [null, "nope", "null", "3"]) assert.deepEqual(parseGuesses(raw), {});
});

test("sureness is scored per level, and one question is no verdict", () => {
  const bet = (sure, near) => ({ sure, near });
  assert.deepEqual(calibrate([bet(2, true), bet(undefined, true)]), { rows: [{ sure: 2, total: 1, near: 1 }], verdict: undefined });
  assert.equal(calibrate([bet(2, false)]).verdict, undefined);
  assert.equal(calibrate([bet(2, false), bet(2, false), bet(2, true), bet(0, true), bet(0, true)]).verdict, "sureOver");
  assert.equal(calibrate([bet(2, true), bet(2, true), bet(0, true), bet(0, false)]).verdict, "sureUnder");
});

test("guesses survive the trip through a link, and a broken link is no rival", () => {
  const countOf = (topic) => (topic ? 2 : 4);
  for (const challenge of [{ topic: undefined, shares: [0, 0.5, 1, 0.123] }, { topic: "money", shares: [0.2, 0.9] }]) {
    const back = unpackGuesses(packGuesses(challenge), countOf);
    assert.equal(back.topic, challenge.topic);
    back.shares.forEach((share, index) => assert.ok(Math.abs(share - challenge.shares[index]) < 0.001));
  }
  for (const hash of ["", "#vs=", "#vs=00", "#vs-money=00000000", "#vs-cars=0000", "#vs=00zz00zz00", "#vs=<b>00000", "#guess"]) {
    assert.equal(unpackGuesses(hash, countOf), undefined);
  }
});
