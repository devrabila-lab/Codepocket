# Add someone halfway through a project

This preview shares one CodePocket conversation and one set of files. Start alone, leave a decision or a request in the thread, and invite the person who can finish the next part. Each collaborator can work from their own editor or a compatible Codex client. A shared link to a private Codex Cloud task does not import its messages, tool history or running process.

## Try two people locally

Use Node.js 24 and npm. Run `npm ci` then `npm run demo -- --partners`. Keep the demo on loopback. Anyone who can reach it can pick an identity. It uses a separate demo database and no model, login or API credits.

1. Open http://127.0.0.1:3000/demo?as=alex in a normal window. Choose the sample project or create one, edit a heading in index.html and wait until synced.
2. Open **Chat → Team Codex → Start shared chat**. Under **Contribute from my account**, post “Keep the heading. Add a Join button underneath.” Choose **+ Add teammate**, enter **sam@demo.test**, choose **Frontend** and **Add and pass control**. Copy the link.
3. In a separate private window, first select http://127.0.0.1:3000/demo?as=sam then open the copied link in that window. Read the earlier chat and check who has control. Close the panel, open Code, add the button and wait for sync. Post what changed. Verify Alex's Preview and the earlier chat. The owner can take control back. Use separate browser profiles for more than two people.
4. To try an optional shared model, install a compatible Codex CLI, run `npm run setup:ai` and use `npm run demo -- --team-codex`. This downloads a small local Qwen model. It can be wrong. One person can steer or stop a local turn at a time. No account or model is required for direct edits.

## Use independent logins

Use the [standalone GitHub App setup](README.md#team-setup-on-your-own-host) on a single HTTPS server with persistent SQLite storage. Restrict the host allowlist to the team's GitHub logins. Only enable repository write permissions if using repository sync. Create the project, copy its ID from the project URL, then set `POCKET_CODEX_PROJECTS` in the server's private .env.local to the comma-separated list of approved IDs. Restart with `npm start`. Leave POCKET_CODEX_MODEL unset for the project bridge alone. Set it to bundled only for the optional local model after setup. The Sites adapter does not implement these standalone endpoints.

Confirm editor access under Ask AI before starting. Use an existing GitHub login known to this server or the verified primary email for a first visit. Confirm identities before granting access. **Add teammate gives project editing access, the current conversation including earlier turns, and other chats that inherit project permissions.** A specialty describes the next task. It does not limit file permissions. For a viewer use the regular Invite menu. Share the copied link privately. No email is sent. The host checks the person's own login and membership when they arrive.

For an existing Cloud project, start the shared thread with approved context from your work. Pull selected files from your branch or let your authorized client create the files in CodePocket. Post the important decisions and remaining work. Changes affect shared copies. Review diffs before creating a separate GitHub pull request. No automatic commit, push or merge.

## Connect each partner's Codex

Each editor separately opens **Continue in my own Codex**, optionally checks the project permission and selects **Create personal key**. Use **Copy secret** only with the client's secret storage. This is a short-lived CodePocket credential. Never share logins, paste a key into chat, or put credentials in source control, URLs, screenshots or issue reports.

To share a text summary instead, open **Continue in my own Codex** and edit **Reviewed handoff**. The excerpt stays fixed while you review it, even if you collapse the section, clear the text or receive new messages. **Refresh from chat** asks before replacing your draft. Check the text again before using **Copy reviewed text**. Closing Team Codex or ending the session discards the draft. Only paste reviewed text into an authorized client.

For clients supporting authenticated HTTP MCP, configure the following locally with your real team host. Supply CODEPOCKET_MCP_TOKEN privately in the client's environment. Reconnect after rotation. Only connect clients authorized to receive team content.

```toml
[mcp_servers.codepocket]
url = "https://your-team.example/mcp"
bearer_token_env_var = "CODEPOCKET_MCP_TOKEN"
```

Use the [partner instructions](CODEX-PARTNER.md) with each connected client. Check that the client lists the tools. If your Cloud surface has no custom HTTP MCP support, use the shared editor and post approved updates there. Private native conversations do not synchronize. No OpenAI API key is needed to run this bridge. A chosen client or host can have its own usage limits.

* Default keys read the room thread and post as the signed-in member. The project checkbox adds recent room messages, project file reads, creation and exact revision-checked edits. All eligible editors can edit concurrently. Control determines who leads the next step and can steer the optional local model. It never grants control of another person's Codex account.
* Keys expire after 30 minutes at most, are tied to the issuing session, and can be revoked or replaced. Sign-out invalidates the current session. Use **Invite** to remove a member from the whole project. Permission restrictions and changes to assistant settings clear active team sessions. Review existing access before each handoff.
* Up to four active sessions per process, last 40 team entries, cleared on restart, explicit end or 30 minutes of inactivity. The temporary discussion is excluded from exports. Save decisions to the normal project chat. Files and attributed file-change entries persist there. The project tools support up to 30 text files of 100 KB each. Keep secrets outside the shared project. Filename filters cannot identify all sensitive content.

## Android preview

Android 10 or later, up-to-date WebView. This client requires the HTTPS team host above. Choose one of three profiles, enter only the trusted origin, tap **Sign in with GitHub** and verify the browser identity. Enter the one-use code in the app within two minutes and set a separate 6–32 digit PIN. Select the project and open Team Codex. On shared devices sign out in the external browser after pairing. The browser and phone have separate sessions lasting up to one hour. Forget removes local data. Sign out in the workspace to end the server session. Profiles are convenience separation within a single app, not OS user boundaries.

Optional change notifications compare a private project/file revision fingerprint after a baseline check. Android schedules checks about every 15 minutes or later, only while the session is valid. Delivery is best effort. No message body or code is included.

To build on Linux with a JDK, zip, Android SDK platform 35 and build tools 35.0.0, set ANDROID_HOME and run `sh android/build.sh`. The default creates a local preview key and android/CodePocket.apk. Use CP_KEYSTORE pointing to your own protected signing key for distribution. Do not ship preview keys.

## Verify

Run from this checkout. The integrations use temporary databases and stub upstream GitHub identity responses. No personal account, API traffic to a model or live Cloud task is needed.

```sh
npm test
npm run build
node integration/mobile.mjs
node integration/partners.mjs
node integration/partners.mjs --codex
node integration/transport.js
node integration/preview.mjs
```

The Codex flag starts two isolated official Codex App Server clients and invokes MCP tools programmatically. Tested with CLI 0.172.0-alpha.2. The transport test uses a loopback model fixture. The browser test needs Python with Playwright and Chromium at /usr/bin/chromium. Set CP_SCREENSHOTS to an existing absolute folder to save test images.

For a live acceptance check use two independent approved accounts with different verified emails on a private host and two supported clients. Start with an empty test project. A writes a heading and posts a unique handoff phrase. B must have no access before invitation. Invite B halfway through. From B's own client, verify the phrase and revision, add a button and post a completion note. On A, check the new revision and B's attribution. Reclaim control, remove B, and verify B loses access. Do not count the offline integrations as this live check.
