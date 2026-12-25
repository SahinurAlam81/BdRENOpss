# BdREN CampusOps অনলাইন পাইলট

এটি চালুর পরিকল্পনা। কোনো সার্ভার বা ডোমেইন এই নির্দেশিকা তৈরি করার সময় চালু করা হয়নি।

## বর্তমানে কীভাবে চলে

```text
Browser (index.html + style.css + app.js)
  → POST /api (JSON, session cookie)
  → Node.js 24 (server.mjs + team.mjs)
  → SQLite (portal.sqlite)
       state  → accounts, permissions, inventory, approvals, work, audit, sessions
       files  → signatures, device photos, challans, other attachments
```

মূল সাইটের ডেটা প্রজেক্টের portal.sqlite ফাইলে। টেস্ট সাইটের ডেটা CampusNet-Test/portal.sqlite ফাইলে। GitHub-এ কোড থাকে। ডেটাবেসের ব্যাকআপ আলাদা রাখতে হবে। প্রিন্ট বা PDF ব্রাউজার তৈরি করে।

## ১। আগে সীমিত ব্যবহারকারীর পাইলট

- BdREN-এর অনুমোদিত Linux VM ও সাবডোমেইন নিন। DNS নিয়ন্ত্রণ থাকলে আলাদা ডোমেইন কেনার প্রয়োজন নেই। প্রথমে VPN বা প্রতিষ্ঠানের নিয়ন্ত্রিত নেটওয়ার্কে শুধু পরীক্ষকদের প্রবেশাধিকার দিন। নিজস্ব নেটওয়ার্কের জন্য অভ্যন্তরীণ DNS ও প্রতিষ্ঠানের বিশ্বস্ত TLS সার্টিফিকেট ব্যবহার করা যায়।
- অনলাইন পরীক্ষায় আলাদা ডেটাবেস, আলাদা পাসওয়ার্ড ও কাল্পনিক ডেটা ব্যবহার করুন। স্থানীয় টেস্ট ফোল্ডার, Logins.txt, আসল স্বাক্ষর বা আসল নথি কপি করবেন না। টেস্ট ও মূল সাইটের জন্য আলাদা হোস্টনাম, সার্ভিস ও ডেটা ডিরেক্টরি রাখুন।
- আলাদা প্রশাসনিক ও ব্যাকআপ দায়িত্ব ঠিক করুন। পাইলটে কতজন একসঙ্গে ব্যবহার করবেন, দৈনিক কত ফাইল আসবে এবং কতদিন রাখতে হবে তা মেপে ডিস্ক ও ব্যাকআপের জায়গা নির্ধারণ করুন।

## ২। এক সার্ভারে অ্যাপ চালানো

Node.js 24, systemd, Caddy এবং SQLite CLI-সহ Linux ধরে নিচের উদাহরণ। বাস্তব সার্ভারের path ও hostname মিলিয়ে নিন। সাধারণ ব্যবহারকারী হিসেবে নির্ধারিত Git commit থেকে node test.mjs চালান। সার্ভারে কোডের জন্য /opt/campusops ও ডেটার জন্য /var/lib/campusops আলাদা রাখুন। লগইনবিহীন campusops service user তৈরি করুন। ওই user কোড পড়তে পারবে এবং শুধু ডেটা ডিরেক্টরিতে লিখবে। কোডের জন্য index.html, style.css, app.js, bdren.png, team.mjs ও server.mjs যথেষ্ট।

উদাহরণ systemd unit /etc/systemd/system/campusops.service

