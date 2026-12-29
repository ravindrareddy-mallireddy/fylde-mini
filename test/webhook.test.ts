import { beforeEach, describe, expect, it } from "vitest";
import { app, WEBHOOK_SECRET } from "../src/app";
import { db, resetDb } from "../src/db";

beforeEach(() => resetDb());

const post = (path: string, body: unknown, headers: Record<string, string>) =>
  app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

const placeOrder = (userId = "u_bob") =>
  post("/orders", { lines: [{ productId: 1, quantity: 1 }] }, { "x-user-id": userId });

const pay = (orderId: number, paymentId = `pay_${orderId}`) =>
  post("/webhooks/payment", { orderId, paymentId, status: "paid" }, { "x-webhook-secret": WEBHOOK_SECRET });

const aliceCredit = () => db.users.find((u) => u.id === "u_alice")?.credit;

describe("payment webhook: order status", () => {
  it.each(["dispatched", "cancelled"] as const)("leaves a %s order alone", async (status) => {
    await placeOrder();
    db.orders[0]!.status = status;
    const res = await pay(1);
    expect(res.status).toBe(200);
    expect(db.orders[0]!.status).toBe(status);
  });
});

describe("payment webhook: duplicate delivery", () => {
  it("pays referral credit once when the same event arrives twice", async () => {
    await placeOrder();
    await pay(1);
    await pay(1);
    expect(aliceCredit()).toBe("5.00");
  });
});

describe("payment webhook: first order only", () => {
  it("pays no referral credit for the second order", async () => {
    await placeOrder();
    await placeOrder();
    await pay(1);
    await pay(2);
    expect(aliceCredit()).toBe("5.00");
  });

  it("still pays when an earlier order was never paid for", async () => {
    await placeOrder();
    await placeOrder();
    await pay(2);
    expect(aliceCredit()).toBe("5.00");
  });
});

describe("payment webhook: payment id reuse", () => {
  it("does not let one payment pay for two orders", async () => {
    await placeOrder();
    await placeOrder();
    await pay(1, "pay_x");
    const res = await pay(2, "pay_x");
    expect(res.status).toBe(409);
    expect(db.orders[1]!.status).toBe("pending");
    expect((await pay(1, "pay_x")).status).toBe(200);
  });
});
