import { directory } from "./team.mjs";
import { DatabaseSync } from "node:sqlite";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
process.env.TZ = "Asia/Dhaka";
const db = new DatabaseSync(process.env.DB || "portal.sqlite");
db.exec(
  "pragma busy_timeout=5000; create table if not exists state(id integer primary key,data text); create table if not exists files(id text primary key,data blob,type text)",
);
const token = () => randomBytes(32).toString("hex"),
  now = () => new Date().toISOString();
function check(v, m = "Access denied") {
  if (!v) throw Error(m);
}
function password(p, salt = token()) {
  check(
    typeof p === "string" && p.length >= 8,
    "Use at least eight characters",
  );
  return salt + scryptSync(p, salt, 64).toString("hex");
}
const save = (s) =>
  db.prepare("replace into state values(1,?)").run(JSON.stringify(s));
if (!db.prepare("select id from state").get()) {
  const p = process.env.ADMIN_PASSWORD || token().slice(0, 18);
  if (!process.env.ADMIN_PASSWORD) console.log("Initial admin password:", p);
  save({
    users: [
      {
        id: 1,
        name: "Administrator",
        username: "admin",
        role: "Admin",
        station: "BdREN",
        active: true,
        hash: password(p),
        schedule: [
          { date: "2000-01-01", start: "09:00", end: "17:00", off: "Fri Sat" },
        ],
      },
    ],
    stations: [
      { name: "BdREN", address: "Bangladesh Research and Education Network" },
    ],
    models: [],
    stock: [],
    requests: [],
    deliveries: [],
    challans: [],
    work: [],
    audit: [],
    sessions: {},
    done: {},
  });
}
function api(s, b, key, res) {
  const { action: a, id } = b,
    user = (n) => s.users.find((x) => x.id === Number(n)),
    session = s.sessions[key],
    u = session?.until > Date.now() ? user(session.id) : null;
  // Include users with sessions created before the directory was introduced.
  for (const session of Object.values(s.sessions)) {
    const member = user(session.id);
    if (member) member.hasLoggedIn = true;
  }
  const supervisors = s.users
    .filter((x) => x.active)
    .map(({ name, id }) => ({ name, id }));
  function fields(...names) {
    return Object.fromEntries(
      names.map((n) => {
        check(typeof b[n] === "string" && b[n].trim(), "Required field: " + n);
        return [n, b[n].trim()];
      }),
    );
  }
  function file(photo = false, payload = b.file, imageOnly = false) {
    if (!payload) return "";
    const data = Buffer.from(payload, "base64"),
      h = data.subarray(0, 8).toString("hex");
    const type =
      h === "89504e470d0a1a0a"
        ? "image/png"
        : h.startsWith("ffd8ff")
          ? "image/jpeg"
          : !photo && !imageOnly && h.startsWith("255044462d")
            ? "application/pdf"
            : "";
    check(
      type && data.length <= (photo ? 1 : 5) * 1048576,
      photo
        ? "JPG or PNG up to 1 MB"
        : imageOnly
          ? "Upload a JPG or PNG device picture of up to 5 MB."
          : "JPG, PNG or PDF up to 5 MB",
    );
    const k = token();
    db.prepare("insert into files values(?,?,?)").run(k, data, type);
    return k;
  }
  const login = (x) => {
    x.hasLoggedIn = true;
    for (const id in s.sessions)
      if (s.sessions[id].until < Date.now()) delete s.sessions[id];
    const k = token();
    s.sessions[k] = { id: x.id, until: Date.now() + 28800000 };
    res.setHeader(
      "Set-Cookie",
      "sid=" +
        k +
        "; HttpOnly; Path=/; SameSite=Strict; Max-Age=28800" +
        (process.env.SECURE ? "; Secure" : ""),
    );
    return {};
  };
  if (a === "session") return { id: u?.active ? u.id : null };
  // IDs are also used by historical approvals, receipts and work records.
  s.lastUserId ??= s.users.reduce((max, person) => Math.max(max, person.id), 0);
  if (a === "login") {
    const x = s.users.find((x) => x.username === b.username);
    check(
      x?.active &&
        timingSafeEqual(
          Buffer.from(x.hash),
          Buffer.from(password(b.password, x.hash.slice(0, 64))),
        ),
      "Invalid credentials or inactive account",
    );
    return login(x);
  }
  if (a === "register") {
    const f = fields("name", "username", "designation", "phone", "email");
    check(
      !s.users.some(
        (x) =>
          x.username.toLowerCase() === f.username.toLowerCase() ||
          x.email?.toLowerCase() === f.email.toLowerCase(),
      ),
      "Username or email already registered",
    );
    check(b.password === b.confirm, "The passwords do not match.");
    s.users.push({
      ...f,
      id: ++s.lastUserId,
      card: b.card,
      photo: file(true),
      requested: Number(b.supervisor),
      requestedStation: fields("requestedStation").requestedStation,
      schedule: [],
      hash: password(b.password),
    });
    return {};
  }
  if (a === "forgot") {
    const x = s.users.find(
      (x) => x.username === b.username && x.email === b.email,
    );
    if (x) x.reset = true;
    return {};
  }
  if (a === "view" && !u?.active)
    return { supervisors, stationNames: s.stations.map((x) => x.name) };
  check(u?.active);
  if (a === "logout") {
    delete s.sessions[key];
    return {};
  }
  const admin = u.role === "Admin",
    has = (...r) => admin || r.includes(u.role),
    store = has("Store Officer"),
    nm = u.role === "NMSS",
    canRequest = (admin && u.id === 1) || (!nm && u.canRequest === true),
    canStock = (admin && u.id === 1) || (!nm && u.canStock === true),
    inventory = store || canStock;
  const stages = ["Manager", "GM", "Procurement"];
  const eligible = (person, role, owner) =>
    stages.includes(role) &&
    person?.active &&
    person.role === role &&
    person.id !== owner;
  function assign(q, role) {
    const person = user(b.approver);
    check(
      eligible(person, role, q.owner),
      "Select an active " + role + " other than the requester",
    );
    q.approver = person.id;
    q.assignedTo = person.name;
  }
  const req = (n) => s.requests[n - 1],
    dest = (n) => s.stations.find((x) => x.name === n);
  const activeReceiver = (id, station) => {
    const person = user(id);
    return person?.active &&
      person.role === "NMSS" &&
      person.station === station
      ? person
      : null;
  };
  function setReceiver(q) {
    const person = activeReceiver(b.receiverId, q.station);
    check(person, "Select an active NMSS receiver at the destination station");
    q.receiverId = person.id;
    q.receiverName = person.name;
  }
  const visible = (q) =>
    admin ||
    (q &&
      !q.deleted &&
      !nm &&
      (q.owner === u.id ||
        (q.approver === u.id && q.status === u.role) ||
        q.decisions.some(
          (v) =>
            v.uid === u.id &&
            v.role === u.role &&
            stages.includes(v.role) &&
            ["Approve", "Return", "Reject"].includes(v.decision),
        )));
  const assignedDelivery = (d) =>
    nm && d.station === u.station && req(d.req)?.receiverId === u.id;
  const ownReceipt = (c) => nm && c.station === u.station && c.uid === u.id;
  const mine = (x) =>
    admin || x.owner === u.id || user(x.owner)?.supervisor === u.id;
  const clean = ({ hash, signature, ...rest }) => rest;
  function signature() {
    if (b.signature) u.signature = file(true, b.signature);
    check(
      u.signature,
      "Upload your signature (JPG or PNG, up to 1 MB) before submitting.",
    );
    return u.signature;
  }
  const holds = s.requests.filter((q) => q.reserved).flatMap((q) => q.lines);
  const locked = new Set(holds.flatMap((l) => l.serials || []));
  const allocated = new Set(s.challans.flatMap((c) => c.serials));
  const positions = () =>
    s.models.map(({ model }) => {
      const rows = s.stock.filter((x) => x.model === model),
        sum = (list) => list.reduce((n, x) => n + x.qty, 0);
      const faulty = sum(rows.filter((x) => x.condition === "Faulty")),
        received = sum(s.challans.filter((x) => x.model === model)),
        reserved =
          sum(s.deliveries.filter((x) => x.model === model)) -
          received +
          holds
            .filter((l) => l.model === model && !l.gateId)
            .reduce((n, l) => n + l.qty - l.sent, 0),
        balance = sum(rows) - faulty - received;
      return {
        model,
        balance,
        reserved,
        available: balance - reserved,
        faulty,
      };
    });
  const stock = positions();
  // Count approved quantities once, including the dispatched portion. Older
  // reservations without a source are held against every possible location.
  function sources(exclude = 0, extraLocations = []) {
    const blocked = new Set(allocated);
    const commitments = [];
    for (const q of s.requests) {
      if (q.id === exclude) continue;
      if (q.reserved)
        for (const line of q.lines) {
          commitments.push({ ...line, from: q.from });
          for (const serial of line.serials || []) blocked.add(serial);
        }
      else
        for (const d of s.deliveries.filter((d) => d.req === q.id))
          commitments.push(d);
    }
    return [
      ...new Set([
        ...s.stock.filter((x) => !x.deleted).map((x) => x.location),
        ...extraLocations,
      ]),
    ].map((location) => {
      const items = s.models.map(({ model }) => {
        const rows = s.stock.filter(
          (y) =>
            y.location === location &&
            y.model === model &&
            y.condition !== "Faulty",
        );
        const committed = commitments
          .filter((c) => c.model === model && (!c.from || c.from === location))
          .reduce((n, c) => n + c.qty, 0);
        const available = rows.reduce((n, x) => n + x.qty, 0) - committed;
        return {
          model,
          available,
          serials: rows
            .flatMap((y) => y.serials)
            .filter((z) => !blocked.has(z)),
        };
      });
      return { location, items };
    });
  }
  function validateSource(from, lines, exclude = 0) {
    const source = sources(exclude).find((x) => x.location === from);
    check(source, "Choose a stock location");
    for (const l of lines) {
      const item = source.items.find((x) => x.model === l.model);
      check(
        item && item.available >= l.qty,
        "Not available at " + from + ": " + l.model,
      );
      for (const z of l.serials || [])
        check(item.serials.includes(z), "Not available: " + z);
    }
  }
  if (a === "stockSerials") {
    check(inventory);
    const rows = s.stock.filter(
      (x) => x.model === b.model && x.location === b.location,
    );
    return {
      records: rows.flatMap((x) =>
        x.serials.map((serial) => ({
          serial,
          entryDate: x.date,
          condition: x.condition,
          status:
            x.condition === "Faulty"
              ? "Faulty"
              : allocated.has(serial)
                ? "Received"
                : locked.has(serial)
                  ? "Reserved"
                  : "In stock",
        })),
      ),
    };
  }
  if (a === "availability") {
    check(canRequest);
    const own = req(id);
    return {
      sources: sources(
        own?.owner === u.id && own.status === "Ready for Dispatch" ? id : 0,
      ),
    };
  }
  if (a === "view" || a === "file") {
    const data = {
      me: { ...clean(u), signature: u.signature, canRequest, canStock },
      workflow: admin
        ? [
            "Admin · Activate staff and assign a station, supervisor, and schedule.",
            "Authorized staff · Submit equipment lines and supporting documents. Adding stock requires separate permission.",
            "Manager → GM → Procurement · Final approval reserves matching stock.",
            "Procurement · Final approval generates a Gate Pass for each equipment line.",
            "NMSS · Check the equipment type, model, and serial numbers. Attach a device photo, confirm receipt, and print the challan.",
            "NMSS · Upload the signed copy of the challan. This step does not change the stock balance.",
            "All staff · Record work and review logged hours in Reports.",
          ]
        : undefined,
      team: directory(s.users),
      receivers:
        admin || canRequest
          ? s.users
              .filter((p) => p.active && p.role === "NMSS")
              .map(({ id, name, username, station }) => ({
                id,
                name,
                username,
                station,
              }))
          : [],
      approvers: s.users
        .filter((x) => eligible(x, x.role, null))
        .map(({ id, name, role, username, station }) => ({
          id,
          name,
          role,
          username,
          station,
        })),
      supervisors,
      users: admin ? s.users.map(clean) : [],
      stations: nm
        ? s.stations.filter((x) => x.name === u.station)
        : s.stations,
      models: s.models,
      stock: inventory ? stock : [],
      locationStock: inventory
        ? sources().flatMap(({ location, items }) =>
            items.flatMap(({ model, available }) => {
              const rows = s.stock.filter(
                (x) => x.location === location && x.model === model,
              );
              if (!rows.length) return [];
              const faulty = rows
                .filter((x) => x.condition === "Faulty")
                .reduce((n, x) => n + x.qty, 0);
              const deliveries = s.deliveries.filter((d) => d.model === model);
              const received = deliveries
                .filter((d) => d.from === location)
                .reduce((n, d) => n + d.received, 0);
              const balance =
                rows.reduce((n, x) => n + x.qty, 0) - faulty - received;
              const legacy = deliveries.some((d) => !d.from && d.received);
              return [
                {
                  location,
                  model,
                  balance: legacy ? null : balance,
                  available: Math.max(0, available),
                  faulty,
                },
              ];
            }),
          )
        : [],
      entries: inventory
        ? s.stock
            .map((entry, i) => ({
              ...entry,
              id: i + 1,
              blocked: admin
                ? entry.serials.filter((z) => allocated.has(z) || locked.has(z))
                : undefined,
            }))
            .filter((entry) => !entry.deleted)
        : [],
      requests: nm ? [] : s.requests.filter((q) => !q.deleted && visible(q)),
      deliveries: s.deliveries
        .filter((d) => (nm ? assignedDelivery(d) : visible(req(d.req))))
        .map((d) =>
          nm
            ? {
                id: d.id,
                req: d.req,
                station: d.station,
                model: d.model,
                type: d.type,
                qty: d.qty,
                received: d.received,
                issues: d.issues,
                gate: d.gate,
                at: d.at,
              }
            : d,
        ),
      challans: s.challans.filter((c) =>
        nm ? ownReceipt(c) : visible(req(c.req)),
      ),
      work: s.work.filter(mine),
      audit: admin ? s.audit : [],
    };
    if (a === "file") {
      function allowed(x) {
        return (
          x &&
          typeof x === "object" &&
          Object.entries(x).some(([k, v]) =>
            ["file", "photo", "signed", "signature", "devicePicture"].includes(
              k,
            )
              ? v === id
              : allowed(v),
          )
        );
      }
      check(typeof id === "string" && id.length === 64 && allowed(data));
      return db.prepare("select * from files where id=?").get(id);
    }
    return data;
  }
  check(!id || (Number.isSafeInteger(id) && id > 0));
  const stamp = { actor: u.name, uid: u.id, at: now(), role: u.role },
    note = String(b.note || ""),
    qty = Number(b.qty),
    valid = (n) => Number.isSafeInteger(n) && n > 0 && n <= 1000000;
  const nonce = u.id + "-" + b.nonce;
  check(typeof b.nonce === "string" && b.nonce.length >= 8);
  if (s.done[nonce]) return s.done[nonce];
  let result = {};
  const serials = String(b.serials || "")
    .toUpperCase()
    .split(/[\s,]+/)
    .filter(Boolean);
  check(new Set(serials).size === serials.length, "Duplicate serial number");
  // Existing ledger records use model as their stable catalogue key.
  // Keep those keys intact and disambiguate new variants only.
  const known = (key) => s.models.some((x) => x.model === key);
  let model = b.model;
  function catalogueKey() {
    const item = fields("model", "brand", "type");
    const normalize = (v) => v.trim().replace(/\s+/g, " ").toLowerCase();
    const sameName = s.models.filter(
      (x) => normalize(x.modelName || x.model) === normalize(item.model),
    );
    const match = sameName.find(
      (x) =>
        normalize(x.brand) === normalize(item.brand) &&
        normalize(x.type) === normalize(item.type),
    );
    if (match) {
      check(a !== "model", "This combination of model, brand, and type already exists.");
      return match.model;
    }
    const name = sameName[0]?.modelName || sameName[0]?.model || item.model;
    let key = name;
    if (sameName.length || known(key)) {
      const base = [name, item.brand, item.type].join(" · ");
      key = base;
      for (let i = 2; known(key); i++) key = base + " (" + i + ")";
    }
    s.models.push({ ...item, modelName: name, model: key });
    return key;
  }
  const r = req(id),
    d = s.deliveries[id - 1],
    c = s.challans[id - 1],
    x = user(id);
  switch (a) {
    case "profile":
      u.phone = fields("phone").phone;
      u.photo = file(true) || u.photo;
      if (b.signature) signature();
      if (b.password) {
        check(
          password(b.current, u.hash.slice(0, 64)) === u.hash &&
            b.password === b.confirm,
          "Check your current password and confirm that the new passwords match.",
        );
        u.hash = password(b.password);
      }
      break;
    case "deleteUser": {
      check(admin && x && x !== u);
      check(
        b.username === x.username,
        "Account changed. Refresh and try again.",
      );
      for (const key in s.sessions)
        if (s.sessions[key].id === id) delete s.sessions[key];
      for (const person of s.users) {
        if (person.supervisor === id) delete person.supervisor;
        if (person.requested === id) delete person.requested;
      }
      s.users = s.users.filter((person) => person.id !== id);
      break;
    }
    case "user": {
      check(admin);
      const station = fields("station").station;
      b.station =
        s.stations.find((y) => y.name.toLowerCase() === station.toLowerCase())
          ?.name || station;
      if (!dest(b.station))
        s.stations.push({
          name: b.station,
          address: fields("address").address,
        });
      check(
        admin &&
          x &&
          x !== u &&
          dest(b.station) &&
          [
            "Admin",
            "Network Engineer",
            "Manager",
            "GM",
            "Procurement",
            "Store Officer",
            "NMSS",
          ].includes(b.role),
      );
      check(
        !b.supervisor ||
          (user(b.supervisor)?.active && Number(b.supervisor) !== x.id),
      );
      const schedule = fields("start", "end", "date");
      check(schedule.start < schedule.end, "The shift must end after it starts.");
      x.schedule = x.schedule
        .filter((z) => z.date !== b.date)
        .concat({ ...schedule, off: b.off })
        .sort((a, b) => b.date.localeCompare(a.date));
      Object.assign(x, {
        role: b.role,
        canRequest: b.role !== "NMSS" && b.canRequest === true,
        canStock: b.role !== "NMSS" && b.canStock === true,
        station: b.station,
        supervisor: Number(b.supervisor),
        active: b.status === "Active",
      });
      if (b.password) {
        x.hash = password(b.password);
        x.reset = false;
      }
      for (const k in s.sessions)
        if (s.sessions[k].id === x.id) delete s.sessions[k];
      break;
    }
    case "station": {
      check(admin);
      const f = fields("name", "address");
      if (dest(f.name)) Object.assign(dest(f.name), f);
      else s.stations.push(f);
      break;
    }
    case "model":
      check(admin);
      catalogueKey();
      break;
    case "transfer":
    case "deleteStock":
    case "correct": {
      check(admin);
      const old = s.stock[id - 1];
      check(
        old && !old.deleted && (old.history?.length || 0) === b.version,
        "Entry changed. Refresh before editing.",
      );
      check(note.trim(), "Enter a reason");
      const originalSources = sources();
      const { history = [], ...before } = old;
      const event = { before, ...stamp, action: a, reason: note };
      let location = old.location;
      if (a === "transfer") {
        model = old.model;
        location = fields("location").location;
        check(
          location.toLowerCase() !== old.location.toLowerCase(),
          "Choose a different destination store",
        );
        check(
          serials.length &&
            serials.length <= old.qty &&
            serials.every(
              (z) =>
                old.serials.includes(z) && !locked.has(z) && !allocated.has(z),
            ),
          "Select available serials from this entry only",
        );
        const selected = new Set(serials);
        Object.assign(event, { location, serials });
        if (old.qty === serials.length) {
          old.location = location;
        } else {
          old.qty -= serials.length;
          old.serials = old.serials.filter((z) => !selected.has(z));
          event.target = s.stock.length + 1;
          s.stock.push({
            ...stamp,
            date: before.date,
            model,
            condition: old.condition,
            qty: serials.length,
            location,
            serials,
            note,
            history: [
              {
                ...stamp,
                action: "transferIn",
                source: id,
                from: before.location,
                reason: note,
                serials,
              },
            ],
          });
        }
        old.history = [...history, event];
      } else if (a === "deleteStock") {
        model = old.model;
        check(
          old.qty > 0 &&
            !history.some(
              (h) => h.action === "transferIn" || h.action === "transfer",
            ),
          "Transferred entries must retain their movement history",
        );
        check(
          old.serials.every((z) => !allocated.has(z) && !locked.has(z)),
          "Cannot delete reserved or received serials",
        );
        // Preserve the original row and its stable position in the audit trail.
        s.stock[id - 1] = {
          deleted: true,
          qty: 0,
          serials: [],
          history: [...history, event],
        };
      } else {
        check(
          note.trim() && valid(qty) && known(model),
          "Select a catalogue model, enter a positive quantity, and give a reason for the correction.",
        );
        check(
          serials.length <= 100 &&
            serials.length <= qty &&
            (old.qty > 0 || !serials.length),
          "Check the number of serial numbers.",
        );
        location =
          b.location === undefined ? old.location : fields("location").location;
        const other = new Set(
          s.stock.filter((y) => y !== old).flatMap((y) => y.serials),
        );
        for (const z of old.serials)
          if (allocated.has(z) || locked.has(z))
            check(
              location === old.location &&
                model === old.model &&
                serials.includes(z),
              "Cannot change a reserved or received serial: " + z,
            );
        for (const z of serials)
          check(
            !other.has(z) && (!allocated.has(z) || old.serials.includes(z)),
            "Duplicate or received serial: " + z,
          );

        s.stock[id - 1] = {
          ...before,
          location,
          model,
          qty: old.qty < 0 ? -qty : qty,
          serials,
          history: [...history, event],
        };
      }
      for (const pos of positions().filter((y) =>
        [model, old.model].includes(y.model),
      )) {
        const rows = s.stock.filter((y) => y.model === pos.model);
        check(
          pos.available >= 0 && pos.faulty >= 0,
          "Correction conflicts with reserved or received stock",
        );
        for (const condition of ["New", "Used-good", "Faulty"])
          check(
            rows
              .filter((y) => y.condition === condition)
              .reduce((n, y) => n + y.qty - y.serials.length, 0) >= 0,
            "Correction conflicts with an existing stock adjustment",
          );
        check(
          rows
            .filter((y) => y.condition !== "Faulty")
            .flatMap((y) => y.serials)
            .filter((z) => !allocated.has(z)).length <= pos.balance,
          "Serial count exceeds remaining balance",
        );
      }
      // Keep checking the original store even when its last row moves.
      for (const source of sources(0, [old.location])) {
        if (![old.location, location].includes(source.location)) continue;
        for (const item of source.items.filter((x) =>
          [old.model, model].includes(x.model),
        )) {
          const previous = originalSources
            .find((y) => y.location === source.location)
            ?.items.find((y) => y.model === item.model);
          check(
            item.available >= Math.min(0, previous?.available ?? 0),
            "Correction conflicts with location reservations",
          );
          const rows = s.stock.filter(
            (y) => y.model === item.model && y.location === source.location,
          );
          const received = s.deliveries
            .filter((y) => y.model === item.model && y.from === source.location)
            .reduce((n, y) => n + y.received, 0);
          const usable = rows.filter((y) => y.condition !== "Faulty");
          check(
            usable.reduce((n, y) => n + y.qty, 0) - received >=
              usable.flatMap((y) => y.serials).filter((z) => !allocated.has(z))
                .length,
            "Correction conflicts with received units at this location",
          );
          check(
            rows
              .filter((y) => y.condition === "Faulty")
              .reduce((n, y) => n + y.qty - y.serials.length, 0) >= 0,
            "Correction conflicts with faulty stock at this location",
          );
        }
      }
      break;
    }
    case "stock": {
      check(
        serials.length <= 100,
        "Maximum 100 serial numbers per stock entry",
      );
      check(canStock);
      model = catalogueKey();
      check(
        canStock &&
          known(model) &&
          valid(qty) &&
          ["New", "Used-good", "Faulty"].includes(b.condition) &&
          serials.length <= qty,
      );
      check(
        !serials.some((z) =>
          [...s.stock, ...s.challans].some((y) => y.serials.includes(z)),
        ),
        "This serial number is already recorded.",
      );
      s.stock.push({
        ...stamp,
        ...fields("location", "date", "condition"),
        model,
        qty,
        serials,
        note,
      });
      break;
    }
    case "deleteRequest": {
      check(admin && r && !r.deleted);
      check(note.trim(), "Enter a reason");
      check(
        r.status === b.status && r.at === b.at,
        "Requisition changed. Refresh before deleting.",
      );
      check(
        !s.deliveries.some((d) => d.req === id) &&
          r.lines.every((l) => !l.sent),
        "Dispatched requisitions cannot be deleted",
      );
      r.deleted = { ...stamp, reason: note, status: r.status };
      r.reserved = false;
      r.status = "Deleted";
      break;
    }
    case "request": {
      check(
        canRequest &&
          typeof b.station === "string" &&
          b.station.trim() &&
          Array.isArray(b.lines) &&
          b.lines.length,
      );
      const lines = b.lines.map(({ model, qty, serials = "" }) => {
        check(known(model) && valid(+qty), "Check model and quantity");
        const ids = String(serials)
          .toUpperCase()
          .split(/[\s,]+/)
          .filter(Boolean);
        check(
          !ids.length ||
            (ids.length === +qty && new Set(ids).size === ids.length),
          "Enter one unique serial number per unit or leave the field blank.",
        );
        return {
          ...s.models.find((m) => m.model === model),
          serials: ids,
          qty: +qty,
          sent: 0,
        };
      });
      check(
        new Set(lines.map((l) => l.model)).size === lines.length,
        "Combine duplicate models into one equipment line.",
      );
      if (id)
        check(
          r.owner === u.id &&
            ["Draft", "Returned", "Ready for Dispatch"].includes(r.status),
        );
      validateSource(b.from, lines, id);
      const uploads = b.documents || [];
      check(
        Array.isArray(uploads) && uploads.length <= 10,
        "Choose up to 10 supporting documents",
      );
      const attachments = [...(r?.attachments || [])];
      for (const doc of uploads) {
        check(
          typeof doc?.name === "string" &&
            typeof doc.content === "string" &&
            doc.content,
          "Invalid attachment",
        );
        attachments.push({
          name: doc.name.slice(0, 180),
          file: file(false, doc.content),
        });
      }
      const row = {
        ...stamp,
        attachments,
        from: b.from,
        ...fields("purpose", "station"),
        owner: u.id,
        designation: u.designation || u.role,
        phone: u.phone || fields("phone").phone,
        lines,
        note,
        file: file() || r?.file || "",
        status: b.mode === "Draft" ? "Draft" : "Manager",
        history: r ? [...r.history, { ...r, history: undefined }] : [],
        decisions: [],
        id: id || s.requests.length + 1,
      };
      row.station =
        s.stations.find(
          (st) => st.name.toLowerCase() === row.station.trim().toLowerCase(),
        )?.name || row.station;
      if (row.status === "Manager" || b.receiverId) setReceiver(row);
      if (row.status === "Manager") {
        assign(row, "Manager");
        row.signature = signature();
        row.decisions.push({
          ...stamp,
          decision: "Submit",
          forwardedTo: row.assignedTo,
          recipient: row.approver,
        });
      }
      s.requests[row.id - 1] = row;
      break;
    }
    case "assignReceiver": {
      check(
        admin &&
          r &&
          !r.deleted &&
          !activeReceiver(r.receiverId, r.station) &&
          (stages.includes(r.status) ||
            s.deliveries.some((d) => d.req === r.id && d.received < d.qty)),
      );
      setReceiver(r);
      r.decisions.push({
        ...stamp,
        decision: "Assign NMSS",
        recipient: r.receiverId,
        forwardedTo: r.receiverName,
      });
      break;
    }
    case "assign": {
      check(
        admin &&
          r &&
          r.status === b.stage &&
          stages.includes(r.status) &&
          !eligible(user(r.approver), r.status, r.owner),
      );
      assign(r, r.status);
      r.decisions.push({
        ...stamp,
        decision: "Assign " + r.status,
        forwardedTo: r.assignedTo,
        recipient: r.approver,
      });
      break;
    }
    case "review":
      check(
        r.approver === u.id &&
          r.owner !== u.id &&
          r.status === u.role &&
          ["Manager", "GM", "Procurement"].includes(u.role),
      );
      check(
        ["Approve", "Return", "Reject"].includes(b.decision) &&
          (note.trim() || b.decision === "Approve"),
        "Enter a reason for your decision.",
      );
      signature();
      if (b.decision === "Approve")
        check(
          r.signature,
          "Return this unsigned requisition to the requester for a signature.",
        );
      if (u.role === "Procurement" && b.decision === "Approve") {
        check(
          dest(r.station),
          "Register the destination station before approval",
        );
        check(
          activeReceiver(r.receiverId, r.station),
          "Ask an administrator to assign an active NMSS receiver at this station before issuing the gate pass.",
        );
        const extra = Array.isArray(b.gateSerials) ? [...b.gateSerials] : [];
        for (const line of r.lines) {
          if (!line.serials?.length)
            line.serials = String(extra.shift() || "")
              .toUpperCase()
              .split(/[\s,;]+/)
              .filter(Boolean);
          check(
            line.serials.length === line.qty &&
              new Set(line.serials).size === line.qty,
            "Enter one unique approved serial per unit for " + line.model,
          );
        }
        if (r.from) validateSource(r.from, r.lines);
        for (const l of r.lines) {
          const item = s.models.find((y) => y.model === l.model);
          check(
            item &&
              (!l.brand || l.brand === item.brand) &&
              (!l.type || l.type === item.type) &&
              stock.find((y) => y.model === l.model).available >= l.qty,
            "Catalogue mismatch or insufficient available stock: " + l.model,
          );
          for (const z of l.serials || [])
            check(
              !locked.has(z) &&
                !allocated.has(z) &&
                s.stock.some(
                  (y) =>
                    y.model === l.model &&
                    y.condition !== "Faulty" &&
                    y.serials.includes(z),
                ),
              "Unavailable or mismatched serial: " + z,
            );
        }
        r.reserved = true;
        for (const line of r.lines) {
          line.gateId = s.deliveries.length + 1;
          const item = s.models.find((x) => x.model === line.model);
          s.deliveries.push({
            ...stamp,
            id: line.gateId,
            signature: u.signature,
            phone: u.phone,
            req: r.id,
            from: r.from,
            owner: r.owner,
            station: r.station,
            address: dest(r.station).address,
            model: line.model,
            type: item.type,
            brand: item.brand,
            qty: line.qty,
            serials: [...line.serials],
            received: 0,
            note,
            issues: [],
            gate: true,
          });
        }
      }

      r.status =
        b.decision === "Approve"
          ? {
              Manager: "GM",
              GM: "Procurement",
              Procurement: "Awaiting NMSS verification",
            }[u.role]
          : b.decision === "Return"
            ? "Returned"
            : "Rejected";
      r.approver = null;
      r.assignedTo = "";
      if (stages.includes(r.status)) assign(r, r.status);
      r.decisions.push({
        ...stamp,
        note,
        decision: b.decision,
        signature: u.signature,
        forwardedTo: r.assignedTo,
        recipient: r.approver,
      });
      break;
    case "issue":
    case "receive": {
      check(assignedDelivery(d));
      if (a === "issue") {
        d.issues.push({ ...stamp, ...fields("note") });
        break;
      }
      check(
        valid(qty) && qty <= d.qty - d.received && qty === serials.length,
        "Enter one serial number for each unit received.",
      );
      if (d.gate)
        check(
          b.deviceType === d.type && b.deviceModel === d.model,
          "Equipment type or model does not match the Gate Pass",
        );
      const used = new Set(s.challans.flatMap((y) => y.serials));
      for (const z of serials) {
        const batch = s.stock.find((y) => y.serials.includes(z));
        check(
          (d.serials?.length ? d.serials.includes(z) : !locked.has(z)) &&
            !used.has(z) &&
            (!batch ||
              (batch.model === d.model &&
                (!d.from || batch.location === d.from) &&
                batch.condition !== "Faulty")),
          "Allocated, faulty or incorrect serial: " + z,
        );
        used.add(z);
      }
      check(
        s.stock
          .filter((y) => y.model === d.model && y.condition !== "Faulty")
          .flatMap((y) => y.serials)
          .filter((z) => !used.has(z)).length <=
          stock.find((y) => y.model === d.model).balance - qty,
        "Check the serial numbers against the inventory.",
      );
      if (d.from) {
        const rows = s.stock.filter(
          (y) =>
            y.location === d.from &&
            y.model === d.model &&
            y.condition !== "Faulty",
        );
        const previous = s.deliveries
          .filter((y) => y.from === d.from && y.model === d.model)
          .reduce((n, y) => n + y.received, 0);
        check(
          rows.flatMap((y) => y.serials).filter((z) => !used.has(z)).length <=
            rows.reduce((n, y) => n + y.qty, 0) - previous - qty,
          "Check serials at " + d.from,
        );
      }
      check(b.file, "Attach a picture of the device or its box.");
      const devicePicture = file(false, b.file, true);
      d.received += qty;
      const q = req(d.req);
      if (d.gate) {
        const line = q.lines.find((l) => l.gateId === d.id);
        line.sent = d.received;
        d.dispatchedAt = stamp.at;
        q.status = q.lines.every((l) => l.sent === l.qty)
          ? "Signed challan pending"
          : "Partially verified";
      }
      result.challan = s.challans.length + 1;
      s.challans.push({
        ...stamp,
        id: s.challans.length + 1,
        delivery: d.id,
        req: d.req,
        station: d.station,
        address: d.address,
        model: d.model,
        qty,
        serials,
        note,
        owner: d.owner,
        engineer: q.actor,
        signature: q.signature,
        devicePicture,
        designation: q.designation,
        phone: q.phone,
      });
      break;
    }
    case "sign":
      check(ownReceipt(c) && !c.signed);
      c.signed = file();
      check(c.signed, "Attach the signed copy of the challan.");
      c.upload = stamp;
      if (
        req(c.req).lines.every((l) => l.sent === l.qty) &&
        s.deliveries
          .filter((y) => y.req === c.req)
          .every((y) => y.received === y.qty) &&
        s.challans.filter((y) => y.req === c.req).every((y) => y.signed)
      )
        req(c.req).status = "Completed";
      break;
    case "finishWork": {
      const task = s.work[id - 1];
      check(
        task && task.owner === u.id && task.status === "Ongoing",
        "Only your own ongoing task can be finished.",
      );
      const end = new Date(stamp.at)
        .toLocaleString("sv-SE", { timeZone: "Asia/Dhaka", hourCycle: "h23" })
        .slice(0, 16)
        .replace(" ", "T");
      check(end >= task.start, "This task has not started yet.");
      check(
        !s.work.some(
          (y) =>
            y.owner === u.id &&
            y.id !== id &&
            y.start < end &&
            (!y.end || y.end > task.start),
        ),
        "Finish time overlaps another task.",
      );
      s.work[id - 1] = {
        ...task,
        ...stamp,
        status: "Completed",
        finishedAt: stamp.at,
        end,
        history: [...task.history, { ...task, history: undefined }],
      };
      break;
    }
    case "work": {
      const f = fields("title", "description", "start", "type", "status"),
        date = f.start.slice(0, 10),
        old = s.work[id - 1],
        ongoing = f.status === "Ongoing";
      check(!id || old?.owner === u.id);
      check(
        ["Duty Time", "Over Duty", "Off Day"].includes(f.type) &&
          ["Completed", "Pending", "Ongoing"].includes(f.status),
      );
      f.end = ongoing ? "" : fields("end").end;
      const validTime = (value) => {
        if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return false;
        const d = new Date(value + "Z");
        return (
          Number.isFinite(d.getTime()) && d.toISOString().slice(0, 16) === value
        );
      };
      check(
        validTime(f.start) &&
          (ongoing ||
            (validTime(f.end) &&
              (f.end > f.start ||
                (old?.status === "Completed" &&
                  old.start === f.start &&
                  old.end === f.end &&
                  f.start === f.end)))),
        "Enter valid Dhaka times. End time must be after start time.",
      );
      const conflict = s.work.find(
        (y) =>
          y.owner === u.id &&
          y.id !== id &&
          (!f.end || y.start < f.end) &&
          (!y.end || y.end > f.start),
      );
      if (conflict)
        check(
          false,
          "This time overlaps with " +
            conflict.title +
            " (" +
            conflict.start.replace("T", " ") +
            " – " +
            (conflict.end?.replace("T", " ") || "Continue") +
            "). Edit the existing task or choose another time.",
        );
      const schedule =
        old?.date === date
          ? old.schedule
          : u.schedule.find((y) => y.date <= date);
      check(schedule, "No work schedule is assigned for this date.");
      const off = schedule.off?.includes(
        new Date(f.start).toLocaleString("en-US", { weekday: "short" }),
      );
      const start = date + "T" + schedule.start,
        end = date + "T" + schedule.end;
      const expected = off
        ? "Off Day"
        : ongoing
          ? f.start >= start && f.start < end
            ? "Duty Time"
            : "Over Duty"
          : f.start >= start && f.end <= end
            ? "Duty Time"
            : f.end <= start || f.start >= end
              ? "Over Duty"
              : "Split regular and extra hours";
      const suggestedType = {
        "Over Duty": "Overtime",
        "Duty Time": "Regular hours",
        "Off Day": "Day off",
      }[expected];
      const warning = expected === f.type ? "" : suggestedType
        ? "Your schedule suggests " + suggestedType
        : "Enter regular hours and overtime separately";
      if (warning && !b.accept) return { warning };
      const n = id || s.work.length + 1;
      s.work[n - 1] = {
        ...stamp,
        ...f,
        finishedAt:
          old?.start === f.start && old.end === f.end
            ? old.finishedAt
            : undefined,
        date,
        schedule,
        warning,
        id: n,
        owner: u.id,
        station: old?.station || u.station,
        supervisor: u.supervisor,
        file: file() || old?.file || "",
        history: old ? [...old.history, { ...old, history: undefined }] : [],
      };
      break;
    }
    default:
      check(false);
  }
  s.audit.push({ ...stamp, action: a, reference: id || "", note });
  return (s.done[nonce] = result);
}
const attempts = new Map();
createServer(async (req, res) => {
  try {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; object-src 'none'",
    );
    const path = req.url;
    if (["/", "/app.js", "/style.css", "/bdren.png"].includes(path)) {
      res.setHeader(
        "Content-Type",
        path === "/"
          ? "text/html; charset=utf-8"
          : path.endsWith("js")
            ? "text/javascript"
            : path.endsWith(".png")
              ? "image/png"
              : "text/css",
      );
      return res.end(readFileSync(path === "/" ? "index.html" : path.slice(1)));
    }
    check(
      req.method === "POST" &&
        path === "/api" &&
        req.headers["content-type"] === "application/json",
    );
    let body = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      body += chunk;
      check(body.length < 9000000, "File too large");
    }
    const b = JSON.parse(body);
    if (["login", "register", "forgot"].includes(b.action)) {
      const ip = req.socket.remoteAddress,
        t = attempts.get(ip);
      if (!t || t.end < Date.now())
        attempts.set(ip, { end: Date.now() + 60000, n: 1 });
      else check(++t.n <= 30, "Too many attempts. Try again in one minute.");
    }
    db.exec("begin immediate");
    const state = JSON.parse(db.prepare("select data from state").get().data);
    const out = api(
      state,
      b,
      req.headers.cookie?.match(/(?:^|; )sid=([a-f0-9]+)/)?.[1],
      res,
    );
    if (
      !["view", "file", "availability", "stockSerials", "session"].includes(
        b.action,
      )
    )
      save(state);
    db.exec("commit");
    if (out.data) {
      res.setHeader("Content-Type", out.type);
      return res.end(out.data);
    }
    res.end(JSON.stringify(out));
  } catch (e) {
    if (db.isTransaction) db.exec("rollback");
    res.statusCode = 400;
    res.end(
      JSON.stringify({ error: e.name === "Error" ? e.message : "Check the information you entered." }),
    );
  }
}).listen(process.env.PORT || 3000, "127.0.0.1");
