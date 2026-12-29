import { describe, expect, it } from "vitest";
import { nextDispatchDate } from "../src/lib/dispatch";

const XMAS = [
  "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28",
  "2026-12-31", "2027-01-01", "2027-01-02",
];

describe("nextDispatchDate (Part 2)", () => {
  it("same day when approved on a weekday morning (winter, GMT)", () => {
    expect(nextDispatchDate(new Date("2027-01-11T09:00:00Z"))).toBe("2027-01-11");
  });
  it("next day when approved in the afternoon", () => {
    expect(nextDispatchDate(new Date("2027-01-11T12:30:00Z"))).toBe("2027-01-12");
  });
  it("Friday afternoon goes out on Monday", () => {
    expect(nextDispatchDate(new Date("2027-01-15T13:00:00Z"))).toBe("2027-01-18");
  });
  it("weekend approvals go out on Monday", () => {
    expect(nextDispatchDate(new Date("2027-01-16T09:00:00Z"))).toBe("2027-01-18");
  });
  it("skips closure dates", () => {
    expect(nextDispatchDate(new Date("2026-12-22T13:00:00Z"), XMAS)).toBe("2026-12-29");
  });

  it.each([
    ["11:59:59.999 GMT", "2027-01-11T11:59:59.999Z", "2027-01-11"],
    ["exactly 12:00 GMT", "2027-01-11T12:00:00Z", "2027-01-12"],
    ["11:59 BST", "2027-07-14T10:59:00Z", "2027-07-14"],
    ["exactly 12:00 BST", "2027-07-14T11:00:00Z", "2027-07-15"],
    ["00:30 BST, still the previous day in UTC", "2027-07-14T23:30:00Z", "2027-07-15"],
    ["first Monday of BST, 12:00", "2027-03-29T11:00:00Z", "2027-03-30"],
    ["first Monday back on GMT, 11:30", "2027-11-01T11:30:00Z", "2027-11-01"],
  ])("%s", (_label, approvedAt, expected) => {
    expect(nextDispatchDate(new Date(approvedAt))).toBe(expected);
  });

  it("skips a closed day even for a morning approval", () => {
    expect(nextDispatchDate(new Date("2026-12-24T09:00:00Z"), XMAS)).toBe("2026-12-29");
  });
  it("carries over the new year", () => {
    expect(nextDispatchDate(new Date("2026-12-30T13:00:00Z"), XMAS)).toBe("2027-01-04");
  });
});

describe("closure list format", () => {
  it.each(["25/12/2026", "2026-12-25 ", "2026-12-25T00:00:00.000Z"])(
    "throws on %j instead of dispatching on a closed day",
    (closure) => {
      expect(() => nextDispatchDate(new Date("2026-12-25T09:00:00Z"), [closure])).toThrow(closure);
    },
  );
});
