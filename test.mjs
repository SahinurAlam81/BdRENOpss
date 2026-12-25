import { directory } from "./team.mjs";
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

  const fixture =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=";
  await send(1, "profile", { phone: "0100", signature: fixture });
  const date = "2026-01-01",
    model = "AP";

  for (const [i, role] of [
    "Network Engineer",
    "Manager",
    "GM",
    "Procurement",
    "Store Officer",
    "NMSS",
    "NMSS",
    "Manager",
    "GM",
    "Procurement",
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
      requestedStation: "Campus",
    });
    const pending = (await send(1, "view")).users.find((x) => x.id === id);
    assert.equal(pending.requestedStation, "Campus");
    assert.equal(pending.station, undefined);
    await send(1, "user", {
      address: "Test",
      id,
      role,
      canRequest: id === 2,
      canStock: id === 6,
      station: [7, 8].includes(id) ? "Campus" : "BdREN",
      status: "Active",
      date,
      start: "09:00",
      end: "17:00",
      off: "Fri Sat",
    });
    if (role === "Manager")
      assert.ok((await send(2, "view")).approvers.some((x) => x.id === id));
    await send(id, "login", { username, password });
    if (id >= 9) await send(id, "profile", { phone: "01", signature: fixture });
  }
  await assert.rejects(
    send(2, "stock", {
      model,
      type: "Network",
      brand: "Test",
      qty: 1,
      condition: "New",
      date,
      location: "A",
    }),
  );
  await send(6, "stock", {
    type: "Network",
    brand: "Test",
    model,
    date,
    location: "A",
    qty: 10,
    condition: "New",
  });
  await send(1, "stock", {
    model: " ap ",
    type: "Network",
    brand: "Test",
    date,
    qty: 1,
    location: "A",
    condition: "Faulty",
  });
  assert.equal((await send(6, "view")).models.length, 1);
  await assert.rejects(
    send(1, "adjust", {
      model,
      qty: 1,
      condition: "New",
      location: "A",
      date,
      note: "Removed action",
    }),
  );
  const edit = {
    id: 1,
    model,
    version: 0,
    qty: 10,
    serials: "A B C",
    note: "Add missing serials",
  };
  await assert.rejects(send(6, "correct", edit));
  await send(1, "correct", edit);
  assert.equal(
    (await send(1, "view")).entries[0].history[0].before.serials.length,
    0,
  );
  await assert.rejects(
    send(2, "request", {
      from: "A",
      station: "Campus",
      receiverId: 7,
      purpose: "Test",
      approver: 3,
      lines: [{ model, qty: 1, serials: "A" }],
    }),
    /signature/,
  );
  await send(2, "request", {
    signature: fixture,
    from: "A",
    approver: 3,
    station: "Campus",
    receiverId: 7,
    purpose: "Upgrade",
    lines: [{ model, qty: 3, serials: "A B C" }],
  });
  for (const id of [4, 5, 6, 7, 8, 9, 10, 11])
    assert.deepEqual((await send(id, "view")).requests, []);
  for (const receiverId of [undefined, 3, 7])
    await assert.rejects(
      send(2, "request", {
        station: receiverId === 7 ? "BdREN" : "Campus",
        from: "A",
        purpose: "Validation",
        lines: [{ model, qty: 1, serials: "A" }],
        receiverId,
        approver: 3,
      }),
      /NMSS/,
    );
  await assert.rejects(send(4, "review", { id: 1, decision: "Approve" }));
  await assert.rejects(
    send(3, "review", { id: 1, decision: "Approve", approver: 5 }),
  );
  await assert.rejects(send(3, "review", { id: 1, decision: "Approve" }));
  for (const n of [3, 4, 5]) {
    const pending = (await send(n, "view")).requests[0];
    assert.equal(pending.approver, n);
    await assert.rejects(
      send(n + 6, "review", { id: 1, decision: "Approve", approver: n + 1 }),
    );
    await assert.rejects(
      send(n, "review", { id: 1, decision: "Approve", approver: n + 1 }),
      /signature/,
    );
    await send(n, "review", {
      signature: fixture,
      id: 1,
      decision: "Approve",
      approver: n + 1,
    });
  }
  assert.equal((await send(6, "view")).stock[0].available, 7);
  await assert.rejects(
    send(1, "correct", { ...edit, version: 1, serials: "X B C" }),
  );
  await assert.rejects(
    send(1, "correct", { ...edit, version: 1, location: "New store" }),
    /reserved or received/,
  );
  await assert.rejects(send(6, "dispatch", { id: 1, model, qty: 3 }));
  const gate = (await send(5, "view")).deliveries[0];
  for (const id of [6, 8, 9, 10, 11]) {
    const other = await send(id, "view");
    assert.deepEqual(other.requests, []);
    assert.deepEqual(other.deliveries, []);
    await assert.rejects(
      send(id, "file", { id: gate.signature }),
      /Access denied/,
    );
  }
  for (const id of [2, 3, 4, 5])
    assert.equal((await send(id, "view")).requests[0].receiverName, "user7");
  await assert.rejects(send(8, "issue", { id: 1, note: "Other NMSS" }));
  await assert.rejects(send(1, "assignReceiver", { id: 1, receiverId: 8 }));
  assert.equal(gate.role, "Procurement");
  assert.deepEqual(gate.serials, ["A", "B", "C"]);
  assert.equal((await send(1, "view")).requests[0].lines[0].sent, 0);
  assert.ok(gate.signature);
  const nmss = await send(7, "view");
  assert.equal(nmss.requests.length, 0);
  assert.equal(nmss.deliveries[0].serials, undefined);
  assert.equal(nmss.deliveries[0].signature, undefined);
  await assert.rejects(
    send(7, "receive", {
      deviceType: "Network",
      deviceModel: model,
      id: 1,
      qty: 1,
      serials: "A",
    }),
    /picture/,
  );
  const device = { file: fixture, deviceType: "Network", deviceModel: model };
  await assert.rejects(
    send(7, "receive", {
      ...device,
      deviceType: "Wrong",
      id: 1,
      qty: 1,
      serials: "A",
    }),
  );
  const verify = async (balance, reserved) =>
    assert.deepEqual((await send(6, "view")).stock, [
      { model, balance, reserved, available: 7, faulty: 1 },
    ]);
  await verify(10, 3);
  await assert.rejects(
    send(7, "receive", { ...device, id: 1, qty: 1, serials: "D" }),
  );
  const receipt = {
    ...device,
    id: 1,
    qty: 2,
    serials: "A B",
    nonce: randomUUID(),
  };
  await assert.rejects(send(8, "receive", receipt));
  await Promise.all([send(7, "receive", receipt), send(7, "receive", receipt)]);
  await verify(8, 1);
  const challan = (await send(7, "view")).challans[0];
  await assert.rejects(send(8, "sign", { id: 1, file: fixture }));
  await assert.rejects(
    send(8, "file", { id: challan.devicePicture }),
    /Access denied/,
  );
  assert.ok(challan.devicePicture && challan.signature);
  assert.equal(challan.actor, "user7");
  await assert.rejects(
    send(7, "receive", { ...device, id: 1, qty: 1, serials: "A" }),
  );
  await send(7, "receive", { ...device, id: 1, qty: 1, serials: "C" });
  await send(7, "sign", {
    id: 1,
    file: Buffer.from("%PDF-1.4 test").toString("base64"),
  });
  assert.equal(
    (await send(1, "view")).requests[0].status,
    "Signed challan pending",
  );
  await send(7, "sign", {
    id: 2,
    file: Buffer.from("%PDF-1.4 test").toString("base64"),
  });
  assert.equal((await send(1, "view")).requests[0].status, "Completed");
  await verify(7, 0);
  assert.deepEqual((await send(1, "view")).locationStock, [
    { location: "A", model, balance: 7, available: 7, faulty: 1 },
  ]);
  assert.deepEqual((await send(7, "view")).locationStock, []);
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
  await assert.rejects(send(7, "work", { ...task, accept: true }), /overlaps/);
  await assert.rejects(
    send(7, "work", { ...task, start: date + "T08:30", end: date + "T09:01" }),
    /overlaps/,
  );
  await assert.rejects(
    send(7, "work", { ...task, end: task.start }),
    /after start/,
  );
  await assert.rejects(send(7, "work", { ...task, end: "" }), /end/);
  await assert.rejects(
    send(7, "work", { ...task, end: "2026-02-30T10:00" }),
    /valid Dhaka/,
  );
  await send(8, "work", task);
  const ongoing = { ...task, status: "Ongoing", start: task.end };
  delete ongoing.end;
  await send(7, "work", ongoing);
  const current = (await send(7, "view")).work.at(-1);
  assert.equal(current.end, "");
  await assert.rejects(
    send(7, "work", { ...ongoing, start: date + "T11:00" }),
    /overlaps/,
  );
  await assert.rejects(
    send(7, "work", {
      ...task,
      start: date + "T11:00",
      end: date + "T12:00",
      accept: true,
    }),
    /overlaps/,
  );
  await assert.rejects(
    send(7, "work", { ...ongoing, id: current.id, start: date + "T09:59" }),
    /overlaps/,
  );
  await send(7, "work", {
    ...ongoing,
    id: current.id,
    status: "Completed",
    end: date + "T11:35",
  });
  await send(7, "work", { ...ongoing, start: date + "T11:35" });
  assert.equal((await send(7, "view")).work.length, 3);
  const activeTask = (await send(7, "view")).work.at(-1);
  await assert.rejects(send(8, "finishWork", { id: activeTask.id }));
  await send(7, "finishWork", { id: activeTask.id, end: "2000-01-01T00:00" });
  const finished = (await send(7, "view")).work.at(-1);
  assert.equal(finished.status, "Completed");
  assert.equal(finished.finishedAt, finished.at);
  assert.equal(finished.history.at(-1).status, "Ongoing");
  assert.equal(
    finished.end,
    new Date(Date.parse(finished.at) + 6 * 3600000).toISOString().slice(0, 16),
  );
  await assert.rejects(send(7, "finishWork", { id: activeTask.id }));
  const team = (await send(7, "view")).team;
  assert.equal(team.flatMap((g) => g.members).length, 11);
  assert.equal(team[0].title, "General Manager (GM)");
  assert.equal(team[1].title, "Manager");
  const managers = (await send(2, "view")).approvers.filter(
    (x) => x.role === "Manager",
  );
  assert.deepEqual(
    managers.map((x) => x.id),
    [3, 9],
  );
  assert.deepEqual(
    managers.map((x) => x.name),
    team[1].members.map((x) => x.name),
  );
  assert.ok(managers.every((x) => x.station && x.username));
  assert.equal(team[2].title, "NMSS");
  assert.equal(team[3].title, "Others");
  assert.equal((await send(0, "view")).team, undefined);
  const sample = [
    "Other",
    "NMSS",
    "Sub-Assistant NE",
    "Assistant NE",
    "Sr. Network Engineer",
    "Manager",
    "GM",
  ].map((designation) => ({
    active: true,
    hasLoggedIn: true,
    designation,
    name: designation,
    email: "private",
  }));
  const ordered = directory([
    ...sample,
    { ...sample[0], active: false },
    { ...sample[0], hasLoggedIn: false },
  ]).flatMap((g) => g.members);
  assert.deepEqual(
    ordered.map((m) => m.name),
    sample.map((m) => m.name).reverse(),
  );
  assert.ok(ordered.every((m) => m.email === "private" && !("username" in m)));
  assert.ok(
    team
      .flatMap((g) => g.members)
      .some((m) => m.phone === "01" && m.email === "user7@example.org"),
  );
  const batch = {
    date,
    model: "Bulk",
    brand: "Example",
    type: "Core Router",
    location: "A",
    condition: "New",
    qty: 100,
    serials: Array.from({ length: 100 }, (_, i) => "SN-" + i).join("\n"),
  };
  await assert.rejects(
    send(6, "stock", {
      ...batch,
      qty: 101,
      serials: batch.serials + ",SN-100",
    }),
    /Maximum 100/,
  );
  await send(6, "stock", batch);
  assert.equal((await send(6, "view")).entries.at(-1).serials.length, 100);
  await assert.rejects(send(6, "stock", batch), /already recorded/);
  await send(1, "correct", {
    id: 3,
    version: 0,
    qty: 99,
    serials: "SN-0",
    model,
    note: "Wrong model and count",
  });
  assert.equal((await send(1, "view")).stock[0].balance, 106);
  await send(6, "stock", {
    model: "Bulk",
    type: "Core Router",
    brand: "Example",
    location: "A",
    qty: 2,
    date,
    condition: "New",
    serials: "X1 X2",
  });
  await send(6, "stock", {
    model: "Bulk",
    type: "Core Router",
    brand: "Example",
    location: "B",
    qty: 1,
    date,
    condition: "New",
    serials: "Y1",
  });
  assert.deepEqual(
    (await send(6, "view")).locationStock
      .filter((x) => x.model === "Bulk")
      .map((x) => [x.location, x.balance]),
    [
      ["A", 2],
      ["B", 1],
    ],
  );
  const lookup = { location: "A", model: "Bulk" };
  assert.deepEqual(
    (await send(1, "stockSerials", lookup)).records.map((x) => x.serial),
    ["X1", "X2"],
  );
  assert.deepEqual(
    (await send(6, "stockSerials", { ...lookup, location: "B" })).records.map(
      (x) => x.serial,
    ),
    ["Y1"],
  );
  await assert.rejects(send(7, "stockSerials", lookup));
  const { sources } = await send(2, "availability");
  assert.deepEqual(
    sources.map((y) => y.items.find((x) => x.model === "Bulk").available),
    [2, 1],
  );
  await assert.rejects(send(7, "availability"));
  const request = {
    from: "A",
    approver: 3,
    station: "Campus",
    receiverId: 7,
    purpose: "New lab",
    phone: "0100",
    lines: [
      { model, qty: 2 },
      { model: "Bulk", qty: 1 },
    ],
  };
  await assert.rejects(send(6, "request", request));
  await assert.rejects(
    send(1, "request", {
      ...request,
      lines: [{ model: "Bulk", qty: 1, serials: "Y1" }],
    }),
    /Not available/,
  );
  await assert.rejects(
    send(1, "request", {
      ...request,
      from: "B",
      lines: [{ model: "Bulk", qty: 2 }],
    }),
    /Not available/,
  );
  await assert.rejects(
    send(1, "request", {
      ...request,
      lines: [{ model, qty: 1, serials: "A" }],
    }),
    /Not available/,
  );
  await send(1, "request", {
    ...request,
    mode: "Draft",
    documents: ["Letter", "Email"].map((name) => ({
      name,
      content: Buffer.from("%PDF-1.4 test").toString("base64"),
    })),
  });
  const draft = (await send(1, "view")).requests.at(-1);
  assert.equal(draft.status, "Draft");
  assert.equal(draft.owner, 1);
  assert.equal(draft.designation, "Admin");
  assert.equal(draft.phone, "0100");
  await send(1, "request", { ...request, id: draft.id, mode: "Submit" });
  const submitted = (await send(3, "view")).requests.at(-1);
  assert.equal(submitted.status, "Manager");
  assert.equal(submitted.attachments.length, 2);
  assert.equal(submitted.lines.length, 2);
  await assert.rejects(
    send(1, "review", { id: draft.id, decision: "Approve" }),
  );
  await send(3, "review", { id: draft.id, decision: "Return", note: "Revise" });
  await send(1, "request", { ...request, id: draft.id, note: "Updated" });
  assert.equal(
    (await send(3, "view")).requests.at(-1).history.at(-1).status,
    "Returned",
  );
  const huawei = {
    date,
    location: "A",
    qty: 2,
    model: "Huawei",
    brand: "Huawei",
    type: "Core Router",
    condition: "New",
  };
  await send(1, "stock", { ...huawei, serials: "R1 R2" });
  await send(6, "stock", {
    ...huawei,
    type: "Distribution Switch",
    serials: "S1 S2",
  });
  await send(6, "stock", {
    ...huawei,
    type: " distribution  switch ",
    brand: "HUAWEI",
    qty: 3,
  });
  await send(1, "stock", { ...huawei, brand: "Other", qty: 7 });
  const view = await send(1, "view");
  const variants = view.models.filter((m) => m.modelName === "Huawei");
  assert.deepEqual(
    variants.map((m) => view.stock.find((y) => y.model === m.model).available),
    [2, 5, 7],
  );
  await assert.rejects(
    send(1, "request", {
      ...request,
      lines: [{ model: variants[1].model, qty: 1, serials: "R1" }],
    }),
    /Not available/,
  );
  await send(1, "request", {
    ...request,
    lines: [{ model: variants[1].model, qty: 1, serials: "S1" }],
  });
  const access = {
    id: 6,
    station: "BdREN",
    role: "Store Officer",
    status: "Active",
    date,
    start: "09:00",
    end: "17:00",
    off: "Fri Sat",
  };
  assert.ok((await send(1, "view")).workflow.length);
  for (const id of [2, 3, 4, 5, 6, 7])
    assert.equal((await send(id, "view")).workflow, undefined);
  await send(1, "user", {
    ...access,
    id: 8,
    role: "NMSS",
    station: "Campus",
    canRequest: true,
    canStock: true,
  });
  await send(8, "login", { username: "user8", password });
  const restricted = await send(8, "view");
  assert.equal(restricted.me.canStock, false);
  assert.equal(restricted.me.canRequest, false);
  assert.deepEqual(restricted.entries, []);
  for (const id of [3, 4, 5, 7, 8]) {
    await assert.rejects(send(id, "stock", huawei), /Access denied/);
    await assert.rejects(
      send(id, "request", { ...request, mode: "Draft" }),
      /Access denied/,
    );
    await assert.rejects(
      send(id, "deleteStock", { id: 1, version: 0, note: "Denied" }),
      /Access denied/,
    );
    await assert.rejects(
      send(id, "deleteRequest", { id: 1, note: "Denied" }),
      /Access denied/,
    );
    await assert.rejects(
      send(id, "user", { ...access, canStock: true }),
      /Access denied/,
    );
  }
  await send(1, "user", access);
  await send(6, "login", { username: "user6", password });
  await assert.rejects(send(6, "stock", huawei));
  await send(1, "user", { ...access, canRequest: true });
  await send(6, "login", { username: "user6", password });
  await send(6, "request", { ...request, mode: "Draft" });
  await assert.rejects(send(6, "stock", huawei));
  await send(1, "user", {
    ...access,
    id: 2,
    role: "Network Engineer",
    canStock: true,
  });
  await send(2, "login", { username: "user2", password });
  await assert.rejects(send(2, "request", request));
  await assert.rejects(send(2, "availability"));
  await send(2, "stock", huawei);
  assert.equal((await send(2, "view")).me.canStock, true);
  const move = {
    id: 5,
    model: "Bulk",
    qty: 1,
    serials: "Y1",
    location: "New store",
    version: 0,
    note: "Store transfer",
  };
  await assert.rejects(send(2, "correct", move));
  await send(1, "correct", move);
  const updated = await send(1, "view");
  assert.equal(updated.entries[4].history[0].before.location, "B");
  assert.equal(updated.entries[4].location, "New store");
  assert.equal(
    updated.locationStock.find((x) => x.location === "New store").available,
    1,
  );
  assert.equal(
    (await send(1, "stockSerials", { ...lookup, location: "B" })).records
      .length,
    0,
  );
  await send(1, "correct", { ...move, version: 1, location: "A" });
  assert.equal(
    (await send(1, "view")).locationStock.find(
      (x) => x.location === "A" && x.model === "Bulk",
    ).balance,
    3,
  );
  const aps = Array.from({ length: 100 }, (_, i) => "AP-" + i);
  await send(1, "stock", {
    ...batch,
    model: "AP100",
    type: "AP",
    serials: aps.join(","),
  });
  const entry = (await send(1, "view")).entries.at(-1);
  const transfer = {
    id: entry.id,
    serials: aps.slice(0, 20).join(","),
    version: 0,
    note: "Move APs",
    location: "Store B",
  };
  await assert.rejects(send(2, "transfer", transfer));
  await assert.rejects(
    send(1, "transfer", { ...transfer, serials: "unknown" }),
  );
  await send(1, "transfer", transfer);
  await assert.rejects(send(1, "transfer", transfer));
  const after = await send(1, "view");
  const split = after.entries.filter((y) => y.model === "AP100");
  assert.deepEqual(
    split.map((y) => [y.location, y.qty]),
    [
      ["A", 80],
      ["Store B", 20],
    ],
  );
  assert.deepEqual(split[0].serials, aps.slice(20));
  assert.deepEqual(split[1].serials, aps.slice(0, 20));
  assert.equal(after.stock.find((y) => y.model === "AP100").balance, 100);
  await assert.rejects(
    send(1, "deleteStock", { id: entry.id, version: 1, note: "test" }),
  );
  await send(1, "stock", { ...huawei, serials: "TEMP1 TEMP2" });
  const temp = (await send(1, "view")).entries.at(-1);
  const remove = { id: temp.id, version: 0, note: "Incorrect entry" };
  await assert.rejects(send(2, "deleteStock", remove));
  await send(1, "deleteStock", remove);
  assert.ok(!(await send(1, "view")).entries.some((y) => y.id === temp.id));
  const discard = {
    id: draft.id,
    status: "Manager",
    at: (await send(1, "view")).requests.find((y) => y.id === draft.id).at,
    note: "Duplicate",
  };
  await assert.rejects(send(2, "deleteRequest", discard));
  await send(1, "deleteRequest", discard);
  assert.ok(!(await send(1, "view")).requests.some((y) => y.id === draft.id));
  const shipped = after.requests.find((y) => y.id === 1);
  await assert.rejects(
    send(1, "deleteRequest", {
      ...discard,
      id: 1,
      status: shipped.status,
      at: shipped.at,
    }),
    /Dispatched/,
  );
  await assert.rejects(
    send(1, "request", { ...request, approver: 4 }),
    /active Manager/,
  );
  await assert.rejects(
    send(1, "request", { ...request, approver: "" }),
    /active Manager/,
  );
  await send(1, "request", { ...request, approver: 9 });
  const routed = (await send(9, "view")).requests.at(-1);
  assert.equal(routed.assignedTo, "user9");
  await assert.rejects(
    send(1, "assign", { id: routed.id, stage: "Manager", approver: 3 }),
  );
  await send(1, "user", {
    ...access,
    id: 9,
    role: "Manager",
    status: "Inactive",
  });
  await send(1, "assign", { id: routed.id, stage: "Manager", approver: 3 });
  await send(3, "review", { id: routed.id, decision: "Approve", approver: 10 });
  await send(10, "review", {
    id: routed.id,
    decision: "Approve",
    approver: 11,
  });
  assert.equal((await send(11, "view")).requests.at(-1).assignedTo, "user11");
  await assert.rejects(
    send(11, "review", { id: routed.id, decision: "Approve" }),
    /approved serial/,
  );
  await send(1, "user", {
    ...access,
    id: 7,
    role: "NMSS",
    station: "Campus",
    status: "Inactive",
  });
  await assert.rejects(
    send(2, "assignReceiver", { id: routed.id, receiverId: 8 }),
  );
  await send(1, "assignReceiver", { id: routed.id, receiverId: 8 });
  assert.equal((await send(11, "view")).requests.at(-1).receiverName, "user8");
  // Remove the highest ID, then re-register the same identity.
  const deletion = { id: 11, username: "user11" };
  await assert.rejects(send(2, "deleteUser", deletion));
  await assert.rejects(send(1, "deleteUser", { id: 1, username: "admin" }));
  await assert.rejects(
    send(1, "deleteUser", { ...deletion, username: "other" }),
  );
  await send(12, "login", { username: "user11", password });
  await send(1, "deleteUser", deletion);
  for (const n of [11, 12]) {
    assert.equal((await send(n, "session")).id, null);
    assert.equal((await send(n, "view")).me, undefined);
    await assert.rejects(send(n, "profile", { phone: "01" }));
  }
  const removed = await send(1, "view");
  assert.ok(!removed.users.some((x) => x.id === 11));
  assert.ok(!removed.approvers.some((x) => x.id === 11));
  assert.ok(
    !removed.team.flatMap((g) => g.members).some((x) => x.name === "user11"),
  );
  await assert.rejects(send(1, "user", { ...access, id: 11 }));
  const loginAgain = { username: "user11", password };
  await assert.rejects(send(11, "login", loginAgain));
  await send(11, "register", {
    ...loginAgain,
    confirm: password,
    name: "user11",
    email: "user11@example.org",
    phone: "01",
    designation: "Procurement",
    requestedStation: "BdREN",
  });
  await assert.rejects(send(11, "login", loginAgain));
  const replacement = (await send(1, "view")).users.find(
    (x) => x.username === "user11",
  );
  assert.ok(replacement.id > 11);
  await send(1, "user", { ...access, id: replacement.id, role: "Procurement" });
  await send(11, "login", loginAgain);
  const fresh = await send(11, "view");
  assert.equal(fresh.me.id, replacement.id);
  assert.ok(!fresh.me.signature && !fresh.me.canStock && !fresh.me.canRequest);
  assert.deepEqual(fresh.requests, []);
  await send(1, "assign", {
    id: routed.id,
    stage: "Procurement",
    approver: replacement.id,
  });
  assert.equal((await send(11, "view")).requests.at(-1).id, routed.id);
  console.log("Workflow, directory and account deletion checks passed");
} finally {
  child.kill();
}
