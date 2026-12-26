# SolvaFrame 2.0.0 release checks

26 December 2026

The order API requires verified accounts, derives identity from the session and uses a server-only table. The checkout service checks publication and the active workspace, recalculates totals and validates the status sequence. Local tests cover pricing, invalid codes, duplicate submissions, ownership, order transitions and gallery event checks. The service worker stores no private responses.

Two disposable accounts with administrative email verification exercised the release candidate and live backend, including a temporary public listing, a discounted request, manual payment entry, fulfilment, reporting and a buyer receipt. No actual payment or email delivery was tested.

Use one editor at a time. Updates check timestamps but simultaneous writes are not transactional. Download events are best effort. Payment records are manual and the service order ledger needs separate backup. This is a targeted release review, not an independent audit.

---

# SolvaFrame 1.7.5 security review

26 December 2026

## Scope and evidence

This was an internal defensive review of the browser app, studio-service source, live Appwrite permissions and supported workflows. The checks used temporary Appwrite accounts and synthetic media. The site candidate ran in Chromium against the live backend. The remaining matrix used local fixtures. This review does not certify the application or replace independent penetration testing.

| Area | Evidence and changes |
| --- | --- |
| Identity and authorization | Live signed-out and wrong-account visits stopped before gallery access. The intended verified account passed the password gate. The studio listed sessions and ended a second test session. Email-code retry and Google callback were simulated. No customer mail was sent. |
| Appwrite configuration | Workspace, gallery, portal and showcase tables have row security and verified-user creation. The service and booking tables have no direct client permissions. The media bucket has per-file security, verified creation, encryption and antivirus enabled. These settings do not prove scanning or encryption of every individual object. |
| Functions | studio-service runs with users-only execution, row read/write scopes and logging disabled. It checks the session account, verified email and record owner. The existing expiry service allows public execution without row scopes. Its deployed configuration and normal expiry flow were checked. Its implementation was not included in this source checkout. |
| Reviews | New links grant review access only after verified recipient checks and opening the encrypted index. Paid gallery UI withheld photos and reviews until unlocked. Separate delivery histories were confirmed live. Local tests covered invalid identity, indices, receipt, expiry, reviewer permissions, owner access and cleanup. Responses are private service records visible to the authorized studio and recipient, not end-to-end encrypted messages. |
| Sessions and privacy | The live account-log endpoint returned 404. It was replaced by a browser-local history of observed session times. The gallery log records verified directory requests before password or payment checks, not proof of viewing or payment. No link secrets or passwords are placed in these logs. |
| Branding, domains and email | Hostname preferences cannot change private destinations without a deployment allowlist. Only explicitly selected public brand fields enter new snapshots. Mail remains review-only until an operator sends it. The real-account run checked a personalized draft without sending. |
| Media and recovery | The live run used sample photos and a silent MP3 fixture. Local tests covered multipart integrity, cancellations, selection ZIPs, paid, view-only and older links, gallery and portfolio layout, booking and restore guards. This release did not repeat a full 20 GB transfer. Recovery refuses to overwrite saved brand preferences. |
| Cleanup | Both temporary links were revoked. The QA workspace, eight stored media objects and both disposable accounts were removed and their absence verified. |

## Operational limits

- Reissue older links to gain the new controls. Revocation cannot erase downloaded copies, screenshots or media already open on another device.
- Reviews and access times use bounded histories with best-effort cleanup. Simultaneous edits can overwrite a prior update. These records are not an immutable audit trail. Workspace backups do not include server review history.
- Sign-in alerts are in-app. Browser sessions, gallery shortcuts and original files should be protected on shared devices. Do not forward shortcuts or share a password in the same message as its link.
- Custom DNS, mailbox delivery, native phone installation, actual payment settlement and independent security certification were outside the live test. All payments remain manual.
- Before further rollout, validate any new domain with the studio owner, check the production consent screen and mailbox flow, and rehearse recovery using separately held original media.

---

# SolvaFrame 1.0.1 release review
26 December 2026

This is a defensive implementation and configuration review with functional release checks. It is not an independent penetration test or a security certification.

## Changes

- Restrict browser access to the dedicated studio origin. Require verified accounts to create cloud workspace records, gallery directories, client portals and media. Recheck private row permissions on saves.
- Check new media file headers, retain per-part SHA-256 checksums and verify downloads and exports. New originals use 16 MB parts. Existing 50 MB parts remain readable. Checksums detect changed content against stored metadata. They do not certify a file is safe.
- Limit submitted portal metadata and validate expiry, selection and response values. Re-encode new public portfolio previews, leaving originals unchanged. Republish previously published portfolios to refresh images.
- Support recovery into an empty private studio after account, linked media and revision checks. Do not reactivate old sharing links. Keep original files and record backups separately. Revocation of existing live links remains a separate operation.

## Evidence

| Check | Result |
| --- | --- |
| Two temporary Appwrite accounts, independent sessions | Passed |
| Other account reading private records or media | Access denied |
| Client response received and invitation revoked | Passed |
| Multipart video, 55,657,416 bytes | Download matched the source byte for byte, with legacy and revised part sizes |
| Cancel after first upload chunk | Partial object absent |
| Restore a test client and quote, then reload | Passed |
| Wrong-account and nonempty-workspace restore | Both rejected |
| Sign out and request current account | Both sessions returned HTTP 401 |
| Published static assets | Six files matched the release build |

The live account tests used synthetic identities marked verified by the project operator and temporary password sessions. Testing included the candidate frontend connected to the live project and a separate public deployment check. Mocked integration tests also cover plan approval, contract signing, duplicate payment references, proof responses and restore guards.

## Remaining release checks

Independently check Google and email-code delivery, the owner's administrator login, mobile file pickers, very large transfers and disaster recovery when original cloud storage is unavailable. Keep a single editor per studio. The revision check is not an atomic transaction. Storage plan limits are interface checks and the provider quota is shared. Individual gallery links are transferable. Use gallery passwords and expiry, and revoke links separately from portal access.
