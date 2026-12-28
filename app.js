const $ = (s) => document.querySelector(s),
  main = $("main"),
  modal = $("dialog"),
  paper = $("article");
let data,
  u,
  page = "Dashboard",
  auth = "login",
  formAction,
  record,
  filters = {},
  report = "Daily Work";
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const date = (v) =>
  new Date(v || Date.now()).toLocaleDateString("sv-SE", {
    timeZone: "Asia/Dhaka",
  });
const time = (v) =>
  new Date(v || Date.now()).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" });
const roles = [
  "Network Engineer",
  "Manager",
  "GM",
  "Procurement",
  "Store Officer",
  "NMSS",
  "Admin",
];
const title = (k) =>
  ({
    receivedBy: "Received By",
    sent: "Dispatched",
    corrections: "Stock entry history",
    issue: "Report an issue",
    receive: "Receive equipment",
    work: "Daily work entry",
    review: "Review requisition",
    stock: "Stock entry",
    correct: "Edit stock entry",
    profile: "Update profile",
    assign: "Assign a reviewer",
    requestedStation: "Requested station",
    receiverId: "Designated receiver (NMSS)",
    receiverName: "Assigned NMSS",
    assignReceiver: "Assign NMSS",
    serial: "Serial Number",
    entryDate: "Entry date",
    assignedTo: "Assigned to",
    forwardedTo: "Forwarded to",
    qty: "Quantity",
    serials: "Serial Number",
    id: "Reference",
    off: "Days off (e.g., Fri Sat)",
    card: "ID card number",
    confirm: "Confirm password",
    current: "Current password",
    at: "Recorded (Dhaka)",
    actor: "Recorded by",
    file: "Attachment",
    start: "Start",
    end: "End",
    note: "Remarks",
    req: "Requisition",
    available: "Available",
  })[k] || k[0].toUpperCase() + k.slice(1);
const btn = (label, a, id = "", cls = "") =>
  '<button type="button" class="' +
  cls +
  '" data-a="' +
  a +
  '" data-id="' +
  esc(id) +
  '">' +
  esc(label) +
  "</button>";
const box = (h, v) => '<div class="box"><h3>' + esc(h) + "</h3>" + v + "</div>";
function field(
  k,
  t = "text",
  v = "",
  optional = false,
  label = title(k),
  allowDraft = false,
) {
  const placeholder =
    optional && ["serials", "requestedSerials"].includes(k)
      ? ' placeholder="Paste up to 100 serial numbers for the same model, brand and type. Separate with commas or new lines."'
      : "";
  const attr =
    ' name="' +
    k +
    '" ' +
    (optional || allowDraft ? "" : "required") +
    placeholder;
  return (
    "<label>" +
    esc(label) +
    (Array.isArray(t)
      ? "<select" +
        attr +
        ">" +
        (optional ? '<option value="">—</option>' : "") +
        t
          .map((o) => {
            const [key, name] = Array.isArray(o) ? o : [o, o];
            return (
              '<option value="' +
              esc(key) +
              '" ' +
              (String(key) === String(v) ? "selected" : "") +
              ">" +
              esc(name) +
              "</option>"
            );
          })
          .join("") +
        "</select>"
      : t === "area"
        ? "<textarea" + attr + ">" + esc(v) + "</textarea>"
        : "<input" +
          attr +
          ' type="' +
          t +
          '" value="' +
          esc(v) +
          '" ' +
          (t === "password"
            ? 'minlength="8"'
            : t === "number"
              ? 'min="1"'
              : "") +
          ">") +
    "</label>"
  );
}
const f = field,
  row = (...a) => '<div class="row">' + a.join("") + "</div>",
  upload = (photo = false, required = false) =>
    f(
      "file",
      "file",
      "",
      !required,
      photo
        ? "Profile photo · JPG or PNG, 1 MB"
        : "Attachment · PDF, JPG or PNG, 5 MB",
    );
const form = (a, html, label) =>
  '<form data-action="' +
  a +
  '">' +
  html +
  "<button>" +
  esc(label) +
  "</button></form>";
const brand =
  '<div class="brand"><img src="/bdren.png" alt=""> BdREN CampusOps</div>';
async function api(b) {
  const r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(b),
  });
  if (!r.ok) throw Error((await r.json()).error);
  return b.action === "file" ? r.blob() : r.json();
}
const people = () => data.supervisors.map((x) => [x.id, x.name]);
function suggest(name, label, options, value = "") {
  return (
    "<label>" +
    label +
    '<input required name="' +
    name +
    '" list="' +
    name +
    '-choices" value="' +
    esc(value) +
    '" placeholder="Type a name or select from the list"><datalist id="' +
    name +
    '-choices">' +
    options.map((v) => '<option value="' + esc(v) + '"></option>').join("") +
    "</datalist></label>"
  );
}
function login() {
  const register = auth === "register",
    forgot = auth === "forgot";
  const dots = [
    [30, 163],
    [110, 95],
    [175, 155],
    [253, 76],
    [339, 123],
    [436, 38],
    [495, 140],
    [585, 80],
    [391, 189],
    [210, 213],
    [80, 208],
  ];
  main.innerHTML =
    '<div class="login"><div class="hero">' +
    brand +
    '<div><div class="eyebrow">OPERATIONS PORTAL</div><h1>BdREN CampusOps</h1><p>Track inventory, coordinate deliveries, and log your daily work.</p></div><svg viewBox="0 0 620 240">' +
    dots
      .map(([x, y], i) =>
        dots
          .slice(i + 1)
          .map(([a, b]) =>
            Math.hypot(x - a, y - b) < 193
              ? '<path d="M' +
                x +
                " " +
                y +
                "L" +
                a +
                " " +
                b +
                '" stroke="#57cddd" opacity=".48"/>'
              : "",
          )
          .join(""),
      )
      .join("") +
    dots
      .map(
        ([x, y], i) =>
          '<g transform="translate(' +
          x +
          " " +
          y +
          ')"><circle r="' +
          (i % 3 ? 12 : 23) +
          '" fill="#3ee0ce" opacity=".18"/><circle r="' +
          (i % 3 ? 4 : 8) +
          '" fill="#74f4da"/></g>',
      )
      .join("") +
    '</svg><small>Bangladesh Research and Education Network</small></div><div class="auth"><div class="eyebrow">BdREN CampusOps</div><h1>' +
    (register
      ? "Request access"
      : forgot
        ? "Forgot password?"
        : "Welcome back") +
    "</h1><p>" +
    (register
      ? "An administrator must approve your account before you can sign in."
      : forgot
        ? "Enter your username and email to request a password reset."
        : "Sign in with your username and password.") +
    "</p>" +
    form(
      auth,
      (register
        ? f("name", "text", "", false, "Full name") +
          row(f("designation"), f("phone")) +
          upload(true) +
          f("card", "text", "", true) +
          suggest(
            "requestedStation",
            "Station / workstation",
            data.stationNames || [],
          ) +
          f("supervisor", people(), "", true)
        : "") +
        f("username") +
        (register || forgot ? f("email", "email") : "") +
        (forgot ? "" : f("password", "password")) +
        (register ? f("confirm", "password") : ""),
      register
        ? "Submit registration"
        : forgot
          ? "Request reset"
          : "Sign in  →",
    ) +
    (register || forgot
      ? btn("Back to sign in", "auth", "login", "link")
      : btn("Forgot password?", "auth", "forgot", "link") +
        "<hr><footer>New to BdREN CampusOps? " +
        btn("Create account", "auth", "register", "link") +
        "</footer>") +
    "</div></div>";
}
const linkFile = (id, label = "View file") =>
  id ? btn(label, "file", id) : "";
function modelLabel(key, short = false) {
  const item = data.models.find((m) => m.model === key);
  if (!item) return key;
  const name = item.modelName || item.model;
  return short ? name : [name, item.brand, item.type].join(" · ");
}
// Preserve stored values and filter keys while showing readable labels.
function displayTerm(value) {
  switch (value) {
    case "Over Duty": return "Overtime";
    case "Duty Time": return "Regular hours";
    case "Off Day": return "Day off";
    case "Used-good": return "Used (good condition)";
    case "Awaiting NMSS verification": return "Awaiting NMSS receipt";
    case "Partially verified": return "Partially received";
    default: return value;
  }
}
function cellValue(x, k, cols) {
  if (k === "condition" || k === "status" || (k === "type" && x.start))
    return displayTerm(x[k]);
  if (k === "at") return time(x[k]);
  if (k === "start" || k === "end") return clock12(x[k]);
  if (k === "model") return modelLabel(x.model, cols.includes("brand"));
  return x[k];
}
const table = (rows, cols, actions, renderCell) =>
  rows.length
    ? "<table><thead><tr>" +
      cols.map((k) => "<th>" + esc(title(k)) + "</th>").join("") +
      (actions ? "<th>Actions</th>" : "") +
      "</tr></thead><tbody>" +
      rows
        .map(
          (x) =>
            "<tr>" +
            cols
              .map(
                (k) =>
                  "<td>" +
                  (renderCell?.(x, k) ?? esc(cellValue(x, k, cols))) +
                  "</td>",
              )
              .join("") +
            (actions ? "<td>" + actions(x) + "</td>" : "") +
            "</tr>",
        )
        .join("") +
      "</tbody></table>"
    : "<p>No records to display.</p>";
const reqStatus = (x) =>
  roles.slice(1, 4).includes(x.status) ? "Pending " + x.status : displayTerm(x.status);
const requestRows = () =>
  data.requests.map((x) => ({
    ...x,
    reference: "RQ-" + x.id,
    status: reqStatus(x),
    items: x.lines
      .map((l) => modelLabel(l.model) + " · " + l.sent + "/" + l.qty + " sent")
      .join("\n"),
  }));
const deliveries = () =>
  data.deliveries.map((x) => ({
    ...x,
    receivedBy: [
      ...new Set(
        data.challans.filter((y) => y.delivery === x.id).map((y) => y.actor),
      ),
    ].join(", "),
    pending: x.qty - x.received,
    status:
      x.qty === x.received ? "Dispatched and received" : "Awaiting NMSS receipt",
  }));
const challans = () =>
  data.challans.map((x) => ({
    ...x,
    receivedBy: x.actor,
    status: x.signed ? "Signed challan received" : "Signed challan pending",
  }));
