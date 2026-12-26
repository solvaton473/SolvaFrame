# SolvaFrame v1.0.1

[Open SolvaFrame](https://solvaframe.appwrite.network/)

The root GitHub Pages address forwards to a dedicated Appwrite Site, including existing gallery and portal fragments. Private studio records stay in the original Appwrite project. Browser-only previews and favourites stay on the device and origin where they were created. Use fictional data for the public demo.

## Studio workflow

1. Sign in with Google or an email code. Use one editor at a time and wait for the private save indicator. Finish any retry before closing the tab.
2. Add a client with a unique name and the email they will verify. Book appointments in Grenada time. The Notifications page offers opt-in browser reminders while the app is open. Import the calendar file for alerts one day and one hour before a session. Email drafts require a manual send.
3. Issue quotes, itemised invoices or contracts from Documents. Record deposits in XCD with unique receipt references. SolvaFrame records external payments and produces receipts on settlement. It does not move or verify money.
4. Create a view-only gallery link and upload proofs. Set the photo watermark before publishing. Use Client portals to share only selected records. Send the access code separately. New portals require both the correct verified email and code. Revoke and recreate older code-only portals to upgrade. Individual gallery links are transferable and must be revoked separately.
5. Review the client response against the original version. Refresh Client responses and save or export evidence before changing the record or revoking the portal. A typed signature records consent, name, account, time and a digest of the shared version. This is a pilot, with no claim of certified identity or legal sufficiency.
6. Select published works, customise Portfolio website and explicitly publish the snapshot. Republish edits. All displayed information including the optional contact email and images becomes public. Only use images cleared for public display.
7. Plans & backups shows local storage targets of 500 MB, 1 GB and 2 GB. The underlying cloud quota is shared. These targets are interface checks, not server-enforced user quotas. Changes require approval from Administration. There is no automatic billing.
8. Store the encrypted records backup and its passphrase separately. Check the backup with the same account. Export original media to a separate private location. The ZIP is unencrypted. Use Restore records only from a trusted backup in an empty studio belonging to the same verified account. Confirm the record counts and profile replacement. The restore checks that linked originals are still available. It does not import a media ZIP, republish a site or reactivate revoked links. If cloud originals are gone, preserve the ZIP and use assisted recovery.

## Deployment and verification

Deploy the dist directory as a static Appwrite Site. The studio-service function uses Node 22, verified Appwrite sessions, a private SF_ADMIN_EMAIL environment setting, users-only execution and rows.read and rows.write. Keep the studio_service table private with no client access. The showcases table permits verified creation with row security and individual published snapshots grant public reads. Both use a required mediumtext payload. Keep the original workspaces, gallery_links, client_portals, media bucket and expiry function intact.

Serve dist on localhost port 8183. Run tests/integration.mjs with playwright-core available and CHROMIUM set to the browser executable. The test uses synthetic accounts, the deployed function source and simulated Appwrite storage. Test authentication providers and the administrator session separately in the target environment. Keep independent backups and periodically rehearse recovery. Do not log access codes or gallery URLs.
