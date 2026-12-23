# Test CodePocket with one computer and one Android phone

The computer runs the private standalone server and account A. Account B joins from the phone. Use an empty test project. Set aside 20 minutes. You do not need a model subscription, an API key for AI, a rented server or repository write access for this test.

## Prepare the private host

Use Node 24, npm, Git, a computer that can stay awake and Android 10+ with a current WebView. Both GitHub accounts must have different verified primary email addresses. Adding someone to the GitHub repository does not set up the server or give access to its private projects.

One option for a personal, noncommercial test is [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve) on the [free personal plan](https://tailscale.com/pricing) if eligible. Check the terms before use. Connect both devices to the same private network and limit access to the testers. Use your existing private HTTPS reverse proxy instead if you already have one. Keep the app local to the computer. Never expose the demo server or use a public tunnel for this test.

1. Check out the reviewed team-control code containing this file. Run `npm ci` in the project directory. Use a fresh folder without a previous database.
2. If using Serve, run `tailscale serve 3000` on the computer and leave it running. Follow the private network's HTTPS setup prompts. Use the displayed HTTPS origin without a trailing slash. The device hostname can appear in public certificate logs, so avoid personal information in it. Use **Serve**, never **Funnel**. Other private proxies must preserve the original Host and Origin and forward to 127.0.0.1 port 3000.
3. Register a GitHub App for your test, using that HTTPS origin as the homepage and the same origin plus `/login/return` as its user authorization callback. Allow both test accounts to authorize the app. Enable account email read access. Webhooks, repository sync and write permissions are unnecessary for this exercise.
4. Create an ignored `.env.local` in the repository root. Set the following names **on the computer only**. Keep actual credentials out of messages, screenshots and commits.

| Setting | Local value |
| --- | --- |
| APP_ORIGIN | Private HTTPS origin, no path or explicit port |
| POCKET_LOOPBACK | 1 |
| GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET | The GitHub App's OAuth client details, entered privately as two settings |
| GITHUB_USERS | The two GitHub usernames separated by a comma |
| LOCAL_AI | off |

5. Run `npm run check:live -- --bootstrap`, then `npm start`. Open the private HTTPS address on the computer, sign in as A, create a blank project and copy its project ID from the project URL. Set `POCKET_CODEX_PROJECTS` to that ID in the same local settings file. Leave `POCKET_CODEX_MODEL` unset. Restart with `npm start` and sign in again. A restart ends all active sessions.
6. In another terminal run `npm run check:live -- --probe`. This checks settings and requests the pairing page without credentials. It verifies the redirect without following it. It cannot establish actual GitHub login, project membership, or phone connectivity.

## Run and record the test

| Step | Expected evidence |
| --- | --- |
| A opens the project, adds a heading to index.html, waits for Synced and opens Chat → Team Codex → Start shared chat. | A posts a unique phrase and “Add a Join button below the heading” under Contribute from my account. |
| B opens the preview APK, selects an unused profile, enters the private HTTPS address and signs in with GitHub. | Verify B's username before entering the one-use code in the app within two minutes. Set a private 6–32 digit PIN. Sign out of CodePocket in the phone browser after pairing. On a shared device also sign out of GitHub. B can unlock the phone profile and cannot see A's private project yet. |
| A selects Add teammate, identifies B by verified primary email, and chooses Add and pass control. | Confirm that B should have project-wide edit rights and inherited chat access before proceeding. B refreshes the project list, opens the project and the same chat, reads the phrase and sees their own name in control. |
| B edits index.html, waits for Synced and posts a completion note. | A sees the Join button in Preview without reloading and sees B's note. Control identifies the lead. Both editors can still edit. |
| B locks the profile, returns and unlocks it. A takes control back, then removes B using the project Invite menu. | B cannot reload the project or use the old connection. Any active shared session may be cleared. Sign out of the workspace and forget the test profile. |

For the separate **two-Codex-client** check, connect each approved client to its own account as described in [PARTNERS.md](PARTNERS.md). Verify each can read the agreed phrase, B can edit the file with project permission, A sees the changed revision and B's attribution, and B loses access after removal. Android WebView alone tests the editor, not a second Codex client.

Record the tested Git revision, Android and WebView versions, which steps passed and the first unexpected result. Omit private project data, addresses, codes, PINs and tokens. After testing, stop the server and private proxy, and remove test access. Do not distribute preview signing keys or use the preview APK for production.