const dhakaMinute = () =>
  new Date()
    .toLocaleString("sv-SE", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
    .replace(" ", "T");
function clock12(value) {
  if (typeof value !== "string") return value;
  return value.replace(
    /^(?:(\d{4}-\d{2}-\d{2})[T ])?(\d{2}):(\d{2})$/,
    (_, day, h, m) =>
      (day ? day + " " : "") +
      (+h % 12 || 12) +
      ":" +
      m +
      (+h < 12 ? " AM" : " PM"),
  );
}
function workTimeField(key, value) {
  const label = key === "start" ? "Start Time" : "End Time";
  const h = Number(value.slice(11, 13));
  const options = (count, base, selected) =>
    Array.from(
      { length: count },
      (_, i) =>
        "<option " +
        (i + base === selected ? "selected" : "") +
        ">" +
        String(i + base).padStart(2, "0") +
        "</option>",
    ).join("");
  return (
    '<fieldset class="clockInput"><legend>' +
    label +
    '</legend><input type="hidden" name="' +
    key +
    '"><div id="' +
    key +
    'Parts">' +
    '<input aria-label="' +
    label +
    ' date" required type="date" value="' +
    (value.slice(0, 10) || date()) +
    '">' +
    '<div class="clockParts"><select required aria-label="' +
    label +
    ' hour"><option value="">HH</option>' +
    options(12, 1, value ? h % 12 || 12 : null) +
    '</select><select required aria-label="' +
    label +
    ' minute">' +
    options(60, 0, Number(value.slice(14, 16))) +
    '</select><select aria-label="' +
    label +
    ' AM or PM"><option>AM</option><option ' +
    (h >= 12 ? "selected" : "") +
    ">PM</option></select></div></div>" +
    (key === "end" ? '<span id="workContinue" hidden>Continue</span>' : "") +
    "</fieldset>"
  );
}
function readClock(key, disabled) {
  const parts = $("#" + key + "Parts");
  parts.hidden = disabled;
  const controls = parts.querySelectorAll("input,select");
  for (const field of controls) field.disabled = disabled;
  const [day, hour, minute, period] = controls;
  if (disabled || !day.value || !hour.value) return "";
  const h = (Number(hour.value) % 12) + (period.value === "PM" ? 12 : 0);
  return day.value + "T" + String(h).padStart(2, "0") + ":" + minute.value;
}
function durationText(ms, seconds = false) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const two = (n) => String(n).padStart(2, "0");
  return (
    Math.floor(total / 3600) +
    " h " +
    two(Math.floor(total / 60) % 60) +
    " min" +
    (seconds ? " " + two(total % 60) + " s" : "")
  );
}
const dhakaMs = (value) => Date.parse(value.replace(" ", "T") + "+06:00");
function workDuration(start, end, finishedAt) {
  if (!end) return "—";
  if (start === end && !finishedAt) return "< 1 min";
  return durationText(
    (finishedAt ? Date.parse(finishedAt) : dhakaMs(end)) - dhakaMs(start),
    !!finishedAt,
  );
}
function elapsed(startMs) {
  return durationText(Date.now() - startMs, true);
}
function tickDurations() {
  if (document.hidden) return;
  for (const timer of main.querySelectorAll("[data-work-start]"))
    timer.textContent = elapsed(Number(timer.dataset.workStart));
}
setInterval(tickDurations, 1000);
document.addEventListener("visibilitychange", tickDurations);
const work = () =>
  data.work
    .map((x) => ({
      ...x,
      duration:
        x.status === "Ongoing"
          ? elapsed(dhakaMs(x.start))
          : workDuration(x.start, x.end, x.finishedAt),
      start: x.start.replace("T", " "),
      end: x.end?.replace("T", " ") || "Continue",
    }))
    .sort(
      (a, b) =>
        Number(b.status === "Ongoing") - Number(a.status === "Ongoing") ||
        b.start.localeCompare(a.start) ||
        b.id - a.id,
    );
function setupWorkTimes(id) {
  const form = modal.querySelector('form[data-action="work"]');
  const { start, end, status } = form.elements;
  const clock = $("#dhakaClock"),
    out = $("#workDuration");
  const tick = () => {
    clock.textContent =
      "Dhaka, Bangladesh · " +
      new Date().toLocaleString("en-US", {
        timeZone: "Asia/Dhaka",
        hour12: true,
      });
  };
  tick();
  const timer = setInterval(tick, 1000);
  modal.addEventListener("close", () => clearInterval(timer), { once: true });
  function update() {
    const open = status.value === "Ongoing";
    end.disabled = open;
    start.value = readClock("start", false);
    end.value = readClock("end", open);
    $("#workContinue").hidden = !open;
    const a = start.value,
      b = open ? "" : end.value;
    const conflict =
      a &&
      (open || b) &&
      data.work.find(
        (x) =>
          x.owner === u.id &&
          x.id !== id &&
          (!b || x.start < b) &&
          (!x.end || x.end > a),
      );
    const error =
      a &&
      b &&
      b <= a &&
      !(
        a === b &&
        data.work.some((x) => x.id === id && x.start === a && x.end === b)
      )
        ? "End time must be after start time."
        : conflict
          ? "This time overlaps with " +
            conflict.title +
            " (" +
            clock12(conflict.start) +
            " – " +
            (clock12(conflict.end) || "Continue") +
            "). Edit the existing task or choose another time."
          : "";
    $("#startParts input").setCustomValidity(error);
    out.classList.toggle("invalid", !!error);
    out.textContent =
      error ||
      (open
        ? "Select Finish beside an ongoing task to record the current time in Dhaka."
        : a && b
          ? "Duration: " + workDuration(a, b)
          : "Enter the start and end times to see the duration.");
  }
  form.addEventListener("input", update);
  form.addEventListener("change", update);
  update();
}
const workCols = [
  "actor",
  "station",
  "type",
  "start",
  "end",
  "duration",
  "title",
  "description",
  "status",
  "warning",
];
const workCell = (x, k) =>
  k === "duration" && x.status === "Ongoing"
    ? '<span class="runningDuration" data-work-start="' +
      dhakaMs(x.start) +
      '">' +
      x.duration +
      "</span>"
    : k === "status" && x.owner === u.id && x.status === "Ongoing"
      ? '<div class="finishTask">Ongoing ' +
        btn("Finish", "finishWork", x.id, "primary") +
        "</div>"
      : undefined;
const workActs = (x) =>
  btn("History", "workInfo", x.id) +
  linkFile(x.file) +
  (u.id === x.owner ? btn("Edit", "work", x.id) : "");
const documentsFor = (x) =>
  linkFile(x.file) +
  (x.attachments || []).map((doc) => linkFile(doc.file, doc.name)).join("");
function receiverField(station, selected = "", optional = false) {
  const people = data.receivers.filter(
    (x) => x.station.toLowerCase() === station?.trim().toLowerCase(),
  );
  return (
    f(
      "receiverId",
      [
        [
          "",
          !station
            ? "Choose a destination first"
            : people.length
              ? "Select an NMSS receiver"
              : "No active NMSS accounts at this station",
        ],
        ...people.map((x) => [x.id, x.name + " · " + x.username]),
      ],
      selected,
      false,
      "Designated receiver (NMSS)",
      optional,
    ) +
    (station && !people.length
      ? "<small>Ask an administrator to activate an NMSS account at this university or station.</small>"
      : "")
  );
}
function needsReceiver(x) {
  return (
    (x.status.startsWith("Pending ") ||
      data.deliveries.some((d) => d.req === x.id && d.received < d.qty)) &&
    !data.receivers.some(
      (p) => p.id === x.receiverId && p.station === x.station,
    )
  );
}
function approverField(role, owner, optional = false, preview = false) {
  const choices = data.approvers
    .filter((x) => x.role === role && x.id !== owner)
    .sort((a, b) => a.name.localeCompare(b.name));
  const label = role === "Procurement" ? "Procurement officer" : role;
  const group = preview ? "preview" + role : "approver";
  return (
    '<fieldset class="managerChoices"><legend>Send to ' +
    label +
    " (" +
    choices.length +
    ")</legend>" +
    (choices.length
      ? "<small>Select one " +
        label +
        " for this requisition.</small>" +
        choices
          .map(
            (x) =>
              '<label><input type="radio" name="' +
              group +
              '" value="' +
              x.id +
              '" ' +
              (optional || preview ? "" : "required") +
              "><span>" +
              esc(x.name + " · " + x.station + " (@" + x.username + ")") +
              "</span></label>",
          )
          .join("")
      : "<small>No eligible " +
        label +
        " is available. Ask an administrator to activate an account with this role.</small>") +
    "</fieldset>"
  );
}
function previewApprovals() {
  modal.innerHTML =
    "<h2>Approval lists</h2><p>Preview only. Selecting names here does not send or approve a requisition. When you submit a requisition, your own name is excluded.</p>" +
    ["Manager", "GM", "Procurement"]
      .map((role, i) =>
        box(
          ["Requester", "Manager", "GM"][i] + " → " + role,
          approverField(role, null, true, true),
        ),
      )
      .join("") +
    '<footer class="dialogActions">' +
    btn("Close", "close") +
    "</footer>";
  modal.showModal();
}
const needsAssignment = (x) =>
  x.status.startsWith("Pending ") &&
  !data.approvers.some(
    (p) =>
      p.id === x.approver &&
      "Pending " + p.role === x.status &&
      p.id !== x.owner,
  );
