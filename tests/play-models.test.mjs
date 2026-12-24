import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { cardDebt, carMonth, chainDowntime, failureBound, feeDrag, idleMoney, lambdaPerMillion, quarterLeft, rateReset, retryLoad, safetyFund, SERVER_MONTH } from "../src/components/play/models.ts";

// Every figure below is printed in the article that holds the figure.
const near = (actual, expected, step) => assert.ok(Math.abs(actual - expected) <= step / 2 + 1e-9, `${actual} is not ${expected}`);

test("a card paid at the minimum matches the debt note, in both languages", () => {
  const en = cardDebt(3000, 0.24, 0.03, 25);
  near(en.firstPayment, 92, 1);
  near(en.minimum.months / 12, 15, 1);
  near(en.minimum.interest, 4640, 10);
  assert.equal(en.fixed.months, 54);
  near(en.fixed.interest, 1900, 100);

  const vi = cardDebt(30_000_000, 0.3, 0.05, 50_000);
  near(vi.firstPayment, 1_540_000, 10_000);
  near(vi.minimum.months / 12, 13, 1);
  near(vi.minimum.interest, 28_000_000, 1_000_000);
  assert.equal(vi.fixed.months, 28);
  near(vi.fixed.interest, 11_600_000, 100_000);
});

test("a payment below the interest never clears the debt", () => {
  assert.equal(cardDebt(3000, 0.36, 0.02, 25).minimum.months, null);
});

test("retries multiply per layer unless a budget caps them", () => {
  assert.equal(retryLoad(3, 3, false), 27);
  assert.equal(retryLoad(5, 3, false), 243);
  assert.equal(retryLoad(3, 1, true), 1);
  near(100 * retryLoad(3, 3, true), 133, 1);
});

test("fund fees match the investing note", () => {
  for (const [fee, balance, lost, share] of [[0, 2267, 0, 0], [0.0025, 2205, 62, 5.8], [0.01, 2029, 238, 22.3], [0.02, 1819, 448, 42]]) {
    const run = feeDrag(5, 0.06, fee, 20);
    near(run.withFee[20], balance, 1);
    near(run.lost, lost, 1);
    near(run.share * 100, share, 0.1);
  }
});

test("the failure bound matches the agent post", () => {
  for (const [graded, wrong, bound] of [[20, 0, 13.9], [200, 1, 2.35], [400, 1, 1.18], [350, 0, 0.85], [900, 0, 0.33]]) {
    near(failureBound(graded, wrong) * 100, bound, bound > 10 ? 0.1 : 0.01);
  }
  assert.ok(failureBound(2995, 0) <= 0.001);
});

test("the loan reset matches the mortgage note", () => {
  const run = rateReset(2000, 0.065, 0.125, 24, 240);
  near(run.before, 14.91, 0.01);
  near(run.after, 22.1, 0.01);
  near(rateReset(2000, 0.065, 0.145, 24, 240).after, 24.76, 0.01);
  const paid = run.before * 24 + run.after * 216 - run.interest.reduce((sum, charge) => sum + charge, 0);
  near(paid, 2000, 0.01);
});

test("idle money matches the inflation note", () => {
  for (const [rate, buys, bowls] of [[0.001, 86.1, 1722], [0.048, 108.3, 2166], [0.07, 120.2, 2403]]) {
    const run = idleMoney(100, rate, 0.0314, 5);
    near(run.buys[5], buys, 0.1);
    near(run.buys[5] * 20, bowls, 1);
  }
});

test("the emergency fund matches the three people in the note", () => {
  const a = safetyFund(30, 4, 20, 6, 26.55);
  assert.deepEqual([a.benefit, a.paidMonths, a.fund], [18, 4, 48]);
  const b = safetyFund(60, 2, 35, 6, 26.55);
  assert.deepEqual([b.benefit, b.paidMonths], [26.55, 3]);
  near(b.fund, 130.35, 0.01);
  assert.equal(safetyFund(30, 0, 20, 6, 26.55).fund, 120);
  // A benefit larger than the bills still leaves the first month to pay.
  assert.equal(safetyFund(40, 3, 10, 3, 26.55).fund, 10);
});

test("the car costs what the note says", () => {
  const { parts, total } = carMonth(600, 3.5, 800, 0.55);
  near(parts.drop, 6, 0.1);
  near(parts.fuel, 1.01, 0.01);
  near(parts.insurance, 0.79, 0.01);
  near(total, 12.2, 0.1);
});

test("downtime, break-even and quarter figures match the engineering posts", () => {
  for (const [services, minutes] of [[1, 43], [2, 86], [5, 216], [10, 430]]) near(chainDowntime(services, 0.999), minutes, 1);
  near(SERVER_MONTH, 21.05, 0.01);
  near(SERVER_MONTH / lambdaPerMillion(512, 200, false), 13.7, 0.1);
  near(SERVER_MONTH / lambdaPerMillion(128, 50, false), 74, 1);
  near(SERVER_MONTH / lambdaPerMillion(1024, 1000, false), 1.6, 0.1);
  near(SERVER_MONTH / lambdaPerMillion(512, 200, true), 7.6, 0.1);
  assert.deepEqual([[1, 30], [1.5, 30], [1, 45], [1.5, 45]].map(([hours, bugs]) => quarterLeft(hours, 1, bugs).left), [151, 130, 136, 115]);
  assert.equal(quarterLeft(0.5, 0.5, 30).left, 191);
  near(1.01 ** 365, 37.8, 0.1);
});
