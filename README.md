# CodePocket

A private, mobile-friendly workspace for co-editing small text projects and discussing them in multiple chats. This app has its own files and conversations. It can hand off selected questions to ChatGPT and Codex. It does not import or control native Codex Cloud threads.

## Using the private site

1. Open the project picker next to the logo. The Horizon starter has an example conversation and editable files. Choose New project to start fresh.
2. Use the plus or upload button beside Files. Names can include folders, for example src/main.js. The preview supports HTML with linked CSS and local SVG backgrounds. Scripts are disabled. Download ZIP exports your current project files. Only open downloaded code you trust.
3. When you decide to collaborate, first allow your teammates to open the private app in Sites sharing settings. They only need visitor access to the site. Inside the app use Invite, or the person icon in a chat. Enter the email they use to sign in, select a permission and choose Add person. Copy the link and send it to them yourself. Links alone grant no permissions.
4. Use Manage access to change a role or remove all access. The project owner manages permissions. Project viewers can read chats, view files and export them. Editors can also edit files, create chats and reply. Chat permissions override the project default. Chat-only guests can read or reply in the selected room, including existing messages, without file access. Setting a chat to No access hides it from a project member. Removing a chat override restores the project default. Removing a project member also removes every direct chat grant.
5. Avoid sharing secrets. Access changes take effect on the next request and cannot recall copies. A shared phone should use separate signed-in browser sessions. Sign out before handing it over.

## Shared assistant

Open a chat, choose **Ask AI**, and write a question. You can select one synced file and include up to six recent excerpts. Check the material first. Request snapshots can include sensitive content. File-based questions and answers are visible only to people who can read both the project files and that room. Text-only requests are visible to everyone in the room, including chat guests. The assistant never automatically applies or executes code.

- **ChatGPT or Codex** works through the private CodePocket plugin. Create a request and copy the instruction. In ChatGPT or Codex with the plugin connected, paste the request and authorize the reply. The plugin reads that specific question and selected context, then posts an answer back to the same room. The requester or project owner can complete a pending request. This is a manual handoff. No background agent watches your projects. If you cannot connect the plugin, use **Share an answer manually** to review and copy the context and paste back a response under your name.
- **On-device AI** appears only when the browser reports a ready LanguageModel through its Prompt API. The requesting browser generates the response, then posts it for teammates. The device label indicates the path chosen by the sender, not independent verification of a model.
- **Automatic OpenAI replies** appear for projects explicitly enabled with a server-side OPENAI_API_KEY and a comma-separated OPENAI_PROJECT_IDS allowlist. Use the OpenAI Developers connection to configure the key securely in Sites. Copy the project ID under Ask AI → Access. An optional OPENAI_MODEL selects the model. The default is gpt-5-mini. Automatic replies send selected context to the OpenAI Responses API with storage disabled and can incur API charges. Requests are capped at six per sender per method per minute and 60 automatic requests across the site in a rolling hour. Set billing limits separately.

The owner can set **Ask AI → Access** to owner and editors, owner only, or off. In all cases the requester also needs permission to reply in the current chat. Turning off access does not erase past messages. Pending context is cleared when the request is completed or cancelled. CodePocket stores questions and answers in its database. Cancellation prevents a late reply from being published but cannot undo a send to a model.

## Local development

Use Node 24, then run `npm ci`, `npm test`, and `npm start`. Open http://127.0.0.1:3000 in a normal and private window. Local mode uses demonstration identities. In the first window as Alex, invite sam@demo.test. In the second open http://127.0.0.1:3000/demo?as=sam then follow the project link. The profile menu also offers Lee. Changes persist in .local/demo.sqlite. Never expose the demo server to a network.

## Architecture and limits

The hosted Worker uses ChatGPT Sites authenticated user headers and D1. Only deploy behind the trusted Sites identity boundary. The local server and its test identities are excluded from the Worker. The SQL migration lives in drizzle. Run `npm run build` to bundle the client, Worker and migration. A new Sites deployment needs its own project ID.

Yjs merges edits from CodeMirror, with optimistic revision checks in SQLite. Updates are sent after a short delay and pulled approximately every two seconds while visible. Wait for Synced before closing a tab. Disconnected changes remain in memory only. A project supports 30 text files, imports up to 100 KB per file and a bounded document history. The chat displays the latest 200 messages. Access grants match the verified sign-in email. Check permissions after an organizational email change.