function signatureImage(id) {
  return id
    ? '<img class="signature" alt="Signature" data-signature="' + esc(id) + '">'
    : "<small>Signature not recorded</small>";
}
function signatureField() {
  return (
    '<div class="signField">' +
    (u.signature ? signatureImage(u.signature) : "") +
    "<label>" +
    (u.signature
      ? "Replace saved signature (optional)"
      : "Signature · required to submit") +
    '<input type="file" name="signature" accept="image/jpeg,image/png"></label><small>JPG or PNG, 1 MB maximum. Your saved signature is applied to the documents you submit.</small></div>'
  );
}
async function loadSignatures(root) {
  const cache = new Map();
  await Promise.all(
    [...root.querySelectorAll("[data-signature]")].map(async (img) => {
      const id = img.dataset.signature;
      if (!cache.has(id)) cache.set(id, api({ action: "file", id }));
      const url = URL.createObjectURL(await cache.get(id));
      try {
        img.src = url;
        await img.decode();
      } finally {
        URL.revokeObjectURL(url);
      }
    }),
  );
}
async function printDocument() {
  await loadSignatures(paper);
  await Promise.all(
    [...paper.querySelectorAll("img")].map((img) => img.decode()),
  );
  window.print();
}
function requisitionSheet(r) {
  const people = [
    { actor: r.actor, role: r.designation, at: r.at, signature: r.signature },
    ...r.decisions.filter((v) => v.decision === "Approve"),
  ];
  return (
    '<div class="reqSheet">' +
    brand +
    "<h2>Equipment Requisition</h2><header><strong>RQ-" +
    r.id +
    "</strong>" +
    date(r.at) +
    "</header><p>From (BdREN): " +
    esc(r.from) +
    "<br>To: " +
    esc(r.station) +
    "<br>Designated receiver (NMSS): " +
    esc(r.receiverName || "Unassigned") +
    "</p><p><strong>Purpose</strong><br>" +
    esc(r.purpose) +
    "</p>" +
    table(r.lines, ["type", "brand", "model", "qty", "serials"]) +
    "<p>Remarks: " +
    esc(r.note || "—") +
    '</p><div class="signers">' +
    people
      .map(
        (person, i) =>
          "<div><strong>" +
          esc(i ? person.role : "Requested by") +
          "</strong>" +
          signatureImage(person.signature) +
          esc(person.actor) +
          "<small>" +
          esc(i ? "Approved" : person.role) +
          " · " +
          date(person.at) +
          "</small></div>",
      )
      .join("") +
    "</div></div>"
  );
}
function eventsFor(r, passes, docs) {
  return [
    ...r.decisions.map((x) => ({
      ...x,
      description:
        ({ Submit: "Submitted", Approve: "Approved", Return: "Returned", Reject: "Rejected" }[x.decision] || x.decision) +
        (x.forwardedTo ? " → " + x.forwardedTo : ""),
    })),
    ...passes.flatMap((x) =>
      x.issues.map((y) => ({ ...y, description: "Issue: " + y.note })),
    ),
    ...docs.flatMap((x) => [
      { ...x, description: "Received " + x.qty + " · CH-" + x.id },
      ...(x.upload
        ? [{ ...x.upload, description: "Signed CH-" + x.id + " submitted" }]
        : []),
    ]),
  ].sort((a, b) => b.at.localeCompare(a.at));
}
function deliveryHistory(r) {
  const docs = challans().filter((y) => y.req === r.id);
  const passes = deliveries().filter((y) => y.req === r.id);
  return box(
    "Activity",
    table(eventsFor(r, passes, docs), ["at", "actor", "description"]) +
      docs
        .map(
          (x) =>
            linkFile(x.devicePicture, "Device picture CH-" + x.id) +
            linkFile(x.signed, "Signed CH-" + x.id),
        )
        .join(""),
  );
}
function dashboardProgress(r, d, c) {
  const open = c.filter((x) => !x.signed);
  if (u.role === "NMSS")
    return (
      (open.length
        ? box(
            "Submit signed challan",
            open
              .map(
                (x) =>
                  "<p>CH-" +
                  x.id +
                  " · " +
                  esc(modelLabel(x.model)) +
                  " " +
                  challanActs(x) +
                  "</p>",
              )
              .join(""),
          )
        : "") +
      box(
        "Deliveries",
        table(
          d.slice().reverse(),
          ["model", "qty", "received", "pending", "receivedBy", "status"],
          deliveryActs,
        ),
      )
    );
  const rows = r
    .map((x) => {
      const docs = c.filter((y) => y.req === x.id),
        passes = d.filter((y) => y.req === x.id);
      const event = eventsFor(x, passes, docs)[0];
      return {
        ...x,
        latest: event?.at || x.at,
        route: [x.from, x.station].join(" → "),
        assignedTo:
          x.assignedTo ||
          (passes.some((y) => y.pending) || docs.some((y) => !y.signed)
            ? (x.receiverName ||
                docs.at(-1)?.actor ||
                "Awaiting NMSS assignment") +
              " · " +
              x.station
            : ["Draft", "Returned"].includes(x.status)
              ? x.actor
              : "—"),
        progress: event
          ? time(event.at) + " · " + event.actor + " · " + event.description
          : x.status,
        receivedBy: [...new Set(docs.map((y) => y.actor))].join(", ") || "—",
      };
    })
    .sort((a, b) => b.latest.localeCompare(a.latest));
  return box(
    "Requisition progress",
    "<small>Latest action per request · Refreshes every 30 seconds</small>" +
      table(
        rows,
        [
          "reference",
          "route",
          "status",
          "assignedTo",
          "progress",
          "receivedBy",
        ],
        reqActs,
      ),
  );
}

const reqActs = (x) =>
  btn("Details", "info", x.id) +
  btn("Requisition form", "reqPrint", x.id) +
  documentsFor(x) +
  (u.canRequest &&
  x.owner === u.id &&
  ["Draft", "Returned", "Ready for Dispatch"].includes(x.status)
    ? btn(x.status === "Draft" ? "Edit draft" : "Revise", "request", x.id)
    : "") +
  (u.role === "Admin" && !x.lines.some((l) => l.sent || l.gateId)
    ? btn("Delete", "deleteRequest", x.id, "danger")
    : "") +
  (u.role === "Admin" && needsReceiver(x)
    ? btn("Assign NMSS", "assignReceiver", x.id)
    : "") +
  (u.role === "Admin" && needsAssignment(x)
    ? btn("Assign " + x.status.slice(8), "assign", x.id)
    : "") +
  (x.approver === u.id && x.owner !== u.id && x.status === "Pending " + u.role
    ? btn("Review", "review", x.id)
    : "") +
  data.deliveries
    .filter((d) => d.req === x.id)
    .map((d) => btn("Gate Pass GP-" + d.id, "gate", d.id))
    .join("");
const deliveryActs = (x) =>
  (u.role === "NMSS"
    ? ""
    : btn("Gate Pass", "gate", x.id) + btn("RQ-" + x.req, "info", x.req)) +
  btn("Issues (" + x.issues.length + ")", "issues", x.id) +
  (u.role === "NMSS"
    ? btn("Report issue", "issue", x.id) +
      (x.pending ? btn("Receive", "receive", x.id) : "")
    : "");
const challanActs = (x) =>
  btn("Print / PDF", "print", x.id) +
  (u.role === "NMSS" ? "" : btn("RQ-" + x.req, "info", x.req)) +
  linkFile(x.devicePicture, "Device picture") +
  linkFile(x.signed, "Signed copy") +
  (!x.signed && u.role === "NMSS"
    ? btn("Submit signed challan", "sign", x.id, "primary")
    : "");
