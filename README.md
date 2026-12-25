# BdREN CampusOps
BdREN Field Operations &amp; Equipment Management System

## Local pilot

Use Node.js 24 from this directory. Run `node server.mjs` and visit http://127.0.0.1:3000. No package install is required. The first launch generates an admin password in the terminal unless ADMIN_PASSWORD is set. Use username admin and change the password under My Profile. Keep the SQLite database and credentials private. PORT and DB override the defaults. Run `node test.mjs` for an isolated workflow test.

1. Add stations and catalogue models in Administration. Register each staff member and assign their role, supervisor, station and schedule. Use English three-letter day names for weekly holidays. Confirm identity independently before approving a password reset.
2. Admins alone see Workflow Overview and can edit, transfer or delete stock and delete requisitions. Grant stock entry and requisition permissions independently under Administration. NMSS cannot receive either permission. Store Officers have read-only inventory access until granted stock entry. Choose the destination and one active NMSS at that station before sending to a named Manager. The requester, Admin, current reviewer and previous reviewers on that submission can track it. Other staff with the same role cannot view it. Only the selected NMSS receives incoming deliveries. Each receiving officer uploads their own signed copy. For older pending requests or unavailable receivers, Admin can use Assign NMSS under Requisitions. Manager, GM and Procurement review the requisition form sequentially. Requesters and reviewers upload a JPG or PNG signature (up to 1 MB) in their profile or on first submission. Each submission retains its own signature snapshot.
3. Procurement confirms approved serials and issues a Gate Pass per line. The destination NMSS verifies type, model and serials by typing or pasting serials and attaching a device or box picture (JPG or PNG up to 5 MB). Matching units are dispatched and received together. Print each challan and upload the signed copy from the NMSS dashboard or Challans. The Gate Pass carries the Procurement signature. Challans show the requester signature and receiving NMSS name.
4. Record work in Dhaka time. Enter regular and extra hours separately. The same employee cannot overlap tasks. Adjacent times are allowed. Ongoing tasks appear first with a live duration from the entered Dhaka start time. They show Continue until finished. Finish records the exact server timestamp so the displayed duration stops at completion. Use Finish beside Ongoing to complete your own task at the server’s current Dhaka time, or edit it manually. Daily Work uses a 12-hour clock with AM and PM. Reports count durations only for entries with an end time. Export Excel XML or choose Save as PDF in the browser print dialog.

## Pilot limits

Use test data until production review. This single-process SQLite implementation serializes application state as JSON and stores attachments separately. Plan normalized tables, backups, HTTPS with SECURE=1, upload scanning beyond size and header checks, and a permissions review before rollout. The server binds to loopback. Static hosting alone cannot run it.

Roles are fixed. Team visibility follows the assigned supervisor. Reports show individual distribution records and current stock, without historical stock reconstruction. Admins correct stock entries through Edit with a reason and revision history. Completed deliveries cannot be reversed here. Document formats are provisional pending the official Gate Pass and challan samples.

## Account deletion

Under Administration → Accounts, use Delete and confirm the selected username. Only an Admin can delete another account. All its sessions end immediately. Historical records stay linked to the original ID. Registering with the same username and email creates a new account requiring approval and new permissions. Reassign pending reviews and deliveries from Requisitions.
