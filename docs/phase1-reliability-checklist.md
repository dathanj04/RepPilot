# RepPilot Phase 1 release reliability gates

Scope: reminder delivery, lunch approvals and confirmations, calendar invitations, route planning, organization access boundaries, and real mobile flows.

A code implementation alone does **not** count as a passed gate. Record evidence (timestamp, workspace, test scenario, result, and sanitized logs) before marking a gate complete. Use test organizations and consenting test recipients; never send test emails to real office contacts.

## 1. Scheduled emails

- [ ] Production cron executes successfully with a verified scheduler authorization header.
- [ ] Scheduled reminder reaches a consenting test recipient through the configured email provider.
- [ ] Missing recipient is marked NEEDS_ATTENTION exactly once; no repeated cron alerts or false SENT state.
- [ ] Failed provider request is not marked sent, and retries don't produce duplicate emails.
- [ ] Concurrent cron executions do not claim the same pending reminder twice.
- [ ] Test missing recipient recovery and rescheduling from the rep interface.
- [ ] Check provider delivery logs and bounced/rejected messages.

## 2. Lunch & learn booking

- [ ] Office invitation link opens from an unauthenticated device.
- [ ] Selecting a slot creates AWAITING_APPROVAL and notifies the assigned rep.
- [ ] Rep approval creates SCHEDULED without duplicating spending or reminders.
- [ ] A valid office confirmation sets CONFIRMED, creates one audit event, and consumes its link.
- [ ] Replaying a confirmation link cannot create duplicate events or send duplicate notifications.
- [ ] Canceled/completed lunch cannot be reconfirmed.
- [ ] Change requests cannot silently override cancellations or another workspace's booking.

## 3. Calendar invitations

- [ ] RepPilot internal calendar reflects the correct date, timezone, attendee count and status.
- [ ] Google/Outlook connection availability is tested as enabled, or launch copy explicitly states internal-calendar-only.
- [ ] If external integration is unavailable, provide an accurate .ics export/download path and do not claim automatic sync.
- [ ] External meeting create/update/cancel workflows are end-to-end tested before advertising automatic calendar invites.

## 4. Routes and mobile mapping

- [ ] Actual iPhone and Android devices can grant/deny location permissions without blocking non-location features.
- [ ] Selected accounts are retained after route save and reload.
- [ ] Route stop order and ETA display are verified on real roads; no invented travel metrics.
- [ ] ZIP/county filters and map/list toggle behave correctly.
- [ ] Test an empty account list, duplicate addresses, and bad geocoding results.

## 5. Workspace isolation and roles

- [ ] A rep in workspace A cannot retrieve, modify, or receive notifications for workspace B records.
- [ ] Manager/Admin account and task permissions match intended role limitations.
- [ ] Public invite tokens are scoped, expire, and cannot be replayed after acceptance.
- [ ] Report/export requests are scoped to the authenticated organization.
- [ ] Logs never expose private contacts, tokens, passwords or email-body data.

## Exit criteria

- Automated regression and TypeScript checks green.
- Production deployment READY with correct domain aliases.
- Each gate above either PASS with evidence or explicitly identified as NOT READY.
- No unverified feature promises on public marketing or store descriptions.