async function refresh() {
  data = await api({ action: "view" });
  u = data.me;
  render();
}
function showTypeStock(name) {
  const models = data.models.filter(
    (m) =>
      m.type.trim().replace(/\s+/g, " ").toLowerCase() === name.toLowerCase(),
  );
  const byKey = new Map(models.map((m) => [m.model, m]));
  const rows = data.locationStock
    .filter((x) => byKey.has(x.model))
    .map((x) => ({
      ...x,
      brand: byKey.get(x.model).brand,
      balance: x.balance ?? "—",
    }));
  const total = data.stock
    .filter((x) => byKey.has(x.model))
    .reduce((n, x) => n + x.balance, 0);
  const locations = [...new Set(rows.map((x) => x.location))].sort((a, b) =>
    a.localeCompare(b),
  );
  modal.innerHTML =
    '<div class="typeStock"><h2>' +
    esc(name) +
    " · Stock details</h2><p>Total balance: " +
    total +
    "</p>" +
    locations
      .map((location) => {
        const entries = rows
          .filter((x) => x.location === location)
          .sort(
            (a, b) =>
              a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model),
          );
        const subtotal = entries.some((x) => x.balance === "—")
          ? ""
          : " · " + entries.reduce((n, x) => n + x.balance, 0) + " units";
        return (
          "<h3>" +
          esc(location + subtotal) +
          "</h3>" +
          table(
            entries,
            ["brand", "model", "balance", "available", "faulty"],
            null,
            (entry, key) => {
              if (!["balance", "available", "faulty"].includes(key)) return;
              return btn(
                entry[key],
                "stockSerials",
                JSON.stringify([entry.location, entry.model, key]),
                "stockNumber",
              );
            },
          )
        );
      })
      .join("") +
    (rows.some((x) => x.balance === "—")
      ? "<p>— Older receipts have no recorded source location.</p>"
      : "") +
    '</div><footer class="dialogActions">' +
    btn("Close", "close") +
    "</footer>";
  modal.showModal();
}
async function showStockSerials(id) {
  const [location, model, key] = JSON.parse(id);
  const item = data.models.find((x) => x.model === model);
  const { records } = await api({ action: "stockSerials", location, model });
  if (!modal.open) return;
  const selected = data.locationStock.find(
    (x) => x.model === model && x.location === location,
  );
  modal.innerHTML =
    '<div class="typeStock"><h2>Serial numbers</h2><p>' +
    esc(modelLabel(model)) +
    " · " +
    esc(location) +
    '</p><div class="row">' +
    f("serialSearch", "search", "", true, "Search serial numbers") +
    f(
      "scope",
      [
        ["all", "All recorded"],
        ["balance", "Balance"],
        ["available", "Unreserved serials"],
        ["faulty", "Faulty"],
        ["received", "Received"],
      ],
      key,
      false,
      "Show",
    ) +
    '</div><p id="serialSummary" aria-live="polite"></p><div id="serialResults"></div></div><footer class="dialogActions">' +
    btn("Close", "close") +
    btn(
      "Back to stock details",
      "typeStock",
      item.type.trim().replace(/\s+/g, " "),
    ) +
    "</footer>";
  const search = modal.querySelector('[name="serialSearch"]'),
    scope = modal.querySelector('[name="scope"]');
  function filter() {
    const query = search.value.trim().toUpperCase();
    const list = records.filter(
      (x) =>
        ({
          all: true,
          balance: ["In stock", "Reserved"].includes(x.status),
          available: x.status === "In stock",
          faulty: x.status === "Faulty",
          received: x.status === "Received",
        })[scope.value],
    );
    const results = list.filter((x) => x.serial.toUpperCase().includes(query));
    const count = selected[scope.value];
    const note =
      scope.value === "available" && count < list.length
        ? " Some reserved units have no assigned serial number. Available units: " +
          count +
          "."
        : count > list.length
          ? " " + (count - list.length) + (count - list.length === 1 ? " unit has no recorded serial number." : " units have no recorded serial numbers.")
          : "";
    $("#serialSummary").textContent =
      results.length + " of " + list.length + (list.length === 1 ? " serial number." : " serial numbers.") + note;
    $("#serialResults").innerHTML = results.length
      ? table(results, ["serial", "entryDate", "condition", "status"])
      : query
        ? "No matching serial numbers."
        : "No serial numbers recorded for this selection.";
  }
  search.oninput = scope.onchange = filter;
  filter();
  modal.scrollTop = 0;
  search.focus();
}
function typeBalances() {
  const totals = new Map();
  const balances = new Map(
    data.stock.map((item) => [item.model, item.balance]),
  );
  const entered = new Set(data.entries.map((entry) => entry.model));
  for (const model of data.models) {
    if (!entered.has(model.model)) continue;
    const name = model.type.trim().replace(/\s+/g, " ");
    const key = name.toLowerCase();
    const group = totals.get(key) || { name, total: 0 };
    group.total += balances.get(model.model) || 0;
    totals.set(key, group);
  }
  if (!totals.size) return "";
  return box(
    "Balance by equipment type",
    '<div class="grid">' +
      [...totals.values()]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(
          ({ name, total }) =>
            '<button type="button" data-a="typeStock" data-id="' +
            esc(name) +
            '">' +
            esc(name) +
            "<strong>" +
            total +
            "</strong></button>",
        )
        .join("") +
      "</div>",
  );
}
function render() {
  if (!u) {
    paper.innerHTML = "";
    modal.innerHTML = "";
    return login();
  }
  const admin = u.role === "Admin",
    store = admin || u.role === "Store Officer" || u.canStock,
    review = roles.slice(1, 4).includes(u.role),
    canRequest = u.canRequest;
  const nav = [
    "Dashboard",
    store && "Store Inventory",
    u.role !== "NMSS" && "Requisitions",
    (review || admin) && "Approvals",
    "Deliveries",
    "Challans",
    "Daily Work",
    "Reports",
    "Our Team",
    admin && "Workflow Overview",
    admin && "Administration",
    "My Profile",
  ].filter(Boolean);
  const r = requestRows(),
    d = deliveries(),
    c = challans(),
    w = work();
  const pending = r.filter((x) =>
    admin
      ? x.status.startsWith("Pending ")
      : x.approver === u.id && x.status === "Pending " + u.role,
  );
  const cards = [
    ...(store
      ? ["balance", "available"].map((k) => [
          title(k),
          data.stock.reduce((n, x) => n + x[k], 0),
          "Store Inventory",
        ])
      : []),
    ...(review || admin
      ? [["Pending approvals", pending.length, "Approvals"]]
      : []),
    [
      "Pending NMSS receipt",
      d.filter((x) => x.pending).length,
      "Deliveries",
      "pending",
    ],
    [
      "Awaiting signature",
      c.filter((x) => !x.signed).length,
      "Challans",
      "pending",
    ],
    ["Challans received", c.filter((x) => x.signed).length, "Challans", "done"],
    [
      "Work entries today",
      w.filter((x) => x.date === date()).length,
      "Daily Work",
      "today",
    ],
  ];
  const add = (t, a) => btn("+ " + t, a, "", "primary");
  let html = "";
  if (!nav.includes(page)) page = "Dashboard";
  switch (page) {
    case "Dashboard":
      html =
        (store ? typeBalances() : "") +
        '<div class="grid">' +
        cards
          .map(
            ([t, n, p, q]) =>
              '<button class="box" data-a="nav" data-id="' +
              p +
              "|" +
              (q || "") +
              '">' +
              t +
              "<strong>" +
              n +
              "</strong></button>",
          )
          .join("") +
        "</div>" +
        dashboardProgress(r, d, c) +
        box(
          "Recent work",
          add("Log work", "work") +
            table(
              w.slice(0, 5),
              ["date", "actor", "title", "duration", "status"],
              workActs,
              workCell,
            ),
        );
      break;
    case "Store Inventory":
      html =
        (u.canStock ? add("Stock entry", "stock") : "") +
        box(
          "Stock balance",
          "<p>Final approval reserves the requested units and reduces available stock. When NMSS receives the devices, both the reserved quantity and the stock balance decrease.</p>" +
            table(data.stock, [
              "model",
              "balance",
              "reserved",
              "available",
              "faulty",
            ]),
        ) +
        box(
          "Stock entries and adjustments",
          searchBar("Search by model, brand, type, serial number, or location") +
            '<div id="stockResults">' +
            stockLedger() +
            "</div>",
        ) +
        box(
          "Approved reservations",
          table(
            data.requests
              .filter((q) => q.reserved && q.lines.some((l) => l.sent < l.qty))
              .flatMap((q) =>
                q.lines
                  .filter((l) => l.sent < l.qty)
                  .map((l) => ({
                    ...l,
                    req: q.id,
                    station: q.station,
                    pending: l.qty - l.sent,
                  })),
              ),
            ["req", "station", "model", "pending"],
          ),
        ) +
        box(
          "Gate passes",
          table(d, ["at", "model", "station", "qty", "pending"], deliveryActs),
        ) +
        box(
          "Device assignments",
          table(c, ["at", "model", "station", "serials"], challanActs),
        );
      break;
    case "Requisitions":
    case "Approvals":
      html =
        (admin && page === "Approvals"
          ? btn("Preview approval lists", "previewApprovals")
          : "") +
        (page === "Requisitions" && canRequest
          ? add("Create Requisition", "request")
          : "") +
        box(
          page,
          table(
            page === "Approvals"
              ? pending
              : filters.ready
                ? r.filter((x) =>
                    ["Ready for Dispatch", "Partially Dispatched"].includes(
                      x.status,
                    ),
                  )
                : r,
            [
              "reference",
              "at",
              "actor",
              "station",
              "receiverName",
              "purpose",
              "items",
              "status",
              "assignedTo",
            ],
            reqActs,
          ),
        );
      break;
    case "Deliveries":
      html = box(
        u.role === "NMSS" ? "Incoming equipment" : "Gate passes and receipts",
        table(
          filters.pending ? d.filter((x) => x.pending) : d,
          [
            "id",
            "at",
            "station",
            "model",
            "qty",
            "received",
            "receivedBy",
            "pending",
            "status",
          ],
          deliveryActs,
        ),
      );
      break;
    case "Challans":
      html = box(
        "Product delivery challans",
        table(
          c.filter((x) =>
            filters.pending ? !x.signed : filters.done ? x.signed : true,
          ),
          [
            "id",
            "at",
            "station",
            "model",
            "qty",
            "serials",
            "receivedBy",
            "status",
          ],
          challanActs,
        ),
      );
      break;
    case "Daily Work":
      html =
        add("Log work", "work") +
        box(
          "Activity log",
          table(
            filters.today
              ? w.filter((x) => x.date === date() || x.status === "Ongoing")
              : w,
            workCols,
            workActs,
            workCell,
          ),
        );
      break;
    case "Our Team":
      html =
        searchBar("Search by name or station") +
        data.team
          .map(({ title, members }) =>
            box(
              title + " · " + members.length,
              '<div class="directory">' +
                members
                  .map(
                    ({ name, designation, station, photo, phone, email }) => {
                      const initials = name
                        .trim()
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((word) => word[0])
                        .join("")
                        .toUpperCase();
                      return (
                        '<div class="person"><span class="avatar" data-photo="' +
                        esc(photo) +
                        '">' +
                        esc(initials) +
                        "</span><div><strong>" +
                        esc(name) +
                        "</strong><small>" +
                        esc(designation) +
                        "</small><small>" +
                        esc(station) +
                        "</small><small>Phone: " +
                        esc(phone || "—") +
                        "</small><small>Email: " +
                        esc(email || "—") +
                        "</small></div></div>"
                      );
                    },
                  )
                  .join("") +
                "</div>",
            ),
          )
          .join("");
      break;
    case "My Profile":
      html = box(
        u.name,
        '<div id="photo"></div>' +
          table(
            [u],
            ["username", "designation", "phone", "email", "station", "role"],
          ) +
          table(u.schedule, ["date", "start", "end", "off"]) +
          btn("Update profile", "profile") +
          (u.signature ? linkFile(u.signature, "View my signature") : ""),
      );
      break;
    case "Administration":
      html =
        box(
          "Accounts",
          searchBar("Search by name, username or station") +
            '<div id="accountResults">' +
            table(
              data.users.map((x) => ({
                ...x,
                permissions:
                  [
                    (x.id === 1 || x.canRequest) && "Requisition",
                    (x.id === 1 || x.canStock) && "Stock entry",
                  ]
                    .filter(Boolean)
                    .join(", ") || "—",
                station:
                  x.station ||
                  (x.requestedStation
                    ? "Requested: " + x.requestedStation
                    : ""),
                status: x.reset
                  ? "Reset requested"
                  : x.active
                    ? "Active"
                    : "Inactive / Pending",
              })),
              [
                "actions",
                "name",
                "station",
                "username",
                "role",
                "permissions",
                "status",
                "email",
                "phone",
                "designation",
                "card",
                "photo",
              ],
              null,
              (x, key) => {
                if (key === "photo") return linkFile(x.photo, "Photo");
                if (key === "actions")
                  return x.id === u.id
                    ? "<small>Your account</small>"
                    : btn("Manage", "user", x.id) +
                        btn("Delete", "deleteUser", x.id, "danger");
              },
            ) +
            "</div>",
        ) +
        box(
          "Stations",
          add("Station", "station") + table(data.stations, ["name", "address"]),
        ) +
        box(
          "Catalogue",
          add("Model", "model") +
            table(data.models, ["type", "brand", "model"]),
        ) +
        box(
          "Audit log",
          table(data.audit.slice().reverse(), [
            "at",
            "actor",
            "action",
            "reference",
            "note",
          ]),
        );
      break;
    case "Workflow Overview":
      html = data.workflow.map((s, i) => box("0" + (i + 1), s)).join("");
      break;
    case "Reports":
      html = reports(store);
  }
  const accountQuery =
    page === "Administration" && $("#accountResults")
      ? main.querySelector('[name="query"]').value
      : "";
  main.innerHTML =
    "<aside>" +
    brand +
    nav.map((n) => btn(n, "nav", n, n === page ? "active" : "")).join("") +
    btn("Sign out", "logout") +
    "</aside><section><header><div><small>" +
    esc(u.station) +
    " / " +
    date() +
    "</small><h1>" +
    page +
    "</h1></div><div>" +
    esc(u.name) +
    "<small>" +
    esc(u.role) +
    "</small></div></header>" +
    (page !== "Reports" && Object.keys(filters).length
      ? btn("Show all", "nav", page)
      : "") +
    html +
    "</section>";
  if (accountQuery) {
    main.querySelector('[name="query"]').value = accountQuery;
    searchRows(accountQuery);
  }
  for (const avatar of document.querySelectorAll(".avatar[data-photo]")) {
    if (!avatar.dataset.photo) continue;
    api({ action: "file", id: avatar.dataset.photo })
      .then((blob) => {
        if (!avatar.isConnected) return;
        const img = new Image();
        img.alt = "";
        img.onload = () => {
          URL.revokeObjectURL(img.src);
          avatar.replaceChildren(img);
        };
        img.onerror = () => URL.revokeObjectURL(img.src);
        img.src = URL.createObjectURL(blob);
      })
      .catch(() => {}); // Keep initials when an image is unavailable.
  }
  if ($("#photo") && u.photo)
    api({ action: "file", id: u.photo }).then((blob) => {
      if ($("#photo"))
        $("#photo").innerHTML =
          '<img width="90" src="' + URL.createObjectURL(blob) + '">';
    });
}
const models = () => data.models.map((x) => x.model),
  stations = () => data.stations.map((x) => x.name);
