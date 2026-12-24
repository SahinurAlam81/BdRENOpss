import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
const password = randomUUID(),
  port = 32000 + Math.floor(Math.random() * 10000);
const child = spawn(process.execPath, ["server.mjs"], {
  env: {
    ...process.env,
    DB: ":memory:",
    ADMIN_PASSWORD: password,
    PORT: String(port),
  },
  stdio: "inherit",
});
const cookies = {};
async function send(n, action, b = {}) {
  const r = await fetch("http://127.0.0.1:" + port + "/api", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookies[n] || "" },
    body: JSON.stringify({ action, nonce: randomUUID(), ...b }),
  });
  if (r.headers.has("set-cookie"))
    cookies[n] = r.headers.get("set-cookie").split(";")[0];
  const out = await r.json();
  if (!r.ok) throw Error(action + " " + out.error);
  return out;
}
try {
  await new Promise((ok) => setTimeout(ok, 450));
  await send(1, "login", { username: "admin", password });
  await send(1, "station", { name: "Campus", address: "Test" });
  const date = "2026-01-01",
    model = "AP";
  await send(1, "model", { model, type: "Network", brand: "Test" });
  for (const [i, role] of [
    "Network Engineer",
    "Manager",
    "GM",
    "Procurement",
    "Store Officer",
    "NMSS",
    "NMSS",
  ].entries()) {
    const id = i + 2,
      username = "user" + id;
    await send(id, "register", {
      username,
      password,
      confirm: password,
      name: username,
      email: username + "@example.org",
      phone: "01",
      designation: role,
    });
    await send(1, "user", {
      id,
      role,
      station: id === 7 ? "Campus" : "BdREN",
      status: "Active",
      date,
      start: "09:00",
      end: "17:00",
      off: "Fri Sat",
    });
    await send(id, "login", { username, password });
  }
  await send(6, "stock", {
    model,
    date,
    location: "A",
    qty: 10,
    condition: "New",
  });
  await send(2, "request", {
    station: "Campus",
    purpose: "Upgrade",
    lines: [{ model, qty: 3 }],
  });
  await assert.rejects(send(4, "review", { id: 1, decision: "Approve" }));
  for (const n of [3, 4, 5])
    await send(n, "review", { id: 1, decision: "Approve" });
  await send(6, "dispatch", { id: 1, model, qty: 3 });
  const verify = async (balance, reserved) =>
    assert.deepEqual((await send(6, "view")).stock, [
      { model, balance, reserved, available: 7, faulty: 0 },
    ]);
  await verify(10, 3);
  const receipt = { id: 1, qty: 2, serials: "A B", nonce: randomUUID() };
  await assert.rejects(send(8, "receive", receipt));
  await Promise.all([send(7, "receive", receipt), send(7, "receive", receipt)]);
  await verify(8, 1);
  await assert.rejects(send(7, "receive", { id: 1, qty: 1, serials: "A" }));
  await send(7, "receive", { id: 1, qty: 1, serials: "C" });
  await send(7, "sign", {
    id: 1,
    file: Buffer.from("%PDF-1.4 test").toString("base64"),
  });
  await verify(7, 0);
  assert.equal((await send(8, "view")).challans.length, 0);
  const task = {
    title: "Test",
    description: "Testing",
    start: date + "T09:00",
    end: date + "T10:00",
    type: "Duty Time",
    status: "Completed",
  };
  await send(7, "work", task);
  assert.match((await send(7, "work", task)).warning, /Overlapping/);
  console.log("Workflow checks passed");
} finally {
  child.kill();
}
