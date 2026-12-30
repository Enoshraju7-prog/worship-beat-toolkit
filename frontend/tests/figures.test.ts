// The pictures made of a net of dots: all lie on the same net, and none of them is empty or cut off.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ACROSS, DOWN, NAMES, figure } from "../lib/figures.ts";

test("every picture lies on the same net and fits into its field", () => {
  for (const name of NAMES) {
    const net = figure(name), on = net.filter((n) => n.on);
    assert.equal(net.length, ACROSS * DOWN, name);
    assert.ok(on.length > 50, `${name} has only ${on.length} dots`);
    for (const { x, y } of on) assert.ok(x > -8 && x < 108 && y > -6 && y < 136, `${name}: ${x}, ${y}`);
  }
});
