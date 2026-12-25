const ranks = [
  ["General Manager (GM)", /^(gm|generalmanager)$/],
  ["Manager", /^manager$/],
  ["Senior Network Engineer", /^(senior|sr)(ne|networkengineer)$/],
  [
    "Assistant Network Engineer",
    /^(assistant|asst)(ne|networkengineer)$|^ane$/,
  ],
  [
    "Sub-Assistant Network Engineer",
    /^sub(assistant|asst)(ne|networkengineer)$|^sane$/,
  ],
  ["NMSS", /^nmss$|^networkmonitoringandsupportstaff$/],
  ["Others", /.*/],
];

export function isTeamManager(user) {
  return Boolean(user?.active && user.hasLoggedIn && user.role === "Manager");
}

export function directory(users) {
  const groups = ranks.map(([title]) => ({ title, members: [] }));
  for (const x of users) {
    if (!x.active || !x.hasLoggedIn) continue;
    const designation = x.designation || x.role;
    const key = designation
      .toLowerCase()
      .split(/[(,]/)[0]
      .replace(/[^a-z]/g, "");
    const rank = isTeamManager(x)
      ? ranks.findIndex(([title]) => title === "Manager")
      : ranks.findIndex(([, pattern]) => pattern.test(key));
    groups[rank].members.push({
      name: x.name,
      designation,
      station: x.station,
      photo: x.photo,
      phone: x.phone,
      email: x.email,
    });
  }
  for (const group of groups)
    group.members.sort((a, b) => a.name.localeCompare(b.name));
  return groups.filter((g) => g.members.length);
}
