import test from "node:test";
import assert from "node:assert/strict";
import { schema, validate } from "../kit/contracts.js";
import example from "../kit/fixtures.json" with { type: "json" };
for (const type of schema.properties.type.enum)
  test(type + " contract", () => {
    const now = Date.parse(example.valid.issued);
    assert.ok(
      validate(JSON.parse(JSON.stringify({ ...example.valid, type })), now),
    );
    for (const patch of example.invalid)
      assert.ok(!validate({ ...example.valid, type, ...patch }, now));
    assert.ok(!validate(example.valid, Date.parse(example.valid.expires)));
  });
