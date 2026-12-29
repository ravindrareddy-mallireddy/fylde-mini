import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app";
import { resetDb } from "../src/db";

beforeEach(() => resetDb());

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

describe("API", () => {
  it("lists products", async () => {
    const res = await app.request("/products");
    expect(res.status).toBe(200);
    const json = (await res.json()) as { data: unknown[] };
    expect(json.data.length).toBe(4);
  });

  it("refuses to place an order without a user", async () => {
    const res = await post("/orders", { lines: [{ productId: 1, quantity: 1 }] });
    expect(res.status).toBe(401);
  });

  it("places an order at the standard price for a first-time customer", async () => {
    const res = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );
    expect(res.status).toBe(201);
    const json = (await res.json()) as { data: { total: string; status: string } };
    expect(json.data.status).toBe("pending");
    expect(json.data.total).toBe("153.99");
  });

  it("rejects an unknown product", async () => {
    const res = await post(
      "/orders",
      { lines: [{ productId: 999, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );
    expect(res.status).toBe(400);
  });

  it("does not let one customer view another customer's order", async () => {
    const created = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );
    const { data } = (await created.json()) as { data: { id: number } };

    const asBob = await app.request(`/orders/${data.id}`, { headers: { "x-user-id": "u_bob" } });
    const missing = await app.request("/orders/999", { headers: { "x-user-id": "u_bob" } });
    expect(asBob.status).toBe(404);
    expect(await asBob.json()).toEqual(await missing.json());

    const asAlice = await app.request(`/orders/${data.id}`, { headers: { "x-user-id": "u_alice" } });
    expect(asAlice.status).toBe(200);
  });
});

describe("order quantities", () => {
  it.each([0, -1, 1.5, 101, 1e9])("rejects a quantity of %s", async (quantity) => {
    const res = await post(
      "/orders",
      { lines: [{ productId: 1, quantity }] },
      { "x-user-id": "u_alice" },
    );
    expect(res.status).toBe(400);
  });
});

describe("repeated product lines", () => {
  it("rejects the same product twice, so the quantity limit cannot be bypassed", async () => {
    const res = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 100 }, { productId: 1, quantity: 100 }] },
      { "x-user-id": "u_alice" },
    );
    expect(res.status).toBe(400);
  });
});

describe("patient data caching", () => {
  it("tells clients not to store order responses", async () => {
    const headers = { "x-user-id": "u_alice" };
    const created = await post("/orders", { lines: [{ productId: 1, quantity: 1 }] }, headers);
    const viewed = await app.request("/orders/1", { headers });
    expect(created.headers.get("cache-control")).toBe("no-store");
    expect(viewed.headers.get("cache-control")).toBe("no-store");
  });
});
