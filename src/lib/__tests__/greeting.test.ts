import { expect, it } from "vitest";
import { greeting } from "../greeting";

it("greets by the hour", () => {
  expect([2, 5, 11.9, 12, 17.9, 18, 23].map(greeting)).toEqual([
    "Good evening",
    "Good morning",
    "Good morning",
    "Good afternoon",
    "Good afternoon",
    "Good evening",
    "Good evening",
  ]);
});
