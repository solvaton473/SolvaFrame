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
