import { expect, test } from "vitest";
import { safeNext } from "@/lib/safe-next";

test.each([
  ["/party/abc", "/party/abc"],
  ["//evil.test", "/"],
  ["/\\evil.test", "/"],
  ["https://evil.test", "/"],
  [null, "/"],
])("safeNext(%s)", (input, expected) => expect(safeNext(input)).toBe(expected));
