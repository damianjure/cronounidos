import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PracticeInvite } from "../src/components/practice/practice-invite";
import { markPracticeSeen, practiceSeen } from "../src/lib/practice-seen";

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
};

it("remembers that the practice was opened on this device", () => {
  const storage = memory();
  expect(practiceSeen(storage)).toBe(false);
  markPracticeSeen(storage);
  expect(practiceSeen(storage)).toBe(true);
});

it("stays quiet when the browser blocks storage", () => {
  const blocked = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
  };
  expect(() => markPracticeSeen(blocked)).not.toThrow();
  expect(practiceSeen(blocked)).toBe(true);
});

it("renders nothing on the server, before the device is known", () => {
  expect(renderToStaticMarkup(createElement(PracticeInvite))).toBe("");
});
