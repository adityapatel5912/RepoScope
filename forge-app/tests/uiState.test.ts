import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  WAKEUP_MAX_BUDGET_MS,
  WAKEUP_POLL_INTERVAL_MS,
  nextWakeupDelayMs,
  selectSurfaceFromModuleKey,
} from "../ui/src/surfaceRouter";

describe("surfaceRouter.ts", () => {
  it("maps Forge module keys to their target UI surfaces", () => {
    assert.equal(selectSurfaceFromModuleKey("reposcope-project-page"), "project");
    assert.equal(selectSurfaceFromModuleKey("reposcope-issue-panel"), "issue");
    assert.equal(selectSurfaceFromModuleKey("reposcope-arch-macro"), "macro");
  });

  it("handles prefixed/suffixed Forge module ARIs and falls back to 'project'", () => {
    assert.equal(selectSurfaceFromModuleKey("ari:cloud:ecosystem::extension/reposcope-issue-panel"), "issue");
    assert.equal(selectSurfaceFromModuleKey("ari:cloud:ecosystem::extension/reposcope-arch-macro"), "macro");
    assert.equal(selectSurfaceFromModuleKey("unknown-module"), "project");
    assert.equal(selectSurfaceFromModuleKey(""), "project");
  });

  it("computes 5000ms cold-start wakeup polling bounded by 60000ms total budget", () => {
    assert.equal(WAKEUP_POLL_INTERVAL_MS, 5000);
    assert.equal(WAKEUP_MAX_BUDGET_MS, 60000);

    assert.equal(nextWakeupDelayMs(0), 5000);
    assert.equal(nextWakeupDelayMs(1), 5000);
    assert.equal(nextWakeupDelayMs(11), 5000);
    assert.equal(nextWakeupDelayMs(12), 0);
    assert.equal(nextWakeupDelayMs(25), 0);

    // Also bounds by explicit elapsed time when provided
    assert.equal(nextWakeupDelayMs(0, 57000), 3000);
    assert.equal(nextWakeupDelayMs(0, 60000), 0);
  });
});
