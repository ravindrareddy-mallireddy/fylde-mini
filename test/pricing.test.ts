import { describe, expect, it } from "vitest";
import { db, resetDb } from "../src/db";
import { computeTotals, isPriceLockActive, lastSinglePenDispatch } from "../src/lib/pricing";
import type { Order } from "../src/types";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date("2027-01-20T10:00:00Z");

describe("isPriceLockActive", () => {
  it("is off when there was no previous single pen", () => {
    expect(isPriceLockActive(null, now)).toBe(false);
  });
  it("is on 24 days after dispatch", () => {
    expect(isPriceLockActive(new Date(now.getTime() - 24 * DAY), now)).toBe(true);
  });
  it("is off 25 days and 1 hour after dispatch", () => {
    const dispatched = new Date(now.getTime() - 25 * DAY - 60 * 60 * 1000);
    expect(isPriceLockActive(dispatched, now)).toBe(false);
  });
});

describe("computeTotals", () => {
  resetDb();

  it("adds delivery to a zero-VAT order", () => {
    const t = computeTotals(
      [{ productId: 1, quantity: 1, unitPrice: "109.00" }],
      db.products,
      "4.99",
    );
    expect(t).toEqual({
      subtotal: "109.00",
      vat: "0.00",
      delivery: "4.99",
      total: "113.99",
    });
  });

  it("works out the VAT included in a 20% item", () => {
    const t = computeTotals(
      [{ productId: 3, quantity: 1, unitPrice: "12.00" }],
      db.products,
      "4.99",
    );
    expect(t.vat).toBe("2.00");
    expect(t.total).toBe("16.99");
  });
});

describe("delivery fee", () => {
  it("is added as money, not joined on as text", () => {
    resetDb();
    const t = computeTotals(
      [{ productId: 4, quantity: 1, unitPrice: "3.50" }],
      db.products,
      "4.99",
    );
    expect(t.total).toBe("8.49");
  });
});

describe("lastSinglePenDispatch", () => {
  it("returns the latest dispatch, whatever order the rows are in", () => {
    resetDb();
    const pen = (dispatchedAt: Date) =>
      ({ dispatchedAt, lines: [{ productId: 1, quantity: 1, unitPrice: "149.00" }] }) as Order;
    const older = new Date(now.getTime() - 60 * DAY);
    const newer = new Date(now.getTime() - 2 * DAY);
    expect(lastSinglePenDispatch([pen(older), pen(newer)], db.products)).toEqual(newer);
    expect(lastSinglePenDispatch([pen(newer), pen(older)], db.products)).toEqual(newer);
  });
});

describe("VAT on a mixed basket", () => {
  it("counts only the VAT inside the 20% lines", () => {
    resetDb();
    const t = computeTotals(
      [
        { productId: 1, quantity: 1, unitPrice: "149.00" },
        { productId: 3, quantity: 1, unitPrice: "12.00" },
        { productId: 4, quantity: 1, unitPrice: "3.50" },
      ],
      db.products,
      "4.99",
    );
    expect(t.vat).toBe("2.58");
    expect(t.total).toBe("169.49");
  });
});

describe("price lock boundary", () => {
  it("ends at exactly 25 x 24 hours", () => {
    const ago = (ms: number) => new Date(now.getTime() - ms);
    expect(isPriceLockActive(ago(25 * DAY - 1), now)).toBe(true);
    expect(isPriceLockActive(ago(25 * DAY), now)).toBe(false);
  });
});