let sources = [];
// Keep the catalogue key as the submitted model. Each key identifies one
// model, brand and type even when the visible model name is shared.
const modelGroup = (m) => JSON.stringify([m.modelName || m.model, m.brand]);
function updateLines(changed) {
  const form = modal.querySelector('form[data-action="request"]');
  if (!form) return;
  const source = sources.find((x) => x.location === form.elements.from.value);
  const available = new Map(
    (source?.items || []).filter((x) => x.available > 0).map((x) => [x.model, x]),
  );
  const catalogue = data.models.filter((m) => available.has(m.model));
  for (const row of form.querySelectorAll(".line")) {
    if (changed && changed.name !== "from" && !row.contains(changed)) continue;
    const group = row.querySelector('[name="equipmentModel"]'),
      type = row.querySelector('[name="model"]'),
      serial = row.querySelector("textarea"),
      qty = row.querySelector('[name="qty"]'),
      out = row.querySelector("output"),
      picker = row.querySelector(".serialPicker"),
      search = picker.querySelector('[type="search"]'),
      list = picker.querySelector(".serialOptions");
    const first = row.dataset.location === undefined;
    const locationChanged = row.dataset.location !== form.elements.from.value;
    if (locationChanged) {
      const previous = group.value || row.dataset.group;
      const groups = new Map(catalogue.map((m) => [
        modelGroup(m), [m.modelName || m.model, m.brand].filter(Boolean).join(" · "),
      ]));
      group.replaceChildren(new Option(groups.size ? "Select equipment model" : "No available stock", ""));
      for (const [key, label] of groups) group.add(new Option(label, key));
      group.value = groups.has(previous) ? previous : "";
      row.dataset.location = form.elements.from.value;
    }
    if (locationChanged || changed === group) {
      const previous = first ? row.dataset.model : type.value;
      const variants = catalogue.filter((m) => modelGroup(m) === group.value);
      type.replaceChildren(new Option("Select equipment type", ""));
      for (const m of variants) type.add(new Option(m.type, m.model));
      type.value = variants.some((m) => m.model === previous) ? previous : "";
    }
    const item = available.get(type.value);
    if (locationChanged || changed === group || changed === type) {
      if (!first) {
        serial.value = "";
        qty.value = "";
      }
      search.value = "";
      picker.open = false;
      list.replaceChildren();
      const fragment = document.createDocumentFragment();
      for (const id of item?.serials || []) {
        const option = document.createElement("label");
        const check = document.createElement("input");
        check.type = "checkbox";
        check.value = id;
        option.append(check, id);
        fragment.append(option);
      }
      list.append(fragment);
      picker.hidden = !item?.serials.length;
    }
    let ids = serial.value.toUpperCase().split(/[\s,]+/).filter(Boolean);
    const bulk = picker.querySelector('[data-a="selectSerials"]');
    const query = search.value.trim().toUpperCase();
    const limit = Math.min(100, item?.available || 0);
    const matches = (item?.serials || []).filter((id) => id.includes(query));
    const selected = new Set(ids);
    if (changed === bulk) {
      const matching = new Set(matches);
      if (matches.every((id) => selected.has(id)) || ids.length >= limit) {
        ids = ids.filter((id) => !matching.has(id));
        for (const id of matching) selected.delete(id);
      } else {
        for (const id of matches) {
          if (ids.length >= limit) break;
          if (!selected.has(id)) {
            ids.push(id);
            selected.add(id);
          }
        }
      }
      serial.value = ids.join(", ");
    } else if (changed?.type === "checkbox") {
      ids = ids.filter((id) => id !== changed.value);
      selected.delete(changed.value);
      if (changed.checked) {
        ids.push(changed.value);
        selected.add(changed.value);
      }
      serial.value = ids.join(", ");
    }
    const remaining = matches.filter((id) => !selected.has(id)).length;
    const room = Math.max(0, limit - ids.length);
    const clear = matches.length > remaining && (!remaining || !room);
    bulk.disabled = !matches.length || (!clear && !room);
    bulk.textContent = clear ? (query ? "Clear matches" : "Clear All")
      : remaining > room ? "Select up to " + limit
      : query ? "Select all matches" : "Select All";
    const checks = Array.from(list.querySelectorAll("input"));
    let picked = 0;
    for (const check of checks) {
      check.checked = selected.has(check.value);
      if (check.checked) picked++;
      check.disabled = !check.checked && !room;
      check.parentElement.hidden = !check.value.includes(query);
    }
    // Keep checked options together at the top and preserve keyboard focus.
    const ordered = checks.filter((x) => x.checked).concat(checks.filter((x) => !x.checked));
    if (ordered.some((x, i) => x !== checks[i])) {
      const focused = document.activeElement;
      list.replaceChildren(...ordered.map((x) => x.parentElement));
      if (list.contains(focused)) focused.focus({ preventScroll: true });
    }
    if (changed === search || changed === serial || changed === bulk || changed?.type === "checkbox")
      list.scrollTop = 0;
    picker.querySelector("summary").textContent =
      "Serial Number · " + picked + " selected / " + (item?.serials.length || 0) + " available";
    picker.querySelector("small").hidden = matches.length > 0;
    if (ids.length) qty.value = ids.length;
    else if (qty.readOnly) qty.value = "";
    qty.readOnly = !!ids.length;
    const valid = new Set(item?.serials);
    const invalid = ids.filter((id) => !valid.has(id));
    const error = !item ? "" :
      invalid.length ? "Not available: " + invalid.join(", ") :
      selected.size !== ids.length ? "Duplicate serial number" :
      ids.length > 100 ? "Maximum 100 serial numbers" :
      Number(qty.value) > item.available ? "Not available" : "";
    serial.setCustomValidity(error);
    out.textContent = item
      ? "Available stock: " + item.available + (error ? " · " + error : "")
      : group.value ? "Select an equipment type" : "Select an equipment model";
    out.classList.toggle("invalid", !!error);
  }
}
function line(l = {}) {
  const m = data.models.find((x) => x.model === l.model);
  return (
    '<div class="row line" data-model="' + esc(l.model) +
    '" data-group="' + esc(m ? modelGroup(m) : "") + '">' +
    f("equipmentModel", [], "", false, "Equipment model") +
    f("model", [], "", false, "Equipment type") +
    '<output aria-live="polite"></output>' +
    '<details class="serialPicker" hidden><summary></summary>' +
    '<input type="search" aria-label="Search serial numbers" placeholder="Search serial numbers">' +
    btn("Select All", "selectSerials") +
    '<div class="serialOptions"></div><small hidden>No matching serial numbers</small></details>' +
    f("requestedSerials", "area", l.serials?.join(", "), true, "Serial Number (optional) · paste or edit") +
    f("qty", "number", l.qty) +
    btn("Remove", "remove") +
    "</div>"
  );
}
const locationField = (value = "") =>
  suggest(
    "location",
    "Location",
    [...new Set(data.entries.map((entry) => entry.location))].sort((a, b) =>
      a.localeCompare(b),
    ),
    value,
  );
