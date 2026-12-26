# SolvaFrame v0.9.0

[Open SolvaFrame](https://solvaton473.github.io/SolvaFrame/)

The signed-out local demo uses fictional data. Only the private creator studio uses Appwrite. Sign in with Google or an email code to start an empty workspace. Use a single editor at a time and wait for the saved indicator before leaving. Keep backups of original media. This is a pilot.

## Backend

The NYC Appwrite project 6b29038400219c60c0ce has a web platform for solvaton473.github.io. Table solvaframe/workspaces stores one JSON payload per user ID. Gallery originals use the media bucket with a 50,000,000-byte object limit. Larger originals are saved as a sequence of private objects referenced by an ordered parts array. Keep the workspace and its objects together when backing up. Both resources grant authenticated creation and use individual owner permissions. Portfolio thumbnails are inline in the workspace. The app has no server key. Use a dedicated origin before accepting sensitive client work because other GitHub Pages projects share this origin.

## Google setup

Appwrite manages the Google OAuth client. Keep credentials in the provider settings. The browser checks a tab-specific nonce and exchanges the returned token for a session. Test success, cancellation, session restoration and sign-out with a test user.

## Release checks

Check two users cannot read or modify each other's workspace rows or gallery files. Exercise uploads above 5 MB, reloading, downloading and deleting. Test interrupted saves and storage limits. The demo client and administrator screens confer no private access. Named client accounts, automatic payment verification, marketplace orders, payment processing, payouts and public profiles are outside this private pilot.

## Gallery upload limits

A batch can contain up to 20,000,000,000 bytes. The signed-in preflight also checks CLOUD_BYTES, currently 2,000,000,000 for the Free organization. After verifying a storage upgrade, update CLOUD_BYTES in index.html to match the new capacity and redeploy. Keep PART_BYTES at 50,000,000 to preserve compatibility with existing multipart downloads. Appwrite enforces actual shared usage. The local demo uses the browser's estimated quota.

Keep the tab open during upload. Stop and retry operate at file boundaries in the same open panel. Saved files persist. A lost connection or closed browser can leave unreferenced parts. Check storage before removing any unreferenced objects. For multipart downloads larger than 500 MB, use a browser supporting the File System Access API such as desktop Chrome or Edge. Verify a full upload and downloaded copy using sample media after the capacity change.

## Sharing a gallery

Sign in and choose Client galleries → Create gallery. Select any combination of links, including Create all three links. Leaving all unchecked keeps the gallery private. Enter a price and instructions for paid delivery. Share the free download URL only with people who should receive the originals without payment.

Each new URL opens a waiting page until the first successful upload batch. The browser publishes independent encrypted snapshots after upload, so keep the tab open. Check Manage links to retry a failed publication. Additional uploads stay private. To update one snapshot, revoke that link and create a replacement. Revoke all links before changing the client or deleting media. Legacy v0.7.0 links still work.

The gallery_links table stores an encrypted record per URL with public read and owner-only update and deletion. Each link consumes its own copy storage. Anyone holding a valid link can forward it. Revoking deletes the encrypted copies. It cannot recall screenshots, saved downloads or copies already fetched.

- View only produces watermarked JPEG proofs and up to 20 seconds of silent watermarked video per supported video of 500 MB or smaller. A browser with WebM recording support is needed to generate video proofs.
- Download originals includes the original bytes and embedded metadata.
- Paid access displays the amount in EC dollars and seller instructions. The seller independently verifies payment and sends the separate code using Manage links. This is manual delivery. The code is reusable for that snapshot.

The owner stores a link record in their private workspace. Opaque .sfshare copies are publicly readable encrypted data, with owner-only update and delete permissions. AES-GCM binds each encrypted object to its ID. For new links the URL fragment holds a random seed. The encrypted directory supplies the separate media key after link checks. Paid media requires the independent unlock code. Shared copies consume additional storage and bandwidth. Interrupted sessions can leave orphaned copies. Keep originals backed up.

## Emailing a gallery

Set the optional client email when creating or editing the gallery. A unique matching client name also supplies the saved address if the gallery email is blank. Under Manage links, choose Email client beside the intended link. Check the recipient, access type and preview. The free download link gives full access. Paid messages omit the unlock code. A link sent ahead of publication opens the waiting page and requires no second email.

Direct delivery uses the sender's chosen Gmail account through Google Identity Services. Enable the Gmail API for the Google OAuth client project, add https://solvaton473.github.io as an authorized JavaScript origin, and configure consent for https://www.googleapis.com/auth/gmail.send. Check test-user access or verification requirements before public use. The web client ID is public. Never embed the client secret. The app requests a send-only token on demand and keeps it in memory for the send attempt. A successful Gmail API response indicates acceptance, not final inbox delivery.

Open email app prepares an editable draft via mailto. Complete sending in the chosen mail application. If a send times out, check the Gmail Sent folder before retrying. To test, use a studio-controlled address and a sample gallery.

## Client galleries in v0.8.0

Select a photo from an existing gallery under Cover, password & expiration when creating its links. An empty gallery defaults to the first photo in the first completed batch. Optional protection settings apply to all selected links. Use a strong, unique password and communicate it separately. The app saves a derived key in the private workspace and does not save the password. Paid access still requires the separate payment code. Recreate a link to change its protection settings. Older links keep their original access rules.

Recipients can browse the slideshow, use arrow keys, mark favourites on the current device, and send a selection using Share favourites. The fallback copies the list for a message or downloads a text file. No automatic selection upload occurs. For new proof links, use Manage links to match numbered proofs to original filenames. Download-enabled recipients can export all files or just favourites as a ZIP. For archives over 500 MB, use desktop Chrome or Edge with direct file saving. ZIPs stream one file part at a time, with ZIP64 for large archives.

### Expiry service

The Node 22 Appwrite function sf-expiry runs functions/sf-expiry/main.js with zero API scopes. It wraps encrypted directory bytes and checks the authenticated deadline on the server. Only signed-in callers can seal a new envelope. Keep the secret GATE_KEY variable (32 random bytes in hexadecimal) in Appwrite. Changing it invalidates existing timed links. Expiry blocks new access through the link. It cannot retract downloaded data or previously captured key material. Revoke expired links to remove their stored copies.

## Studio workflow in v0.9.0

1. Add a named client with an email address in the signed-in studio. Use that same unique name on bookings, documents and galleries.
2. Confirm a booking. By default this prepares an invoice draft for a positive price and a contract draft. Choose immediate invoice issue or Skip in the booking form. Completion also checks for missing documents. Session times use Grenada time.
3. Review each draft under Documents. Finish the terms, issue the document, and record any external signatures and payments. Only mark a signature after receiving the signed document. Retain your signed copy separately. No signature capture or payment processing occurs.
4. Open Client portals and choose specific records. New items are private until selected. Review notes and the gallery access level. Send the invitation after checking the recipient, then send the access code through a separate channel. Anyone with both can view the portal. No client account is needed.
5. Selected records update after studio saves. Clients reopen the portal for changes. Record payment on an issued invoice to make its printable receipt available. Revoke individual galleries separately from the portal. Previously saved copies cannot be recalled. The portal locks after 15 minutes of inactivity.
6. Notifications shows upcoming sessions, invoice deadlines, pending bookings and document reviews while the studio is open. Clients can import a calendar file with one-day and one-hour alarms. Actual reminders depend on calendar settings. Reimport after rescheduling. Email is initiated by the studio. There is no background email scheduler.

The client_portals table in solvaframe uses row security and an encrypted longtext payload. Only encrypted snapshots are readable without an account. The URL contains the random record ID. The separate access code stays in the owner's private workspace. The portal excludes studio contact notes, payment references, gallery unlock codes, drafts and unselected items. Use the studio's portal status to check for failed publishes. An older snapshot may remain visible until an update succeeds.
