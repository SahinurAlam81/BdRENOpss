# BdRENOpss
BdREN Field Operations &amp; Equipment Management System

## CampusNet local pilot

Use Node.js 24 from this directory. Run `node server.mjs` and visit http://127.0.0.1:3000. No package install is required. The first launch generates an admin password in the terminal unless ADMIN_PASSWORD is set. Use username admin and change the password under My Profile. Keep the SQLite database and credentials private. PORT and DB override the defaults. Run `node test.mjs` for an isolated workflow test.

1. Add stations and catalogue models in Administration. Register each staff member and assign their role, supervisor, station and schedule. Use English three-letter day names for weekly holidays. Confirm identity independently before approving a password reset.
2. Grant stock entry and requisition permissions under Administration. Submit a request to a named Manager. Manager, GM and Procurement review sequentially.
3. Procurement confirms approved serials and issues a Gate Pass per line. The destination NMSS verifies type, model and serials by typing, pasting or loading a CSV/TXT list without headers. Matching units are dispatched and received together. Print each challan and upload the signed copy under Challans.
4. Record work in Dhaka time. Enter regular and extra hours separately. Overlapping minutes in the filtered report are attributed to the earliest starting task. Export Excel XML or choose Save as PDF in the browser print dialog.

## Pilot limits

Use test data until production review. This single-process SQLite implementation serializes application state as JSON and stores attachments separately. Plan normalized tables, backups, HTTPS with SECURE=1, upload scanning beyond size and header checks, and a permissions review before rollout. The server binds to loopback. Static hosting alone cannot run it.

Roles are fixed. Team visibility follows the assigned supervisor. Reports show individual distribution records and current stock, without historical stock reconstruction. Admins correct stock entries through Edit with a reason and revision history. Completed deliveries cannot be reversed here. Document formats are provisional pending the official Gate Pass and challan samples.
