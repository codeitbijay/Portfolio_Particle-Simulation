# Security Specification & Payload-First TDD (`visitor_consents`)

## 1. Data Invariants
1. **Default-Deny Catch-All**: Any collection or document path not explicitly matched (`/visitor_consents/{consentId}`) is denied for all reads and writes.
2. **Append-Only Audit Integrity**: Visitors may create a new `/visitor_consents/{consentId}` document only when `consentId` matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every required field is present, no unknown/shadow fields exist (`hasOnly`), every string respects the exact `maxLength` bounds declared in `firebase-blueprint.json`, `decision` is strictly `'accepted'` or `'rejected'`, `deviceType` belongs to the strict enum allowlist, and `createdAt == request.time`.
3. **Immutable History**: `allow update: if false;` prevents any visitor or attacker from mutating recorded consent entries after creation.
4. **Strict Owner-Only PII Isolation**: Because accepted records contain visitor IP, approximate geolocation, and optional visitor names, `allow get`, `allow list`, and `allow delete` are strictly restricted to the verified site owner (`request.auth != null && request.auth.token.email_verified == true && request.auth.token.email == 'imbijaypal016@gmail.com'`).
5. **Zero-Cost List Guard**: `allow list` never invokes `get()` or `exists()`, eliminating O(n) read amplification while blocking all non-owner queries.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection (Create)**: Valid payload plus ghost field `isAdmin: true` -> MUST be `PERMISSION_DENIED`.
2. **Email Spoofing (Read/List)**: Authenticated user with `email: 'imbijaypal016@gmail.com'` and `email_verified: false` -> MUST be `PERMISSION_DENIED`.
3. **PII Blanket Read (Get)**: Authenticated non-owner (`other@example.com`, `email_verified: true`) attempting `get` on `/visitor_consents/consent_1` -> MUST be `PERMISSION_DENIED`.
4. **Unauthenticated List Scrape**: Signed-out visitor attempting `list` on `/visitor_consents` -> MUST be `PERMISSION_DENIED`.
5. **Non-Owner Delete Attempt**: Authenticated non-owner attempting `delete` on `/visitor_consents/consent_1` -> MUST be `PERMISSION_DENIED`.
6. **Post-Create Mutation (Update)**: Any client (even owner or visitor) attempting `update` on `/visitor_consents/consent_1` -> MUST be `PERMISSION_DENIED`.
7. **Forged Client Timestamp**: Create payload with client-fabricated `createdAt` not matching `request.time` -> MUST be `PERMISSION_DENIED`.
8. **Invalid Decision Enum**: Create payload with `decision: 'bypass'` -> MUST be `PERMISSION_DENIED`.
9. **Invalid DeviceType Enum**: Create payload with `deviceType: 'Supercomputer'` -> MUST be `PERMISSION_DENIED`.
10. **Oversized String Resource Poisoning**: Create payload with `userAgent` > 320 chars (or `visitorName` > 80 chars) -> MUST be `PERMISSION_DENIED`.
11. **Malformed Document ID Poisoning**: Create at `/visitor_consents/bad..id$with%spaces` or ID > 128 chars -> MUST be `PERMISSION_DENIED`.
12. **Type Confusion / Missing Required Key**: Create payload where `ip: 12345` (number instead of string) or `country` omitted -> MUST be `PERMISSION_DENIED`.
