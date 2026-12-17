# MOMO 0.9 pre-beta release gate

Status: **NOT approved for real-user rollout**. Do not invite beta members until the required checks are complete. No production data may be used for new student or sensitive module tests.

- [x] Two definer views replaced with invoker views over explicitly authorized private functions; anonymous read denied. Live database role simulation verified member directory, cross-tenant denial, protected raw phone/notes columns, own feedback and nonmember denial; test insert rolled back.
- [x] Existing core JSON export/restore menu identified; excludes attachments and non-core modules.
- [x] Existing privacy/terms drafts and withdrawal request identified; not final policy or actual deletion.
- [x] Add pre-beta notice and authenticated feedback submission; operator can review feedback in Supabase dashboard for now.
- [ ] Independently test remaining seven privileged RPCs and all core table/storage policies (owner/admin/manager/member/nonmember); test mutation, suspended users and cross-tenant IDs. Investigate leaked-password protection without upgrading automatically.
- [ ] Finalize privacy notice, retention/deletion, operator contact, hosting/transfer and terms; review Korean obligations and minors before release.
- [ ] Verify end-to-end withdrawal fulfillment, data exports, restore rehearsal with dummy data; encrypted operator backup including file objects and database, not public repository.
- [ ] Set beta enrollment restrictions, invite-only cohorts and operator dashboard; verify new organization and signup authorization server-side.
- [ ] Mobile and desktop real-account checks: signup, login, join, role boundaries, attendance, dues, finance, announcements, schedules, photos/resources, navigation and regression after updates.
- [ ] Check usage, free-plan limits, rollback and monitoring; no paid changes without approval.

Proposed first pilot: 10–30 invited adults, core modules only, after all required gates pass. Existing production site remains accessible; this change does not implement invite-only access or open a new beta recruitment campaign.
