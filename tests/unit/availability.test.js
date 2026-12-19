import test from "node:test";
import assert from "node:assert/strict";
import { formatOpenF1YearOptionLabel, getOpenF1AvailabilityMessages } from "../../src/domain/availability.js";

test("formatOpenF1YearOptionLabel marks partial OpenF1 seasons", () => {
  assert.equal(formatOpenF1YearOptionLabel(2026), "2026 (πρώιμα / μερικά)");
  assert.equal(formatOpenF1YearOptionLabel(2025), "2025");
});

test("Partial seasons and selected sessions get notices", () => {
  const messages = getOpenF1AvailabilityMessages({ year: 2026, sessionName: "Practice 2" });

  assert.equal(messages.length, 2);
  assert.equal(messages[0].id, "year-2026");
  assert.match(messages[0].text, /2026/);
  assert.equal(messages[1].id, "session-Practice 2");
  assert.match(messages[1].text, /δοκιμαστικά σκέλη/);
});

test("Complete seasons and qualifying show no notices", () => {
  assert.deepEqual(getOpenF1AvailabilityMessages({ year: 2025, sessionName: "Qualifying" }), []);
});

test("Sprint gets a notice and Race gets none", () => {
  assert.match(getOpenF1AvailabilityMessages({ year: 2025, sessionName: "Sprint" })[0].text, /sprint σκέλη/);
  assert.deepEqual(getOpenF1AvailabilityMessages({ year: 2025, sessionName: "Race" }), []);
});