```ini
[Unit]
Description=BdREN CampusOps
After=network.target

[Service]
User=campusops
Group=campusops
WorkingDirectory=/opt/campusops
ExecStart=/usr/bin/node /opt/campusops/server.mjs
Environment=PORT=3000
Environment=DB=/var/lib/campusops/portal.sqlite
Environment=SECURE=1
EnvironmentFile=/etc/campusops.env
StateDirectory=campusops
StateDirectoryMode=0700
UMask=0077
NoNewPrivileges=true
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

command -v node দিয়ে ExecStart যাচাই করুন। /etc/campusops.env শুধু root পড়তে পারবে (0600)। নতুন ডেটাবেসের প্রথম চালুর জন্য ADMIN_PASSWORD ভেরিয়েবলে একবারের শক্তিশালী পাসওয়ার্ড দিন। এটি না দিলে অ্যাপ প্রথম পাসওয়ার্ড লগে লিখবে। প্রথম লগইনে পাসওয়ার্ড বদলে env ফাইলটি খালি রেখে সার্ভিস restart করুন। আগে থেকে ডেটাবেস থাকলে ADMIN_PASSWORD পুরোনো পাসওয়ার্ড বদলায় না।

## ৩। মূল ডেটা স্থানান্তর

নতুন পাইলট ডেটাবেসের জন্য এই ধাপ বাদ দিন। অনুমোদিত মূল ডেটা নিলে সার্ভিস চালুর আগেই স্থানান্তর করুন।

1. মূল পোর্টালে লেখা বন্ধ করুন। প্রজেক্টের মূল ডিরেক্টরি থেকে নিচের উদাহরণ অনুসরণ করুন। গন্তব্যে আগের কপি থাকলে নতুন ফাইলের নাম নিন।
2. আলাদা কপিতে পুরোনো session বাদ দিন। মূল ফাইল অক্ষত রাখুন।

```sh
umask 077
mkdir -p "$HOME/campusops-private"
sqlite3 -readonly portal.sqlite ".backup '$HOME/campusops-private/transfer.sqlite'"
sqlite3 "$HOME/campusops-private/transfer.sqlite" "UPDATE state SET data=json_set(data,'$.sessions',json('{}')) WHERE id=1; PRAGMA integrity_check;"
```

3. ফলাফল ok হলে এনক্রিপ্টেড চ্যানেলে কপি পাঠান। সার্ভার বন্ধ রেখে নতুন, খালি গন্তব্যে /var/lib/campusops/portal.sqlite নামে রাখুন। মালিক campusops, mode 0600। আগের ডেটাবেস থাকলে আগে তা ব্যাকআপ নিন। সার্ভারের কপিতেও integrity_check করুন।
4. সাইট চালু করে user, stock, serial, pending approval ও attachment মিলিয়ে দেখুন। একসঙ্গে দুই কপিতে লেখা চালু রাখবেন না। সমস্যা হলে নতুন লেখা বন্ধ করে পার্থক্য যাচাই করে তবেই আগের কপিতে ফিরুন।

## ৪। DNS ও HTTPS

উদাহরণে ops.example.org বদলে নিজের অনুমোদিত hostname লিখুন। পাবলিক DNS হলে A রেকর্ড সার্ভারের IPv4-তে দিন। IPv6 সচল থাকলেই AAAA দিন। Caddy-এর সাধারণ public certificate পদ্ধতিতে 80 ও 443 পৌঁছাতে হবে। অ্যাপের 3000 বা পরীক্ষার 3100 পোর্ট ইন্টারনেটে খুলবেন না। এই উদাহরণ একা অ্যাক্সেস সীমিত করে না। আগে নেটওয়ার্ক ও নিরাপত্তা নিয়ন্ত্রণ বসান।

```caddyfile
ops.example.org {
    reverse_proxy 127.0.0.1:3000
}
```

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now campusops
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

চালু Caddy সার্ভিস ধরে কমান্ড দেওয়া হয়েছে। পোর্টাল খুলে HTTPS, login, logout ও server restart-এর পর ডেটা আছে কি না দেখুন।

## ৫। ব্যবহারের আগে পরীক্ষা

| পরীক্ষা | প্রত্যাশিত ফল |
|---|---|
| Accounts search | নাম, username, station ও pending station মেলে। স্ক্রলে Manage ও Delete বামে থাকে |
| অনুমতি | একই রোলের দ্বিতীয় ব্যক্তি অন্যের request, file বা delivery দেখতে পারেন না |
| Stock 10, অনুমোদন 3 | Balance 10, Reserved 3, Available 7 |
| Receive 2 | Balance 8, Reserved 1, Available 7 |
| বাকি 1 Receive | Balance 7, Reserved 0, Available 7 |
| ভুল serial বা ছবি নেই | Receive বাতিল হয়, স্টক অপরিবর্তিত থাকে |
| PDF | Requisition, Gate Pass ও তিনটি Challan কপিতে সঠিক নাম ও স্বাক্ষর, বড় serial list কাটা পড়ে না |
| Signed copy | সব কপি জমা হলে Completed দেখায় |
| Daily Work | সব রোল নিজের কাজ লিখতে পারে, অনুমোদিত সীমার মধ্যে রিপোর্ট দেখে |
| অ্যাকাউন্ট মুছে পুনর্নিবন্ধন | পুরোনো সেশন বাতিল, নতুন approval লাগে |
| একসঙ্গে একাধিক ব্যবহারকারী | বাস্তবসম্মত সংখ্যায় login, upload ও একই serial নিয়ে পরীক্ষা করুন। ডুপ্লিকেট বরাদ্দ হবে না |
| Backup restore | বিচ্ছিন্ন পরিবেশে ফাইলসহ সর্বশেষ ব্যাকআপ পুনরুদ্ধার করে পরিমাণ মিলিয়ে দেখুন |

## ৬। বড় পরিসরে চালুর আগে

- বর্তমানে login, registration ও forgot-এর সীমা একই উৎস থেকে মিনিটে ৩০টি অনুরোধ। reverse proxy-এর পেছনে সবাই একই উৎস হিসেবে গণ্য হতে পারেন। বিশ্বস্ত proxy ও পৃথক ব্যবহারকারীর ভিত্তিতে সীমা ঠিক করে পরীক্ষা করুন। ক্লায়েন্টের পাঠানো IP সরাসরি বিশ্বাস করবেন না।
- ফাইলের ধরন ও আকার পরীক্ষার পাশাপাশি নিরাপদ decoding, malware scanning, access review, Admin MFA এবং প্রতিষ্ঠানের স্বাক্ষর ও তথ্য সংরক্ষণ নীতি পর্যালোচনা করুন। আপলোড করা স্বাক্ষরটি ছবি।
- SQLite online backup দিয়ে নিয়মিত কপি নিয়ে এনক্রিপ্ট করে অন্য মেশিনে রাখুন। নির্ধারিত সময় অন্তর restore পরীক্ষা করুন। আপডেটের আগে backup নিন। ডেটাবেস ও audit-এ সংবেদনশীল তথ্য আছে।
- বর্তমান অ্যাপ এক প্রক্রিয়ায় চলে এবং প্রতিটি পরিবর্তনে একটি JSON state পুনরায় লেখে। বেশি সমসাময়িক ব্যবহার বা ডেটার পরিমাণ বাড়লে PostgreSQL-এ আলাদা টেবিল ও নথির জন্য private object storage বিবেচনা করুন। এর জন্য কোড পরিবর্তন, ডেটা migration ও অনুমতি পুনরায় পরীক্ষা লাগবে।

[Caddy HTTPS](https://caddyserver.com/docs/automatic-https) · [Caddy reverse proxy](https://caddyserver.com/docs/quick-starts/reverse-proxy) · [SQLite backup](https://www.sqlite.org/backup.html) · [OWASP file upload](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)
