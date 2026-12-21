# SolvaFrame v0.7.0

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

Sign in, upload media, and select Share link on a gallery. Each gallery has one active snapshot. Revoke it to change modes, change clients or replace the snapshot. Anyone holding a valid link can forward it. Revoking deletes the encrypted copies. It cannot recall screenshots, saved downloads or copies already fetched.

- View only produces watermarked JPEG proofs and up to 20 seconds of silent watermarked video per supported video of 500 MB or smaller. A browser with WebM recording support is needed to generate video proofs.
- Download originals includes the original bytes and embedded metadata.
- Paid access displays the amount in EC dollars and seller instructions. The seller independently verifies payment and sends the separate code using Manage link. This is manual delivery. The code is reusable for that snapshot.

The owner stores a link record in their private workspace. Opaque .sfshare copies are publicly readable encrypted data, with owner-only update and delete permissions. AES-GCM binds each encrypted object to its ID. The URL fragment carries the snapshot key. Paid media requires the independent unlock code. Shared copies consume additional storage and bandwidth. Interrupted sessions can leave orphaned copies. Keep originals backed up.
