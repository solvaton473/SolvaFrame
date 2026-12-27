# SolvaFrame v2.0.6

[Open SolvaFrame](https://solvaframe.appwrite.network/)

The root GitHub Pages address forwards to a dedicated Appwrite Site, including existing gallery and portal fragments. Private studio records stay in the original Appwrite project. Browser-only previews and favourites stay on the device and origin where they were created.

## SolvaMail integration · 2.0.6

Verified creators can select booking, invoice and gallery messages under **Delivery centre → Choose drafts**. Review the recipient and content, then open [SolvaMail](https://solvamail.appwrite.network/) to choose a workspace and save selected drafts. No client messages are sent during import. If the window is blocked, use the private JSON transfer. Keep invitation links private, and share passwords and payment codes separately.

Read the [SolvaMail 1.0.0 guide](solvamail/README.md) for the separate deployment, delivery settings and tests.

## Action feedback and gallery access · 2.0.5

The studio shows a saving message while a workspace update is pending. Retry appears on failures. Check the Client portals warning if publication did not finish. Uploads report saved files, and favourites distinguish local selection from responses submitted to a studio.

In Client galleries, choose Password & expiry for new link defaults. Each creator can require a password of their choice (10–128 characters) or choose No password. Each link can have a date and time in the creator’s device time zone or No expiration. New links use no expiry unless a default number of days is configured. Use Manage links → Password & expiry to change active links without changing their URLs. Leave a current password blank when only changing expiration. Shared invitations still require the verified recipient, and paid files still require an unlock code. Revoke links to withdraw access. Downloaded copies cannot be recalled.

## Calendar · 2.0.4

[Open the studio calendar](https://solvaframe.appwrite.network/?studio=calendar). Use Month or Agenda, select a booking status or jump to a date. All studio times use Grenada local time. Confirmed sessions with start and end times support one-time Google Calendar links or Apple Calendar files. One-time exports include the service name.

For ongoing updates, open Link calendars and issue a private link for each provider. Copy the Google link into Google Calendar on a computer under Other calendars → Add → From URL. For Apple use Open Apple Calendar and confirm the subscription. Only confirmed time blocks appear. Changes follow the calendar provider’s refresh schedule. External changes never modify studio bookings. Anyone holding the link can read busy times. Replacing or disconnecting a link stops future reads. Remove old subscriptions in the provider as well.

The calendar directory deploys separately as the SolvaFrame Calendar Next.js site with SSR, rows.read only, logging off and uncached responses. No static API keys are needed. Workspace records contain only subscription hashes. Backup exports omit those hashes. Run tests/calendar.mjs with the dist server on port 8183 and CHROMIUM set to the test browser.

## Gallery creation · 2.0.3

Required names are labelled during setup. If a field is invalid, the form identifies it beside the submit button and reopens any collapsed settings containing errors.

## Commercial galleries · 2.0.2

[Manage client galleries](https://solvaframe.appwrite.network/?studio=galleries) with your verified studio account. The public demo and its role selector have been removed from the sign-in flow. Old browser-only samples remain local. They are never copied to a commercial studio automatically.

Choose **Client galleries → Password & expiry** to set the default for future links. Choose **Access, password, expiry & pricing** while creating a gallery, or use **Manage links** on an existing gallery. Verified email is required in both modes. Paid links retain their unlock code. Existing verified links keep their settings until edited. Revoke and replace legacy links without email verification. Password changes affect future opens only.

[Client access](https://solvaframe.appwrite.network/?requests=mine) includes private gallery links, bookings and purchases. Clients can open the original invitation or paste it into the homepage. Signed-in studios can also use **Open a client gallery** on Overview. The link stays in the browser fragment. Only paste a private link on a trusted device. Never publish a client link.

Sign in with the invited email. For password-protected galleries enter the separate gallery password. Paid links also require the studio’s unlock code. Open a photo to see permitted download options. Tapping the slideshow photo pauses playback while choosing files. Proof-only links offer no download control. Ask the studio to replace expired or revoked links. Opening a previously saved copy cannot be prevented.

The launch adds a Caribbean photography illustration, client order history navigation and tests in tests/launch.mjs. The browser tests for gallery handoff use simulated login. Real-account QA uses temporary accounts and generated sample assets. No automated reminders or payment processing are enabled. Publishing portfolios, enabling bookings and opening stores remain individual studio decisions.

## Studio 2.0

* **1.8 · Photography store** — Create up to 24 digital products, prints, albums or packages. Enter prices in XCD, add optional private discount codes, set fulfilment terms, open the store and publish the portfolio. Republish after changing prices or terms. Closing blocks checkout on sync. Republish to remove the listing. New gallery snapshots can link to the store.
* **Orders** — Clients sign in, describe their selection, review the server quote and submit. Check availability before accepting. Record payments and refunds only after independently checking funds. Prepare downloads from a dedicated gallery containing only purchased files. Share the password separately. Record fulfilment manually. Buyers can revisit [My requests and purchases](https://solvaframe.appwrite.network/?requests=mine). Refunds do not revoke previously shared links. Revoke them separately.
* **1.9 · Insights** — Choose a date range for dated receipts, refunds and sessions. Load gallery activity on demand. Names may group unrelated clients. Gallery events are approximate and limited to recent activity. Desktop backup covers the workspace, excluding the separate service order ledger. Restored stores start closed.
* **2.0 · Studio** — Search the menu, manage due dates in Studio tasks and choose Install app from Overview. The web app needs a network connection. No native app store release or automated email delivery is included.

The service requires a private photo_orders table with no client permissions, row security off, required studio and buyer strings (36 each), payload string (6000) and key indexes on studio and buyer. Run node tests/store.mjs and node tests/reviews.mjs. For tests/commerce.mjs serve dist on localhost port 8184, install playwright-core and set CHROMIUM to your Chromium executable.

## Accept a first commercial booking

1. [Open booking setup](https://solvaframe.appwrite.network/?setup=bookings) and sign in with a verified account. Each studio chooses whether to accept requests. Existing portfolios stay closed by default.
2. In **Customise**, choose a page name and a public contact email if desired. Use **Manage work** to mark at least one portfolio item as Published. Only select work cleared for public display.
3. In **Booking settings**, choose **Open**. Enter up to twelve service names with minutes and XCD prices. Use zero for a custom quote. Explain your deposit, cancellation and delivery terms. Save, wait for the private save indicator, then choose **Publish page**. Share the resulting portfolio URL. Editing service settings pauses intake until you republish. Closing intake stops new submissions without cancelling existing bookings.
4. Clients sign in, choose a service, supply a date and start time in Grenada time, and agree to share their name, verified email and brief. A person can submit once per studio per date. [My requests](https://solvaframe.appwrite.network/?requests=mine) shows status across portfolios.
5. Check **Booking inbox** and refresh for updates. Decline or add the request as pending. Use **Review booking** to confirm the time, final XCD price and paperwork. Pending requests do not reserve the slot. Agree any changes directly before confirming. If syncing fails use **Update client status** after saving the workspace.
6. Review and issue the draft contract and invoice in **Documents**. Share only the intended records through **Client portals**. Send the separate access code yourself. Confirm funds independently before recording a deposit, payment or releasing originals.

Request updates appear inside SolvaFrame. No automatic email or payment processing is enabled. Use one studio editor at a time. Keep private information out of public terms and avoid sensitive details in the request brief.

The booking_requests table is server-only. It has required varchar columns studio (36), requester (36) and payload (4096), and key indexes on studio and requester. Use the existing studio-service function. Run node tests/bookings.mjs for an isolated workflow check.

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

## Public booking requests

SpiceFrame Studios accepts requests from verified clients through its published portfolio. There is no client cap. Duplicate requests from one account to the same studio for the same date are blocked. For requests marked quoteRequired, the client must accept the current quotation in My requests. Issue a linked invoice, record any agreed deposit received outside the app, and confirm in Booking inbox. Offline approval alone cannot confirm these requests.

## Invitation-only pilots

Pilot studios see five single-use messages in their private booking setup. Each message carries a private link. Send each to one intended recipient and avoid public channels. Anyone who receives the link can use it after signing in. A submitted request consumes that invitation even if the studio declines it. A copied link remains valid until used or the studio pauses intake. The invitation panel tracks submissions, not message delivery.

The client requests a time, then the studio reviews scope and prepares a quote. Set the agreed amount and record the deposit agreement before confirmation. No automatic charges, deposits or emails are sent. Keep backups private because they can contain unused invitation links.

### Quotation and manual deposit

Add the request as pending, then use Prepare quotation in Booking inbox. The client opens My requests, reviews the session and accepts the quoted total, required deposit and terms. Refresh the inbox after acceptance. Issue the invoice and record funds received externally, using a unique receipt reference. Review booking and confirm after the required deposit is met. The same invoice carries forward. Use Sync quotation and payments to retry a failed status update. Revised quotations require new acceptance. Existing offline agreements can still be recorded directly before any in-app quotation is shared.

Run node tests/booking-login.mjs with the local test server and Chromium configuration above. This simulates email-code retries and Google callbacks. Provider consent and inbox delivery require live verification.

### Client gallery display

In Client galleries, choose Customize display. Preview the theme, layout, image fit, cover height and title style. Add a short client-facing message and choose the interval for the slideshow. Preview tiles use small photos when available and placeholders otherwise. Cover photo selection stays in link settings.

Saving applies the design to future links for that gallery. Select the checkbox to update active share links on the next open. This updates the encrypted display settings while keeping the original file selection and access controls. Older direct links keep their original design. Clients can switch layouts during viewing without changing the studio default.

Run node tests/gallery-display.mjs alongside the local browser tests.

## Design controls in 1.2.0

Choose Customize display on a client gallery. Start with Coast, Noir or Grove, then adjust the cover style, title, spacing, crop, photo shape and slideshow duration. Choose the cover photo in link settings. Updating existing links is optional.

Choose Design portfolio under Portfolio. Select published work for the cover and optional studio logo, check the phone preview and save. Edit or reorder individual pieces in Portfolio. Use Publish page under Portfolio website to apply changes to the public snapshot. Private galleries stay separate.

Run tests/portfolio-design.mjs and tests/gallery-display.mjs with Playwright Core, CHROMIUM set to a browser executable and dist served at http://localhost:8183/.

## Uploads and previews in 1.3.0

In a gallery choose Upload media, add files or a folder, then choose one photo setting. Original preserves bytes. High, Balanced and Web cap the long edge at 4096, 2560 and 1600 pixels with browser quality settings of 94%, 87% and 80%. No upscaling. Smaller versions are still images without the camera metadata. Videos are unchanged. Download links deliver the version uploaded. Retain your own originals.

Keep this tab open. Pause takes effect after the current file. Stop interrupts at a transfer boundary. Retry remaining keeps saved items and restarts unfinished files in this dialog. Close or reload discards the queue. The input limit is 20 GB per selection including additions. Actual capacity depends on your plan and free space. Queued share links wait for the batch to finish.

Private gallery cards and photo tiles load as they approach the screen. Photos over 150 MB require downloading. Large portfolio images are automatically resized to fit the existing 1.5 MB per-image budget. Portfolio work stays separate from gallery uploads.

Run tests/uploader.mjs with the same browser configuration as the design tests. It uses local demo storage and simulated cloud transfers.

### Transfer recovery in 1.3.1

The 20 GB limit counts selected source bytes. A signed-in studio also needs space for the uploaded versions, including unchanged videos. Original mode checks available studio storage before starting. The current plan targets are 500 MB, 1 GB and 2 GB. None can store a full 20 GB original batch.

Keep the dialog open for recovery. Retry remaining restarts interrupted files. Retry saving syncs the gallery after a completed transfer without sending that file again. If a save response was lost, SolvaFrame checks the private workspace payload before retrying. Different edits from another session still trigger a conflict.

Large originals use 16 MB storage segments. Continuation segments are binary objects with the same owner permissions. The gallery retains the source filename, format and per-segment integrity checks. Existing files remain readable.

## Covers and file groups in 1.4.0

Open a gallery and choose Cover & groups. Choose a cover from the gallery, create or rename groups, order them with the arrows and move selected files together. Each file belongs to one group or remains ungrouped. Removing a group keeps the files. Choose Group order as the default sort to arrange the collection by group.

A saved design applies to future shares. Opt into updating eligible active links to refresh their presentation. Individual cover overrides take priority. Groups filter the files in a link and do not restrict access. Create a separate gallery to limit which files a client can see.

Use Select on tiles, then open a photo to access the download menu. Choose the current file, a named group, selected files or all files. ZIP downloads span the entire shared collection for the chosen scope, independently of the current filter. View-only shares have no downloads. Paid shares require unlocking.

In Portfolio choose Design portfolio. Upload a separate cover or select a published photo. Save the design and publish the page to update the public site.

Run tests/collections.mjs and tests/gallery-display.mjs for organizer, cover, proof and download checks.

## Create with media in 1.5.0

Choose Create gallery. Add files or a folder, choose a cover, assign groups and select a display preset, file order and quality. Create & upload starts the existing batch uploader. You can also create an empty gallery. Sharing remains optional. Requested links for a batch wait until its transfers complete.

Under Portfolio, choose Create portfolio or Add work to create one draft per photo. Multiple photos use resized portfolio previews. Enable the companion gallery for client delivery, video files and gallery quality controls. Its access is private by default. The portfolio design checkbox controls whether the design and selected cover also apply to your portfolio. Only published works appear on the public page after publishing.

Run tests/create.mjs with the same local setup as the other browser tests. Paid sharing is simulated.

### Creation and sharing checks in 1.5.1

The selected cover and first three photo previews load even when the file list is below the visible part of a mobile form. Larger selections continue to load thumbnails on demand. Uploading another batch in the same dialog keeps a single Manage links action. The All files control now reflects an active group filter.

The live QA run used an isolated studio and synthetic images and video. It covered the three password-protected sharing modes, manual paid unlock, individual files, group and selection ZIPs, a later private upload, presentation updates on existing links, portfolio drafts and temporary publication. No payment processor was used.

### Gallery cards in 1.5.2

Each card shows the cover and name. Hover or use Tab to reveal actions. Tap the cover on touchscreens. Press Escape or tap outside to dismiss. Client and review details appear inside the gallery.

### Gallery and portfolio previews in 1.5.3

Cards show the cover and name. Hover or use Tab to reach the controls. Click or tap the cover or name for a full preview, then use Options to manage the item on touchscreens. Gallery previews support group filtering and arrow keys in the media viewer. The studio portfolio opens with the selected work and includes private drafts. Choose Published only to see the public selection. Previewing does not create a link or publish changes.

### Mixed designs in 1.6.0

Choose Customize display for a gallery or Design portfolio for your site. Select Mixed under Layout, then choose up to three rows. Try Editorial, Lagoon or Bloom for a starting point. The sequence repeats in display order and adapts to the available width. Filters recalculate the rows. Full image preserves uncropped photos within each frame.

Save the design. To change existing gallery links, select the active link update option. Publish the portfolio again when you want visitors to see its new design.

### Gallery access and preview fixes in 1.6.1

The studio applies mixed rows when the gallery first opens and after filtering. Legacy gallery links created before 1.7.0 do not require an account. Anyone with a full view or download link can use it unless password protection is enabled or the link is expired or revoked. Paid photos also require the unlock code. Send passwords separately. Revocation prevents new visits and cannot recall copies already saved.

### Private gallery delivery in 1.7.0

New view, download and paid links require a verified Appwrite session for the invited client email. Signed-out visitors can request an email sign-in code. A separate gallery password is required by default. The studio may explicitly select email-only verification. Paid galleries still require their unlock code.

Enter the invited email when creating links. Deliver passwords separately. Revoke and recreate a link to change the recipient or upgrade a legacy link. Existing links retain their original access rules, even after display changes. Revoking a link blocks new opens but cannot recall saved files.

Deploy studio-service before the site. Keep gallery_links row security enabled and table permissions limited to verified creation. New directory rows grant direct access to the owner only. The galleryDirectory action checks the verified account against the stored invitation and returns only the encrypted directory and protection settings. Run tests/bookings.mjs, tests/gallery-login.mjs, tests/gallery-display.mjs and tests/create.mjs to check authorization, sign-in, legacy delivery and sharing defaults.

## SolvaFrame 1.7.1–1.7.5

- **Security centre** lists current sessions and allows remote sign-out. The studio checks for new sessions when it opens and every two minutes while visible. The last 20 session start times observed on this browser are stored locally. New private deliveries default to 30 days. Select another expiry under Studio branding or adjust a link before creation.
- **Gallery Designer** supports draggable Mixed rows, tap controls, group sections and Fade, Cinema and Cut transitions. Add a group introduction in Cover & groups. For new deliveries, choose an MP3 you have rights to use (up to 12 MB) with the photo upload. It is included in the encrypted snapshot. Choose Music inside the viewer. If the page is reloaded before the link is built, reselect the soundtrack when recreating the delivery.
- **Studio branding** configures the studio logo, email greeting, signature, white-label option and photo watermark position, size and opacity. Republish a portfolio to update it. Existing gallery files stay unchanged.
- **Gallery responses** let verified recipients save favourites, comment on a photo, request changes and approve a selection. Look in Delivery centre for the latest 40 entries per new link. Existing snapshots need new links for feedback. Invite another photographer through Manage links with proof or download access to that snapshot only. The studio retains editing and billing control.
- **Delivery centre** calculates session reminders, pending balances, new gallery invitations and three-day expiry notices. Review the address and text, then explicitly send or open an email draft. Mark handled to dismiss a draft. No provider, timer or background job sends mail.

During creation, Check duplicates & sharpness compares normalized previews and flags low-detail images. Nothing is removed automatically. Transient transfer failures get at most two retries while the upload tab stays open. Expired galleries move into the Archive view without freeing storage. Restore brings back the card and leaves expired links closed. Save to phone prepares a home-screen shortcut on supported browsers. It includes the private link, requires internet and does not cache gallery files.

### Hostname setup

A saved hostname is a preference only. After the owner verifies DNS, configure the Appwrite Site hostname, certificate and project web platform. Add the confirmed hostname to studioHosts in dist/delivery.js with the verified studio account ID as owner and published portfolio slug as slug. Redeploy and check the HTTPS root, portfolio and authenticated gallery on that hostname. Remove the mapping before releasing the domain. Never redirect a private link to an unverified hostname.

Run tests/reviews.mjs and tests/delivery-centre.mjs alongside the original regression suite. See SECURITY-REVIEW.md for coverage and limitations.
