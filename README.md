# CodePocket

A private, mobile-friendly workspace for co-editing small text projects and discussing them in multiple chats. This app has its own files and conversations. It does not access native Codex Cloud chats or run an AI agent.

## Using the private site

1. Open the project picker next to the logo. The Horizon starter has an example conversation and editable files. Choose New project to start fresh.
2. Use the plus or upload button beside Files. Names can include folders, for example src/main.js. The preview supports HTML with linked CSS and local SVG backgrounds. Scripts are disabled. Download ZIP exports your current project files. Only open downloaded code you trust.
3. When you decide to collaborate, first allow your teammates to open the private app in Sites sharing settings. They only need visitor access to the site. Inside the app use Invite, or the person icon in a chat. Enter the email they use to sign in, select a permission and choose Add person. Copy the link and send it to them yourself. Links alone grant no permissions.
4. Use Manage access to change a role or remove all access. The project owner manages permissions. Project viewers can read chats, view files and export them. Editors can also edit files, create chats and reply. Chat permissions override the project default. Chat-only guests can read or reply in the selected room, including existing messages, without file access. Setting a chat to No access hides it from a project member. Removing a chat override restores the project default. Removing a project member also removes every direct chat grant.
5. Avoid sharing secrets. Access changes take effect on the next request and cannot recall copies. A shared phone should use separate signed-in browser sessions. Sign out before handing it over.

## Local development

Use Node 24, then run `npm ci`, `npm test`, and `npm start`. Open http://127.0.0.1:3000 in a normal and private window. Local mode uses demonstration identities. In the first window as Alex, invite sam@demo.test. In the second open http://127.0.0.1:3000/demo?as=sam then follow the project link. The profile menu also offers Lee. Changes persist in .local/demo.sqlite. Never expose the demo server to a network.

## Architecture and limits

The hosted Worker uses ChatGPT Sites authenticated user headers and D1. Only deploy behind the trusted Sites identity boundary. The local server and its test identities are excluded from the Worker. The SQL migration lives in drizzle. Run `npm run build` to bundle the client, Worker and migration. A new Sites deployment needs its own project ID.

Yjs merges edits from CodeMirror, with optimistic revision checks in SQLite. Updates are sent after a short delay and pulled approximately every two seconds while visible. Wait for Synced before closing a tab. Disconnected changes remain in memory only. A project supports 30 text files, imports up to 100 KB per file and a bounded document history. The chat displays the latest 200 messages. Access grants match the verified sign-in email. Check permissions after an organizational email change.
