import assert from "node:assert/strict";
import test from "node:test";
import { canAttemptFoodAdd, foodAddLabel } from "./foodCardAuth.js";

test("delayed session restoration keeps Add disabled until /auth/me settles", async () => {
  let settle;
  const authMe = new Promise((resolve) => { settle = resolve; });
  const state = { authReady: false, busy: false, unavailable: false };

  assert.equal(canAttemptFoodAdd(state), false);
  assert.equal(foodAddLabel(state), "Checking session…");
  settle({ role: "CUSTOMER" });
  await authMe;
  state.authReady = true;
  assert.equal(canAttemptFoodAdd(state), true);
  assert.equal(foodAddLabel(state), "Add +");
});

test("unavailable and busy food stays disabled after restoration", () => {
  assert.equal(canAttemptFoodAdd({ authReady: true, busy: true, unavailable: false }), false);
  assert.equal(canAttemptFoodAdd({ authReady: true, busy: false, unavailable: true }), false);
});
