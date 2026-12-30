# SpliceSense-3X Security Specification

## 1. Data Invariants
- Public visitors can read non-PII catalog and platform configuration collections (`siteConfig`, `announcements`, `targetCompanies`, `conveyors`, `sensors`, `thresholds`, `teamMembers`, `industryLocations`).
- Private PII collections (`adminConfig/recipients`) and operational history (`auditLogs`) are strictly restricted to verified administrators (`isAdmin()`).
- Management reports (`managementReports`) may only be created by verified signed-in users whose `submittedByUid == request.auth.uid`, with initial `status == 'Pending'`. Non-admins may only list/read their own reports (`resource.data.submittedByUid == request.auth.uid`). Administrators may read, update status, and delete reports.
- Administrator mutations require `request.auth.token.email_verified == true` and either the bootstrapped runtime admin email (`tamilarasant2580@gmail.com`) or an existing `/admins/{request.auth.uid}` document.
- Every document write validates strict keys (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` on update), field types, string `.size()` limits, path ID regex `^[a-zA-Z0-9_\-]+$`, and server `request.time` timestamps.

## 2. The Dirty Dozen Adversarial Payloads
1. Unauthenticated write to `/announcements/a1` -> DENIED
2. Unverified email matching admin (`email_verified: false`) writing `/thresholds/main` -> DENIED
3. Non-admin reading `/adminConfig/recipients` (PII leak) -> DENIED
4. Non-admin creating `/managementReports/r1` with spoofed `submittedByUid` -> DENIED
5. Non-admin creating `/managementReports/r1` with pre-approved `status: "Resolved"` -> DENIED
6. Non-admin listing `/managementReports` without owner filter -> DENIED
7. Admin adding shadow field `isVerified: true` to `/announcements/a2` -> DENIED
8. Path ID poisoning (`1.5KB` string or spaces/slashes in doc ID) -> DENIED
9. Oversized description string (`> 1200 chars`) in `/managementReports/r2` -> DENIED
10. Modifying immutable `createdAt` or `submittedByUid` on update -> DENIED
11. Updating or deleting an `/auditLogs/{logId}` entry (tamper attempt) -> DENIED
12. Client-spoofed `updatedAt` timestamp (not `request.time`) -> DENIED
