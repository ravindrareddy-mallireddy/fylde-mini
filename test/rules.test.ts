import { beforeEach, describe, expect, it } from "vitest";
import { app, WEBHOOK_SECRET } from "../src/app";
import { db, resetDb } from "../src/db";
import { unitPriceFor } from "../src/lib/pricing";

beforeEach(() => resetDb());

const post = (path: string, body: unknown, headers: Record<string, string>) =>
  app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

const placeOrder = async (userId: string, productId = 1) => {
  const res = await post("/orders", { lines: [{ productId, quantity: 1 }] }, { "x-user-id": userId });
  return ((await res.json()) as { data: { id: number; lines: { unitPrice: string }[] } }).data;
};

const webhook = (orderId: number, status: "paid" | "failed", secret = WEBHOOK_SECRET) =>
  post("/webhooks/payment", { orderId, paymentId: `pay_${orderId}`, status }, { "x-webhook-secret": secret });

const dispatchNow = (orderId: number) => {
  const order = db.orders.find((o) => o.id === orderId)!;
  order.status = "dispatched";
  order.dispatchedAt = new Date();
};

const aliceCredit = () => db.users.find((u) => u.id === "u_alice")?.credit;

describe("webhook", () => {
  it("rejects a wrong secret and leaves the order pending", async () => {
    await placeOrder("u_bob");
    expect((await webhook(1, "paid", "wrong")).status).toBe(401);
    expect(db.orders[0]!.status).toBe("pending");
  });

  it("does nothing on a failed payment, and accepts a later success", async () => {
    await placeOrder("u_bob");
    await webhook(1, "failed");
    expect(db.orders[0]!.status).toBe("pending");
    expect(aliceCredit()).toBe("0.00");
    await webhook(1, "paid");
    expect(db.orders[0]!.status).toBe("paid");
    expect(aliceCredit()).toBe("5.00");
  });

  it("is not affected by another customer's earlier payment", async () => {
    await placeOrder("u_alice");
    await placeOrder("u_bob");
    await webhook(1, "paid");
    await webhook(2, "paid");
    expect(aliceCredit()).toBe("5.00");
  });
});

describe("price lock through the API", () => {
  it("applies to the customer whose pen was dispatched", async () => {
    dispatchNow((await placeOrder("u_alice")).id);
    expect((await placeOrder("u_alice")).lines[0]!.unitPrice).toBe("109.00");
  });

  it("does not apply to a different customer", async () => {
    dispatchNow((await placeOrder("u_alice")).id);
    expect((await placeOrder("u_bob")).lines[0]!.unitPrice).toBe("149.00");
  });

  it("is not started by dispatching something that is not a pen", async () => {
    dispatchNow((await placeOrder("u_alice", 3)).id);
    expect((await placeOrder("u_alice")).lines[0]!.unitPrice).toBe("149.00");
  });

  it("never applies to a product that is not a single pen", () => {
    const multi = { ...db.products[0]!, singlePen: false };
    expect(unitPriceFor(multi, true)).toBe("149.00");
  });
});
