# SolvaMail 1.0.0

[Open SolvaMail](https://solvamail.appwrite.network/) · [Open SolvaFrame](https://solvaframe.appwrite.network/) · [Solvaton source repository](https://github.com/solvaton473/SolvaFrame)

SolvaMail helps a business design email, organize contacts and prepare follow-ups for review. **This release starts in review mode.** Signing in, importing drafts, activating a workflow and choosing a due date do not send customer mail. The Appwrite sign-in code is separate from campaign delivery.

## First campaign

1. Enter your work email, sign in with the latest code and create a workspace. Use **Workspace** to add a business. Check the workspace selector before importing anything.
2. In **Contacts**, add recipients and record consent only when you have permission. For CSV imports, use UTF-8 with the columns `name,email,tags`. Separate tags within a field with semicolons. The importer keeps the first occurrence of each normalized address, skips existing contacts and ignores the optional exported `consent` field. Select the permission checkbox only if it applies to every new address.
3. In **Templates**, edit a starter or build a message from headings, paragraphs, images, buttons and dividers. Drag blocks or use the move controls. Preview the subject and body. Personalization supports `{{name}}`, `{{email}}` and `{{business}}`. Images and buttons use HTTPS addresses.
4. In **Campaigns**, select the template, check the subject and audience, and choose when the drafts should be due. The interface displays times in Grenada time, UTC−4.
5. In **Review queue**, check each recipient, message and due date. A due date is the earliest eligible dispatch time. In review mode, keep follow-ups in the queue or send them separately through your usual email client.
6. **Analytics** distinguishes provider acceptance from delivery. Open and click counts depend on provider tracking and event availability. Repeated events of the same kind count once per delivery.

A workspace groups records within one verified account. The release supports up to 15 workspaces per account, 500 contacts and 1,000 review items per workspace, and 850,000 bytes of serialized workspace data per account. The administrator view reports account totals and sender readiness. It does not provide access to another studio’s messages.

## Automations

Choose **Automations → New workflow** or adapt a recipe. Pick a trigger and the template for every step. Optional contact tags restrict the new-contact trigger. Step delays are relative to the previous step. For example, a welcome email with a zero-hour delay followed by a three-day wait creates two due times 72 hours apart. A workflow can have up to ten steps, each with a delay of up to 365 days.

Save the workflow and activate it for new events. Adding consent for a new subscriber or importing matching SolvaFrame drafts can prepare follow-ups. For orders and other manually entered triggers, select **Review queue → Record event** and choose a subscriber. Check the queue before resuming a paused workflow. Review the wording and links of any recipe you adapt for another brand. Island Soul’s booking recipe asks you to select a suitable template. Brand recipes do not connect third-party business accounts.

## Bring drafts from SolvaFrame

1. In a verified creator session in SolvaFrame, open **Delivery centre → Choose drafts**. Booking confirmations, appointment reminders, outstanding invoices, gallery invitations and expiry reminders can appear here. You can also use **Review in SolvaMail** from an eligible gallery email.
2. Preview and select up to 25 drafts. Choose **Open in SolvaMail** and keep both tabs open. The initial handoff times out after two minutes. An acknowledgement means the receiving tab has the drafts in memory.
3. In SolvaMail, sign in, select the intended workspace and choose **Review import**. Finish the import before refreshing or closing the tab. Check any generated follow-ups as well as the original messages.
4. If the browser blocks the tab, choose **Download private JSON** and import the original file under **Integrations**. Keep this file private and delete it after use. The import limit is 1,000,000 bytes.

The handoff transfers the selected messages only. It does not mark a draft handled in SolvaFrame, confer marketing consent or continuously synchronize later changes. Before sending, recheck the session, invoice or invitation in SolvaFrame. Private gallery links belong only in the intended recipient’s draft. Share gallery passwords and paid unlock codes separately. Never commit a contact export or private draft file.

## Local verification

Run the following from the repository’s `solvamail/` directory containing this README. Use Node.js 22, npm, a compatible Chromium executable and a shell with tar and GNU sed. Set `CHROMIUM` to the executable path on your machine. If the SolvaFrame static files are in a separate checkout, set `SOLVAFRAME_DIST` to their absolute directory.

```sh
npm ci --prefix server
npm install --no-save --package-lock=false playwright-core
export CHROMIUM="$(command -v chromium)"
node tests/csv.mjs
node tests/core.mjs
node tests/events.mjs
node tests/flows.mjs
node tests/bridge.mjs
node tests/endtoend.mjs
```

The server tests use test credentials and simulated Appwrite and Resend responses. The browser tests exercise the editor, account flows and cross-site handoff with local fixtures. Passing these checks does not confirm inbox delivery, domain verification or real webhook receipt. Opening the unmodified static site directly uses the configured Appwrite project. For development, point it at a separate test project and register the development host there.

## Deployment

The repository contains the main SolvaFrame site as well as SolvaMail. Deploy each site from its own static directory. Keep sender credentials, private files and local dependencies outside both sites.

1. In SolvaMail’s NYC Appwrite project (`6b316f01251f8bd291e1`), enable email-code authentication and register `solvamail.appwrite.network` as a web platform. Confirm the project and endpoint in `dist/app.js` and the connection policy in `dist/index.html`. The verified administrator identity is checked in `server/main.js`.
2. In TablesDB, create database `mail` with tables `accounts` and `delivery`. Both use a required text column named `payload`. Allow enough room for the account data plus its revision envelope. Keep table and row permissions private. The server reads and writes records using its function key.
3. Build the functions archive. The script streams a gzip archive to standard output and includes the same email renderer used by the browser.

   ```sh
   sh build.sh > /tmp/solvamail-functions.tar.gz
   tar -tzf /tmp/solvamail-functions.tar.gz
   ```

4. Deploy that archive to both Appwrite functions on Node.js 22 with `npm ci --omit=dev` and row read/write scopes. The authenticated `mail-core` function uses `main.js`. The public `mail-events` function uses `events.js` at `https://solvamail-events.nyc.appwrite.run`. Restrict core execution to authenticated users. Keep request logging off where private message bodies or unsubscribe tokens could be captured.
5. Deploy `solvamail/dist/` as the static root at `https://solvamail.appwrite.network/`. Separately deploy the repository’s root `dist/` directory for SolvaFrame with its `solvamail.js` integration at `https://solvaframe.appwrite.network/`. The bridge checks the exact origins and the opening window. If either origin changes, update both ends and repeat the bridge tests.
6. Check both public pages, sign in with an approved test account, prepare a synthetic message and verify its recipient in the review queue. Verify the **Review only** badge before using real records. If a release fails, restore the previous known-good site and function deployments together.

## Enable delivery when the sender is approved

A live configuration authorizes one owner and workspace at a time. Keep the scheduler and sending disabled until the business approves a verified sender, the unsubscribe endpoint and the intended audience. Read the account and workspace IDs under **Workspace → Account**. Store all configuration in the appropriate Appwrite function’s environment, outside Git and browser assets.

| Function | Setting | Purpose |
| --- | --- | --- |
| Events | `RESEND_WEBHOOK_SECRET` | Verify signed webhook requests from the dedicated Resend endpoint |
| Core | `RESEND_API_KEY` | Submit email with the authorized sender |
| Core | `MAIL_FROM`, `MAIL_ADDRESS` | Verified From identity and business mailing address for the footer |
| Core | `MAIL_OWNER`, `MAIL_SPACE` | Appwrite user ID and workspace ID eligible to approve deliveries |
| Core | `MAIL_EVENTS_READY` | Set to `yes` only after testing webhook receipt and unsubscribe handling |
| Core | `MAIL_ENABLED` | Set to `yes` only when authorized to enable sending |

Configure the Resend webhook at `https://solvamail-events.nyc.appwrite.run/webhook` for `email.sent`, `email.delivered`, `email.opened`, `email.clicked`, `email.bounced`, `email.complained` and `email.failed`. The event handler verifies signatures and associates events with previously recorded provider message IDs. Bounces, complaints and confirmed unsubscribe requests block further delivery to that address in that workspace. A GET request to an unsubscribe link opens a confirmation page. Suppression requires a POST.

When the sender is ready, enable the **mail-core** schedule at `*/15 * * * *` for a run every 15 minutes. Only explicitly approved, due, eligible jobs qualify. Each run processes at most ten jobs and checks the time budget before starting another. Check the queue and provider records for backlogs. A changed draft, missing consent, paused workflow or suppression can prevent delivery. On **check provider**, reconcile the original request before retrying to avoid a duplicate.

To stop delivery, disable the schedule and set `MAIL_ENABLED` to a value other than `yes`. Apply the updated function configuration and verify the workspace status. Keep the event handler available for prior deliveries and unsubscribe requests.
