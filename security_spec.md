# SuaraKampus Security Specification

## 1. Data Invariants
- Every Firestore document ID (`userId`, `ticketId`, `commentId`, `docId`) matches `^[a-zA-Z0-9_\-]+$` and has length `<= 128`.
- PII (`email`) is strictly isolated in `/users/{userId}/private/{docId}` and readable only by the owner or verified admin.
- Public `/tickets/{ticketId}` documents never contain raw emails, phone numbers, or passwords.
- Non-admin users cannot self-assign `role: "admin"` or `role: "staff"` during user profile creation or update.
- Every `create` and `update` on `/tickets/{ticketId}` is validated by `isValidTicket(incoming())`, enforcing exact key allowlists, enum membership, string lengths, and numeric bounds.
- `ownerId`, `ticketCode`, and `createdAt` are immutable after ticket creation.
- `createdAt` and `updatedAt` must equal `request.time`.
- `list` queries on `/tickets` explicitly check `resource.data.isPublic == true || isAdmin() || (isSignedIn() && resource.data.ownerId == request.auth.uid)`.
- Once a ticket reaches terminal status `Selesai`, non-admins cannot reopen or alter its status.
- Upvotes in `/tickets/{ticketId}/supports/{userId}` require `userId == request.auth.uid` and verify parent ticket existence via `exists(...)`.

## 2. Dirty Dozen Malicious Payloads
1. **Identity Spoofing on Ticket Create**: `ownerId` set to another UID (`"victim_uid"`). -> DENIED
2. **Unverified Admin Email Spoof**: Token has admin email but `email_verified: false`. -> DENIED
3. **Shadow Field Injection on Ticket Create**: Extra field `isVerified: true`. -> DENIED
4. **Self-Assigned Admin Role**: Creating `/users/{uid}` with `role: "admin"`. -> DENIED
5. **PII Blanket Read**: Non-owner reading `/users/{otherUid}/private/info`. -> DENIED
6. **ID Poisoning**: Creating `/tickets/{1500-char-invalid-id}` with spaces/special chars. -> DENIED
7. **Timestamp Forgery**: Setting `createdAt` to a client-provided past date instead of `request.time`. -> DENIED
8. **Invalid Category Enum**: Creating a ticket with `category: "HackedCategory"`. -> DENIED
9. **Oversized Description**: Ticket `description` > 2000 characters. -> DENIED
10. **Status Shortcut by Non-Admin**: Student updating another user's ticket `status` to `"Selesai"`. -> DENIED
11. **Value Poisoning on Support Count**: Updating `supportCount` with a string `"999"` or jumping by +100. -> DENIED
12. **Terminal State Tampering**: Non-admin changing a `"Selesai"` ticket back to `"Menunggu"`. -> DENIED