function selectTransferSerials(text, picks) {
  const requested = new Set(),
    duplicates = new Set(),
    unavailable = [];
  for (const serial of text
    .toUpperCase()
    .split(/[\s,;]+/)
    .filter(Boolean)) {
    if (requested.has(serial)) duplicates.add(serial);
    requested.add(serial);
  }
  for (const pick of picks) {
    const matched = requested.delete(pick.value.toUpperCase());
    pick.checked = matched && !pick.disabled;
    if (matched && pick.disabled) unavailable.push(pick.value);
  }
  return { missing: [...requested], unavailable, duplicates: [...duplicates] };
}
function openForm(a, id) {
  const r = data.requests.find((x) => x.id === id) || {},
    x = data.users.find((x) => x.id === id) || {},
    d = data.deliveries.find((x) => x.id === id) || {},
    w = data.work.find((x) => x.id === id) || {},
    s = x.schedule?.[0] || {};
  let h = "",
    label = "Save",
    details;
  const note = f("note", "area", "", true),
    qty = f("qty", "number");
  switch (a) {
    case "user":
      h =
        row(
          f("status", ["Active", "Inactive"], x.active ? "Active" : "Inactive"),
          f("role", roles, x.role),
        ) +
        '<fieldset class="permissions"><legend>Permissions</legend><label><input type="checkbox" name="canRequest" ' +
        (x.id === 1 || x.canRequest ? "checked" : "") +
        '> Create and revise requisitions</label><label><input type="checkbox" name="canStock" ' +
        (x.id === 1 || x.canStock ? "checked" : "") +
        "> Add stock entries</label><small>Only administrators can edit, transfer, or delete stock. NMSS staff receive devices and submit signed challans.</small></fieldset>" +
        (x.requestedStation
          ? "<p>Requested station: " + esc(x.requestedStation) + "</p>"
          : "") +
        suggest(
          "station",
          "Station / workstation",
          stations(),
          x.station || x.requestedStation,
        ) +
        f("address", "text", "", true, "Address (required for a new station)") +
        f(
          "supervisor",
          people().filter(([n]) => n !== id),
          x.supervisor || x.requested,
          true,
        ) +
        f("date", "date", s.date || date(), false, "Schedule effective from") +
        row(
          f("start", "time", s.start || "09:00"),
          f("end", "time", s.end || "17:00"),
        ) +
        f("off", "text", s.off ?? "Fri Sat", true) +
        f(
          "password",
          "password",
          "",
          true,
          "New password after identity verification (optional)",
        ) +
        table(x.schedule, ["date", "start", "end", "off"]);
      break;
    case "profile":
      h =
        f("phone", "tel", u.phone) +
        upload(true) +
        signatureField() +
        ["current", "password", "confirm"]
          .map((k) => f(k, "password", "", true, k === "password" ? "New password" : title(k)))
          .join("");
      break;
    case "model":
      h = f("type") + f("brand") + f("model");
      break;
    case "station":
      h =
        "<p>Use an existing name to update its address.</p>" +
        f("name") +
        f("address");
      break;
    case "corrections":
      details = data.entries.find((y) => y.id === id).history;
      break;
    case "transfer": {
      const entry = data.entries.find((y) => y.id === id);
      h =
        "<p>" +
        esc(modelLabel(entry.model) + " · From (BdREN): " + entry.location) +
        "</p>" +
        locationField("") +
        "<small>Choose or enter the destination store.</small>" +
        '<label>Paste serial numbers from Excel<textarea id="pasteSerials" placeholder="Paste a column or a range of cells here"></textarea></label>' +
        '<small>Pasting replaces your selection. Clear the box to start over or adjust the checkboxes below.</small><div id="pasteResult" role="status"></div>' +
        f("findSerial", "search", "", true, "Search serial numbers") +
        '<button type="button" id="transferAll">Select All</button>' +
        '<div class="pickSerials">' +
        entry.serials
          .map(
            (z) =>
              '<label><input type="checkbox" name="selected" value="' +
              esc(z) +
              '" ' +
              (entry.blocked.includes(z) ? "disabled" : "") +
              ">" +
              esc(z) +
              (entry.blocked.includes(z) ? " · Unavailable" : "") +
              "</label>",
          )
          .join("") +
        '</div><output id="moveCount" aria-live="polite"></output>' +
        f("note", "area", "", false, "Reason for transfer");
      label = "Transfer selected devices";
      break;
    }
    case "deleteUser":
      h =
        "<p><strong>" +
        esc(x.name) +
        "</strong> · " +
        esc(x.username) +
        "</p><p>This immediately signs the user out of all devices and removes the account. To return, they must register again and obtain approval from an administrator. Past work and transaction records remain.</p>" +
        f("note", "area", "", true, "Reason for deletion (optional)");
      label = "Confirm deletion";
      break;
    case "deleteRequest":
    case "deleteStock": {
      const entry = data.entries.find((y) => y.id === id);
      h =
        "<p>" +
        esc(
          a === "deleteRequest"
            ? "RQ-" + id + " · " + r.station + " · " + r.purpose
            : modelLabel(entry.model) +
                " · " +
                entry.location +
                " · " +
                entry.qty +
                " units",
        ) +
        "</p><p>This removes the record from active lists and keeps its audit history.</p>" +
        f("note", "area", "", false, "Reason for deletion");
      label = "Confirm deletion";
      break;
    }
    case "correct": {
      const entry = data.entries.find((y) => y.id === id);
      h =
        "<p>" +
        (entry.qty < 0
          ? "Reduction amount (positive units)"
          : "Changing the location moves all devices in this entry. Reserved and received units are protected.") +
        "</p>" +
        f(
          "model",
          data.models.map((m) => [m.model, modelLabel(m.model)]),
          entry.model,
        ) +
        locationField(entry.location) +
        f("qty", "number", Math.abs(entry.qty)) +
        (entry.qty > 0
          ? f(
              "serials",
              "area",
              entry.serials.join("\n"),
              true,
              "Serial Number",
            )
          : "") +
        f("note", "area", "", false, "Reason for correction");
      label = "Save correction";
      break;
    }
    case "stock":
      h =
        suggest("model", "Equipment model", [
          ...new Set(data.models.map((m) => m.modelName || m.model)),
        ]) +
        '<div id="modelDetails"><small>Stock is tracked separately for each model, equipment type and brand.</small>' +
        row(
          '<label>Equipment type<input name="type" required placeholder="Core Router, Distribution Switch, AS, AP…" list="deviceTypes"><datalist id="deviceTypes">' +
            [
              ...new Set([
                "Core Router",
                "Distribution Switch",
                "AS",
                "AP",
                ...data.models.map((m) => m.type),
              ]),
            ]
              .map((t) => '<option value="' + esc(t) + '"></option>')
              .join("") +
            "</datalist></label>",
          suggest("brand", "Brand", [
            ...new Set(data.models.map((m) => m.brand)),
          ]),
        ) +
        "</div>" +
        row(qty, f("condition", ["New", ["Used-good", "Used (good condition)"], "Faulty"])) +
        locationField() +
        f("date", "date", date(), false, "Entry date") +
        f("serials", "area", "", true, "Serial Number (optional)") +
        '<output id="serialCount" aria-live="polite"></output>' +
        note;
      break;
    case "request":
      label = "Send to Manager";
      h =
        "<p>" +
        esc(
          [u.name, u.designation || u.role, u.phone, date()]
            .filter(Boolean)
            .join(" · "),
        ) +
        "</p>" +
        '<div class="managerRecipient">' +
        approverField("Manager", u.id, true) +
        "</div>" +
        (u.phone
          ? ""
          : f(
              "phone",
              "tel",
              r.phone || "",
              false,
              "Phone number for the delivery challan",
            )) +
        f(
          "from",
          sources.length
            ? sources.map((x) => x.location)
            : [["", "No stock locations yet"]],
          r.from,
          false,
          "From (BdREN)",
        ) +
        suggest("station", "To · university / station", stations(), r.station) +
        '<div id="receiverChoice">' +
        receiverField(r.station, r.receiverId, true) +
        "</div>" +
        "<h3>Equipment</h3><small>Choose a model and equipment type from the selected store. Select serial numbers from the list or paste them below.</small>" +
        (!models().length
          ? "<p>Add a model under Administration → Catalogue before submitting.</p>"
          : "") +
        '<div id="lines">' +
        (r.lines || [{}]).map(line).join("") +
        "</div>" +
        btn("Add equipment line", "line") +
        f("purpose", "area", r.purpose) +
        f("note", "area", r.note, true) +
        signatureField() +
        documentsFor(r) +
        '<label>University emails, request letters, and supporting files<input type="file" name="docs" multiple accept=".pdf,.jpg,.jpeg,.png"></label><small>PDF, JPG or PNG · up to 10 files, 5 MB total per save. Existing attachments are retained.</small>';
      break;
    case "assignReceiver":
      label = "Assign NMSS";
      h = esc("RQ-" + r.id + " · " + r.station) + receiverField(r.station);
      break;
    case "assign":
      label = "Assign reviewer";
      h =
        esc("RQ-" + r.id + " · " + r.station) +
        approverField(r.status, r.owner);
      break;
    case "review":
      label = "Submit";
      h =
        requisitionSheet(r) +
        btn("Print requisition / PDF", "reqPrint", r.id) +
        signatureField() +
        documentsFor(r) +
        f("decision", ["Approve", "Return", "Reject"]) +
        '<div id="nextReviewer">' +
        (u.role === "Procurement"
          ? r.lines
              .filter((l) => !l.serials?.length)
              .map((l) =>
                f(
                  "gateSerials",
                  "area",
                  "",
                  false,
                  modelLabel(l.model) + " · " + l.qty + " Gate Pass serials",
                ),
              )
              .join("") +
            "<small>Approval generates a gate pass for each equipment line. The assigned NMSS receiver will see the delivery.</small>"
          : approverField(
              u.role === "Manager" ? "GM" : "Procurement",
              r.owner,
            )) +
        "</div>" +
        note;
      break;
    case "receive": {
      h =
        esc(
          "Delivery " +
            d.id +
            " · " +
            d.station +
            " · " +
            (d.qty - d.received) +
            " pending",
        ) +
        (d.gate
          ? f(
              "deviceType",
              [["", "Select type"], ...new Set(data.models.map((m) => m.type))],
              "",
              false,
              "Equipment type",
            ) +
            f(
              "deviceModel",
              [
                ["", "Select model"],
                ...data.models.map((m) => [m.model, modelLabel(m.model)]),
              ],
              "",
              false,
              "Equipment model",
            )
          : "") +
        '<label>Device Picture · Upload a photo of the device or its box (JPG or PNG, up to 5 MB).<input required type="file" name="file" accept="image/png,image/jpeg"></label>' +
        f(
          "serials",
          "area",
          "",
          false,
          "Serial numbers · paste from Excel or type one per line",
        ) +
        '<output id="matchStatus" aria-live="polite"></output>' +
        note;
      label = "Receive & print challan";
      break;
    }
    case "issue":
      h = f("note", "area", "", false, "Describe the mismatch or damage");
      break;
    case "sign":
      h =
        "<p>Upload the copy signed by the university for CH-" +
        id +
        ".</p>" +
        upload(false, true);
      label = "Submit signed challan";
      break;
    case "work":
      h =
        esc(u.name + " · " + (w.station || u.station)) +
        table(u.schedule, ["date", "start", "end", "off"]) +
        row(
          f("type", ["Duty Time", "Over Duty", "Off Day"].map((v) => [v, displayTerm(v)]), w.type),
          f("status", ["Completed", "Ongoing", "Pending"], w.status),
        ) +
        '<div class="workTime"><strong id="dhakaClock"></strong>' +
        row(
          workTimeField("start", w.start || dhakaMinute()),
          workTimeField("end", w.end || ""),
        ) +
        '<output id="workDuration" aria-live="polite"></output></div>' +
        f("title", "text", w.title) +
        f("description", "area", w.description) +
        upload();
      break;
    case "info":
      details = r;
      break;
    case "issues":
      details = d.issues;
      break;
    case "workInfo":
      details = w;
      break;
  }
  record = id;
  modal.innerHTML =
    "<h2>" +
    esc(
      {
        transfer: "Transfer selected serials",
        deleteStock: "Delete stock entry?",
        deleteRequest: "Delete requisition?",
        deleteUser: "Delete account?",
        request: id ? "Revise RQ-" + id : "Create Requisition",
        info: "Requisition history",
        workInfo: "Task history",
        sign: "Submit signed challan",
        user: x.name,
      }[a] || title(a),
    ) +
    "</h2>" +
    (a === "info"
      ? deliveryHistory(r) +
        [r, ...[...r.history].reverse()]
          .map((v, i) =>
            box(
              "RQ-" +
                r.id +
                " · " +
                (i ? "Previous version · " : "") +
                reqStatus(v) +
                (v.assignedTo ? " · " + v.assignedTo : ""),
              "<p>" +
                esc(
                  [time(v.at), v.actor, v.designation, v.phone]
                    .filter(Boolean)
                    .join(" · "),
                ) +
                "</p><strong>" +
                esc(
                  "From (BdREN): " + (v.from || "Store") + " → " + v.station,
                ) +
                "</strong><p>" +
                esc(v.purpose) +
                "</p>" +
                table(v.lines, [
                  "model",
                  "brand",
                  "type",
                  "qty",
                  "serials",
                  "sent",
                ]) +
                "<p>" +
                esc(v.note) +
                "</p>" +
                documentsFor(v) +
                (v.decisions.length
                  ? table(v.decisions, [
                      "at",
                      "actor",
                      "role",
                      "decision",
                      "forwardedTo",
                      "note",
                    ])
                  : ""),
            ),
          )
          .join("")
      : details
        ? "<pre>" +
          esc(
            JSON.stringify(
              details,
              (k, v) =>
                k === "at"
                  ? time(v)
                  : k === "file"
                    ? undefined
                    : k === "start" || k === "end"
                      ? clock12(v)
                      : v,
              2,
            ),
          ) +
          "</pre>" +
          (details.history || [])
            .map((y) => linkFile(y.file, "Previous attachment"))
            .join("")
        : form(a, h, label));
  const footer = document.createElement("footer");
  footer.className = "dialogActions";
  footer.innerHTML = btn("Close", "close");
  const submit = modal.querySelector("form > button:not([type])");
  if (submit) {
    submit.className = a === "deleteUser" ? "danger" : "primary";
    submit.replaceWith(footer);
    if (a === "request") {
      const draft = document.createElement("button");
      draft.type = "submit";
      draft.value = "Draft";
      draft.textContent = "Save draft";
      footer.append(draft);
    }
    footer.append(submit);
  } else modal.append(footer);
  modal.showModal();
  if (a === "work") setupWorkTimes(id);
  loadSignatures(modal).catch((err) => alert(err.message));
  if (a === "user") {
    const role = modal.querySelector('[name="role"]');
    const syncPermissions = () => {
      const fixed = x.id === 1 || role.value === "NMSS";
      for (const input of modal.querySelectorAll(".permissions input")) {
        input.disabled = fixed;
        input.checked = fixed
          ? x.id === 1 && role.value === "Admin"
          : role.value === x.role && x[input.name] === true;
      }
    };
    role.onchange = syncPermissions;
    syncPermissions();
  }
  if (a === "transfer") {
    const entry = data.entries.find((y) => y.id === id);
    const picks = [...modal.querySelectorAll('[name="selected"]')];
    const paste = $("#pasteSerials"),
      result = $("#pasteResult");
    const search = modal.querySelector('[name="findSerial"]');
    const bulk = $("#transferAll");
    const list = modal.querySelector(".pickSerials");
    const eligible = () => picks.filter((p) => !p.disabled && !p.parentElement.hidden);
    const update = () => {
      const visible = eligible();
      const all = visible.length && visible.every((p) => p.checked);
      bulk.disabled = !visible.length;
      bulk.textContent = search.value.trim()
        ? (all ? "Clear matches" : "Select all matches")
        : (all ? "Clear All" : "Select All");
      list.scrollTop = 0;
      const count = picks.filter((p) => p.checked).length;
      $("#moveCount").textContent =
        count +
        " selected · " +
        (entry.qty - count) +
        " remaining at " +
        entry.location;
      submit.disabled = !count || !paste.validity.valid;
    };
    bulk.onclick = () => {
      const visible = eligible();
      const select = visible.some((p) => !p.checked);
      for (const pick of visible) pick.checked = select;
      update();
    };
    picks.forEach((p) => (p.onchange = update));
    paste.oninput = () => {
      const { missing, unavailable, duplicates } = selectTransferSerials(
        paste.value,
        picks,
      );
      const warnings = [];
      if (missing.length)
        warnings.push("Not found in this entry: " + missing.join(", "));
      if (unavailable.length)
        warnings.push("Reserved or received: " + unavailable.join(", "));
      paste.setCustomValidity(warnings.join(" "));
      if (duplicates.length)
        warnings.push("Duplicates counted once: " + duplicates.join(", "));
      result.textContent = warnings.join("\n");
      search.value = "";
      for (const pick of picks) pick.parentElement.hidden = false;
      update();
    };
    search.oninput = (e) => {
      for (const p of picks)
        p.parentElement.hidden = !p.value
          .toUpperCase()
          .includes(e.target.value.trim().toUpperCase());
      update();
    };
    update();
  }
  if (a === "review" && $("#nextReviewer")) {
    modal.querySelector('[name="decision"]').onchange = (e) => {
      const skip = e.target.value !== "Approve";
      $("#nextReviewer").hidden = skip;
      $("#nextReviewer")
        .querySelectorAll("input,select,textarea")
        .forEach((el) => (el.disabled = skip));
    };
  }
  if (a === "receive") {
    const input = modal.querySelector('[name="serials"]');
    const used = new Set(
      data.challans.filter((c) => c.delivery === id).flatMap((c) => c.serials),
    );
    const checkMatch = () => {
      const values = input.value
        .toUpperCase()
        .split(/[\s,;]+/)
        .filter(Boolean);
      const bad = values.filter(
        (z) => used.has(z) || (d.serials?.length && !d.serials.includes(z)),
      );
      const mismatch =
        d.gate &&
        ["deviceType", "deviceModel"].some((k, i) => {
          const value = input.form.elements.namedItem(k).value;
          return value && value !== [d.type, d.model][i];
        });
      const error = mismatch
        ? "The device does not match the gate pass."
        : bad.length
          ? "Unmatched or already received: " + bad.join(", ")
          : new Set(values).size !== values.length
            ? "Duplicate serial number"
            : values.length > d.qty - d.received
              ? "Too many serial numbers"
              : "";
      input.setCustomValidity(error);
      $("#matchStatus").textContent =
        error || values.length + (values.length === 1 ? " serial number entered" : " serial numbers entered");
      $("#matchStatus").className = error ? "danger" : "chip";
    };
    input.oninput = checkMatch;
    input.form.onchange = checkMatch;
  }
  if (a === "request") {
    const destination = modal.querySelector('[name="station"]');
    destination.oninput = () => {
      $("#receiverChoice").innerHTML = receiverField(
        destination.value,
        "",
        true,
      );
    };
    updateLines();
  }
}
async function documentPrint(a, id) {
  if (a === "reqPrint") {
    const request = data.requests.find((y) => y.id === id);
    if (!request) return;
    paper.innerHTML = requisitionSheet(request);
    return printDocument();
  }
  const gate = a === "gate",
    x = (gate ? deliveries() : challans()).find((x) => x.id === id),
    m = data.models.find((y) => y.model === x.model);
  paper.innerHTML = (
    gate ? ["Gate Pass"] : ["University Copy", "Recipient Copy", "Office Copy"]
  )
    .map(
      (copy) =>
        "<div>" +
        brand +
        "<h2>Bangladesh Research and Education Network</h2><h2>" +
        (gate ? "Gate Pass" : "Product Delivery Challan") +
        "</h2><header>" +
        copy +
        " · " +
        (gate ? "GP-" : "CH-") +
        id +
        " · RQ-" +
        x.req +
        " · " +
        date(x.at) +
        "</header><h3>" +
        esc(x.station) +
        "</h3><p>" +
        esc(x.address) +
        "</p>" +
        table(
          [{ ...x, ...m }],
          ["type", "brand", "model", "qty", "serials", "note"],
        ) +
        '<footer class="row"><div>' +
        signatureImage(x.signature) +
        "________________________<br>Authorized Signature<br>Name: " +
        esc(gate ? x.actor : x.engineer) +
        "<br>Designation: " +
        esc(gate ? x.role : x.designation) +
        "<br>Phone: " +
        esc(x.phone) +
        "</div><div>________________________<br>Recipient Signature<br>Name:<br>Designation:<br>Phone:</div></footer>" +
        (gate
          ? ""
          : "<p class=received>Received By: " + esc(x.actor) + "</p>") +
        "</div>",
    )
    .join("");
  return printDocument();
}
function totals(rows) {
  let last = {},
    milliseconds = { "Duty Time": 0, "Over Duty": 0, "Off Day": 0 };
  for (const x of [...rows].sort(
    (a, b) => a.start.localeCompare(b.start) || a.id - b.id,
  )) {
    if (x.end === "Continue") continue;
    const end = x.finishedAt ? Date.parse(x.finishedAt) : dhakaMs(x.end),
      start = dhakaMs(x.start);
    milliseconds[x.type] += Math.max(
      0,
      end - Math.max(start, last[x.owner] || 0),
    );
    last[x.owner] = Math.max(end, last[x.owner] || 0);
  }
  return (
    rows.length +
    (rows.length === 1 ? " entry · " : " entries · ") +
    ["Completed", "Ongoing", "Pending"]
      .map((k) => rows.filter((x) => x.status === k).length + " " + k)
      .join(" · ") +
    " · " +
    Object.entries(milliseconds)
      .map(([k, v]) => displayTerm(k) + " " + durationText(v, v % 60000 !== 0))
      .join(" · ")
  );
}
let exported;
function reports(store) {
  const names = [
    "Daily Work",
    "University distribution",
    "Equipment distribution",
    "Serial history",
    ...(u.role === "NMSS" ? ["Delivery progress"] : ["Requisition progress"]),
    "Outstanding receipts",
    "Outstanding challans",
    ...(store ? ["Stock position"] : []),
  ];
  if (!names.includes(report)) report = names[0];
  let rows = deliveries(),
    cols = ["station", "model", "qty", "received", "pending", "at", "status"],
    act = deliveryActs,
    basis = "Gate Pass date";
  const i = names.indexOf(report);
  if (!i) {
    rows = work();
    cols = workCols;
    act = workActs;
    basis = "Work date";
  }
  if (i === 3 || i === 6) {
    rows = challans().filter((x) => i === 3 || !x.signed);
    cols = [
      "station",
      "model",
      "serials",
      "delivery",
      "id",
      "qty",
      "at",
      "status",
    ];
    act = challanActs;
    basis = "Receipt date";
  }
  if (i === 4 && u.role !== "NMSS") {
    rows = requestRows();
    cols = ["reference", "actor", "station", "items", "status", "at"];
    act = reqActs;
    basis = "Request date";
  }
  if (i === 5) {
    rows = rows
      .filter((x) => x.pending)
      .map((x) => ({
        ...x,
        days: Math.floor((Date.now() - Date.parse(x.at)) / 86400000),
      }));
    cols.push("days");
  }
  if (i === 7) {
    rows = data.stock;
    cols = ["model", "balance", "reserved", "available", "faulty"];
    act = null;
    basis = "Current stock · all dates";
  }
  rows = rows.map((x) => ({
    ...x,
    requester: data.requests.find((r) => r.id === (x.req || x.id))?.actor,
    supervisor: data.supervisors.find((s) => s.id === x.supervisor)?.name,
  }));
  const keys = !i
    ? ["actor", "station", "supervisor", "type", "status"]
    : i === 7
      ? ["model"]
      : ["station", "model", "requester", "status"];
  const controls = keys.map((k) =>
    f(
      k,
      k === "model"
        ? models().map((key) => [key, modelLabel(key)])
        : [...new Set(rows.map((x) => x[k]).filter(Boolean))].map((v) => [v, ["type", "status"].includes(k) ? displayTerm(v) : v]),
      filters[k],
      true,
      k === "actor" ? "Employee" : title(k),
    ),
  );
  const today = date(),
    period = filters.period || "All dates";
  let from = "",
    to = "";
  if (i !== 7) {
    if (period === "Today") from = to = today;
    if (period === "This month") from = today.slice(0, 7) + "-01";
    if (period === "This year") from = today.slice(0, 4) + "-01-01";
    if (period === "Half-year")
      from =
        today.slice(0, 4) + (today.slice(5, 7) < "07" ? "-01-01" : "-07-01");
    if (from) to = today;
    if (period === "Custom") {
      from = filters.from;
      to = filters.to;
    }
    controls.push(
      f(
        "period",
        [
          "All dates",
          "Today",
          "This month",
          "Half-year",
          "This year",
          "Custom",
        ],
        period,
      ),
      f("from", "date", from, true, "Custom from"),
      f("to", "date", to, true, "Custom to"),
    );
  }
  rows = rows.filter((x) => {
    const day = x.date || date(x.at);
    return (
      (!from || day >= from) &&
      (!to || day <= to) &&
      keys.every(
        (k) =>
          !filters[k] ||
          x[k] === filters[k] ||
          (k === "model" && x.lines?.some((l) => l.model === filters[k])),
      )
    );
  });
  const meta = esc(
    report +
      " · " +
      basis +
      " · " +
      (!from && !to ? "All dates" : (from || "Start") + " – " + (to || "present")) +
      " · Generated " +
      time() +
      " Dhaka",
  );
  const summary = i ? "" : totals(rows);
  exported = { meta, summary, cols, rows };
  return (
    box(
      "Report filters",
      f("report", names, report) +
        form(
          "filter",
          '<div class="grid">' + controls.join("") + "</div>",
          "Apply filters",
        ),
    ) +
    box(
      report,
      "<p>" +
        meta +
        "</p><p>" +
        summary +
        "</p>" +
        btn("Excel", "excel") +
        btn("Print / PDF", "pdf") +
        table(rows, cols, act, i === 0 ? workCell : undefined),
    )
  );
}
function exportReport(a) {
  const { meta, summary, cols, rows } = exported;
  if (cols === workCols)
    for (const x of rows)
      if (x.status === "Ongoing")
        x.duration = elapsed(dhakaMs(x.start)) + " (ongoing)";
  if (a === "pdf") {
    paper.innerHTML = "<h3>" + meta + "</h3>" + summary + table(rows, cols);
    print();
    return;
  }
  const xml = [
    [meta],
    [summary],
    cols.map(title),
    ...rows.map((x) => cols.map((k) => cellValue(x, k, cols))),
  ]
    .map(
      (r) =>
        "<Row>" +
        r
          .map(
            (v) => '<Cell><Data ss:Type="String">' + esc(v) + "</Data></Cell>",
          )
          .join("") +
        "</Row>",
    )
    .join("");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(
      [
        '<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Report"><Table>' +
          xml +
          "</Table></Worksheet></Workbook>",
      ],
      { type: "application/vnd.ms-excel" },
    ),
  );
  link.download = report + ".xml";
  link.click();
}
function stockLedger(query = "") {
  const admin = u.role === "Admin";
  const shared = ["type", "brand", "model"];
  const detail = [
    "date",
    "condition",
    "qty",
    "location",
    "serials",
    "actor",
    "note",
  ];
  const catalogue = new Map(data.models.map((item) => [item.model, item]));
  const groups = new Map();
  data.entries.forEach((entry) => {
    const item = catalogue.get(entry.model);
    const row = {
      ...entry,
      condition: displayTerm(entry.condition),
      type: item?.type,
      brand: item?.brand,
      model: item?.modelName || entry.model,
    };
    if (
      query &&
      ![...shared, ...detail].some((k) =>
        String(row[k] ?? "")
          .toLowerCase()
          .includes(query),
      )
    )
      return;
    if (!groups.has(entry.model)) groups.set(entry.model, []);
    groups.get(entry.model).push(row);
  });
  if (!groups.size) return query ? "" : "<p>No stock entries yet.</p>";
  const headings = [...shared, ...detail]
    .map((k) => "<th>" + esc(k === "date" ? "Entry date" : title(k)) + "</th>")
    .join("");
  let html =
    "<table><thead><tr>" +
    headings +
    (admin ? "<th>Actions</th>" : "") +
    "</tr></thead>";
  for (const rows of groups.values()) {
    rows.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    html += "<tbody>";
    rows.forEach((row, i) => {
      html += "<tr>";
      if (!i)
        for (const k of shared)
          html +=
            '<td class="equipment" rowspan="' +
            rows.length +
            '">' +
            esc(row[k]) +
            "</td>";
      for (const k of detail) html += "<td>" + esc(row[k]) + "</td>";
      if (admin)
        html +=
          "<td>" +
          btn("Edit", "correct", row.id) +
          (row.qty > 0 &&
          !row.history?.some((h) =>
            ["transfer", "transferIn"].includes(h.action),
          )
            ? btn("Delete", "deleteStock", row.id, "danger")
            : "") +
          (row.serials.length ? btn("Transfer", "transfer", row.id) : "") +
          (row.history?.length ? btn("History", "corrections", row.id) : "") +
          "</td>";
      html += "</tr>";
    });
    html += "</tbody>";
  }
  return html + "</table>";
}
function searchBar(placeholder) {
  return (
    '<form data-action="search" class="lookup"><input type="search" name="query" aria-label="' +
    placeholder +
    '" placeholder="' +
    placeholder +
    '"><button>Search</button></form><p id="searchMessage" role="status"></p>'
  );
}
function searchRows(value) {
  const query = value.trim().toLowerCase();
  const stock = $("#stockResults");
  if (stock) stock.innerHTML = stockLedger(query);
  let count = stock ? stock.querySelectorAll("tbody tr").length : 0;
  const accounts = $("#accountResults");
  if (accounts) {
    accounts.scrollLeft = 0;
    accounts.querySelectorAll("tbody tr").forEach((row, i) => {
      const person = data.users[i];
      row.hidden = ![
        person.name,
        person.username,
        person.station || person.requestedStation,
      ].some((v) => (v || "").toLowerCase().includes(query));
      if (!row.hidden) count++;
    });
  }
  for (const row of document.querySelectorAll(".person")) {
    const fields = [
      row.querySelector("strong"),
      row.querySelectorAll("small")[1],
    ];
    row.hidden = ![...fields].some((cell) =>
      cell.textContent.toLowerCase().includes(query),
    );
    if (!row.hidden) count++;
  }
  for (const group of document.querySelectorAll(".directory")) {
    const visible = group.querySelectorAll(".person:not([hidden])").length;
    group.closest(".box").hidden = !visible;
    const heading = group.previousElementSibling;
    heading.textContent = heading.textContent.split(" · ")[0] + " · " + visible;
  }
  $("#searchMessage").textContent = query
    ? count
      ? count + (count === 1 ? " match" : " matches")
      : "No matches found."
    : "";
}
document.oninput = (e) => {
  if (e.target.closest("#lines") || e.target.name === "from") updateLines(e.target);
  if (e.target.name === "query") return searchRows(e.target.value);
  if ($("#serialCount") && ["serials", "qty"].includes(e.target.name)) {
    const { serials, qty } = e.target.form.elements;
    const values = serials.value
      .trim()
      .toUpperCase()
      .split(/[\s,]+/)
      .filter(Boolean);
    if (e.target === qty) qty.dataset.manual = qty.value ? "yes" : "";
    if (!qty.dataset.manual) qty.value = values.length || "";
    const error =
      values.length > 100
        ? "Maximum 100 serial numbers per entry."
        : new Set(values).size !== values.length
          ? "Duplicate serial number."
          : values.length > Number(qty.value)
            ? "Quantity must cover all serial numbers."
            : "";
    serials.setCustomValidity(error);
    $("#serialCount").textContent =
      values.length + " / 100 serial numbers. " + error;
  }
};
document.onchange = (e) => {
  if (e.target.name === "report") {
    report = e.target.value;
    filters = {};
    render();
  }
};
document.onclick = async (e) => {
  const { a, id } = e.target.dataset;
  if (!a) return;
  try {
    switch (a) {
      case "auth":
        auth = id;
        return login();
      case "finishWork": {
        const button = e.target;
        button.disabled = true;
        try {
          await api({ action: a, id: +id, nonce: crypto.randomUUID() });
          await refresh();
        } finally {
          button.disabled = false;
        }
        return;
      }
      case "stockSerials":
        return await showStockSerials(id);
      case "previewApprovals":
        return previewApprovals();
      case "typeStock":
        return showTypeStock(id);
      case "nav": {
        const [p, q] = id.split("|");
        page = p;
        filters = q ? { [q]: true } : {};
        return await refresh();
      }
      case "logout":
        await api({ action: a });
        page = "Dashboard";
        filters = {};
        report = "Daily Work";
        return await refresh();
      case "close":
        return modal.close();
      case "selectSerials":
        return updateLines(e.target);
      case "line":
        $("#lines").insertAdjacentHTML("beforeend", line());
        return updateLines();
      case "remove":
        e.target.closest(".line").remove();
        return updateLines();
      case "file": {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(await api({ action: a, id }));
        link.target = "_blank";
        link.rel = "noopener";
        link.click();
        return;
      }
      case "reqPrint":
      case "gate":
      case "print":
        return await documentPrint(a, +id);
      case "pdf":
      case "excel":
        return exportReport(a);
      default:
        if (a === "request")
          sources = (await api({ action: "availability", id: +id })).sources;
        openForm(a, +id);
    }
  } catch (err) {
    alert(err.message);
  }
};
document.onsubmit = async (e) => {
  e.preventDefault();
  const el = e.target,
    action = el.dataset.action,
    fd = new FormData(el),
    b = Object.fromEntries(fd);
  if (action === "search") return searchRows(b.query);
  if (action === "filter") {
    filters = b;
    return render();
  }
  const button = el.querySelector("button:not([type])");
  if (button.disabled) return;
  button.disabled = true;
  try {
    if (action === "user") {
      b.canRequest = fd.has("canRequest");
      b.canStock = fd.has("canStock");
    }
    if (action === "assign")
      b.stage = data.requests.find((r) => r.id === record).status;
    if (action === "deleteUser")
      b.username = data.users.find((person) => person.id === record).username;
    if (action === "deleteRequest") {
      const original = data.requests.find((x) => x.id === record);
      b.status = original.status;
      b.at = original.at;
    }
    if (
      (action === "assign" ||
        (action === "review" &&
          b.decision === "Approve" &&
          u.role !== "Procurement")) &&
      !b.approver
    )
      throw Error("Select an eligible reviewer before continuing.");
    if (action === "review") b.gateSerials = fd.getAll("gateSerials");
    if (action === "receive") {
      const values = b.serials.split(/[\s,;]+/).filter(Boolean);
      b.qty = values.length;
      b.serials = values.join(",");
    }
    if (action === "transfer") b.serials = fd.getAll("selected").join(",");
    if (["correct", "transfer", "deleteStock"].includes(action))
      b.version =
        data.entries.find((y) => y.id === record).history?.length || 0;
    if (action === "request") {
      b.mode = e.submitter?.value === "Draft" ? "Draft" : "Submit";
      if (b.mode === "Submit" && !b.receiverId)
        throw Error("Select the NMSS receiver at the destination.");
      if (b.mode === "Submit" && !b.approver)
        throw Error("Select a manager to submit this requisition, or save it as a draft.");
      const uploads = fd.getAll("docs").filter((file) => file.size);
      delete b.docs;
      if (
        uploads.length > 10 ||
        uploads.reduce((sum, file) => sum + file.size, 0) > 5242880
      )
        throw Error("Choose up to 10 files totalling 5 MB or less");
      b.documents = await Promise.all(
        uploads.map(
          (file) =>
            new Promise((ok, no) => {
              const reader = new FileReader();
              reader.onload = () =>
                ok({ name: file.name, content: reader.result.split(",")[1] });
              reader.onerror = no;
              reader.readAsDataURL(file);
            }),
        ),
      );
      b.lines = fd.getAll("model").map((model, i) => ({
        model,
        qty: fd.getAll("qty")[i],
        serials: fd.getAll("requestedSerials")[i],
      }));
      if (!b.lines.length) throw Error("Add an equipment line");
    }
    for (const image of [b.signature, action === "receive" ? b.file : null]) {
      if (!image?.size) continue;
      if (image.size > (image === b.signature ? 1 : 5) * 1048576)
        throw Error(
          image === b.signature
            ? "Signature exceeds 1 MB"
            : "Device picture exceeds 5 MB",
        );
      try {
        (await createImageBitmap(image)).close();
      } catch {
        throw Error("Choose a readable JPG or PNG image.");
      }
    }
    if (b.signature?.size) {
      const image = b.signature;
      b.signature = await new Promise((ok, no) => {
        const reader = new FileReader();
        reader.onload = () => ok(reader.result.split(",")[1]);
        reader.onerror = no;
        reader.readAsDataURL(image);
      });
    } else delete b.signature;
    if (b.file?.size) {
      if (b.file.size > 5242880) throw Error("File exceeds 5 MB");
      b.file = await new Promise((ok, no) => {
        const reader = new FileReader();
        reader.onload = () => ok(reader.result.split(",")[1]);
        reader.onerror = no;
        reader.readAsDataURL(b.file);
      });
    } else delete b.file;
    Object.assign(b, {
      action,
      id: modal.open ? record : 0,
      nonce: (el.dataset.nonce ||= crypto.randomUUID()),
    });
    const out = await api(b);
    if (out.warning) {
      if (!confirm(out.warning + ". Save with warning?")) return;
      await api({ ...b, accept: true });
    }
    if (action === "request" && b.mode === "Submit")
      alert(
        "Requisition sent to " +
          el.querySelector('input[name="approver"]:checked').parentElement
            .textContent +
          ".",
      );
    if (action === "register" || action === "forgot")
      alert(
        action === "register"
          ? "Your registration is awaiting approval from an administrator."
          : "If the account matches, an administrator will review your request.",
      );
    auth = "login";
    modal.close();
    await refresh();
    if (out.challan) {
      page = "Challans";
      filters = { pending: true };
      render();
      await documentPrint("print", out.challan);
    }
  } catch (err) {
    alert(err.message);
  } finally {
    button.disabled = false;
  }
};
refresh().catch((e) => alert(e.message));

setInterval(async () => {
  if (!u || document.hidden) return;
  const previous = data;
  try {
    const dashboard = page === "Dashboard" && !modal.open;
    const latest = await api({ action: dashboard ? "view" : "session" });
    if (data !== previous) return;
    if ((dashboard ? latest.me?.id : latest.id) !== u.id) {
      location.reload();
      return;
    }
    if (!dashboard) return;
    if (
      data !== previous ||
      page !== "Dashboard" ||
      modal.open ||
      document.hidden
    )
      return;
    const scroll = [...document.querySelectorAll("section .box")].map(
      (x) => x.scrollLeft,
    );
    data = latest;
    u = data.me;
    render();
    document
      .querySelectorAll("section .box")
      .forEach((x, i) => (x.scrollLeft = scroll[i] || 0));
  } catch {
    /* Retry at the next refresh without interrupting an open workflow. */
  }
}, 30000);
