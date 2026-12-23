# CodePocket

A mobile-friendly, MIT-licensed shared coding workspace. Run it on your own computer with Node and SQLite. OpenAI, ChatGPT and a paid AI plan are optional. Project files are plain text and proposed changes use normal GitHub branches and pull requests.

[Why Rolls Labs built CodePocket and how to try it with your team](CODEPOCKET-GUIDE.md)

## Work with a partner

[Start a shared chat, add a teammate midway, connect separate Codex clients and pair Android profiles](PARTNERS.md). Try the two-person demo with `npm ci` and `npm run demo -- --partners`. This preview keeps its own shared thread. Each connected project editor can add and edit the same working files. Native private Codex Cloud history stays separate.

## Run independently

Use Node.js 24 and npm. From a checkout run

```sh
npm ci
npm test
npm start
```

Open http://127.0.0.1:3000. Single-user mode binds only to loopback. Anyone using that local computer can access it. For users with separate identities see the team setup below. The optional command `npm run demo` uses an isolated local database and test identities. Never expose the demo to the internet.

## Get automatic replies without an API subscription

Stop the server, then run

```sh
npm run setup:ai
node model/check.js
npm start
```

This downloads the optional node-llama-cpp runtime and the 491 MB Qwen2.5-Coder 0.5B Instruct Q4_K_M model from the official Qwen repository on Hugging Face. The setup verifies its checksum. The CPU model runs on the server and needs a compatible prebuilt runtime. Choose Ask AI in a chat. Local Qwen becomes the default and can answer one question at a time. For this small model the app sends up to 5,000 file characters and a limited conversation excerpt. Review suggestions before using them. Set LOCAL_AI=off to disable it.

On supported browsers, choose Qwen under Answer with to use WebGPU on the device. This optional download includes roughly 310 MB of weights plus the WebLLM runtime and needs over 1 GB of GPU memory. The browser downloads assets from jsDelivr, GitHub and Hugging Face. Questions and answers still sync to the project's server. The browser may also offer its own built-in AI. No subscription is required for local inference. Hardware, network and hosting costs depend on your setup.

For a different model, set AI_BASE_URL and AI_MODEL in an ignored .env.local file and restart. A compatible server must accept the chat completions API. For example, with Ollama running and the chosen model installed locally, use

```ini
AI_BASE_URL=http://127.0.0.1:11434/v1
AI_MODEL=qwen2.5-coder:1.5b
```

If your server needs authentication configure AI_API_KEY in your private runtime environment. Remote endpoints require HTTPS. Only enable providers authorized to receive project content. Paid providers may bill the operator for every permitted user's requests. The app also supports copying selected context into any assistant and sharing the reviewed reply. The optional team bridge permits explicit shared edits with project-enabled keys.

## Team setup on your own host

1. Deploy to a private server behind HTTPS with persistent storage for .local. Forward requests to its internal port 3000, preserving the original Host and Origin. Keep the internal port private.
2. Register a GitHub App you own. Set the user authorization callback to your public origin followed by /login/return. Enable read access to email addresses, repository metadata read access, and read/write access to contents and pull requests. Install the app on only the intended repositories.
3. Configure APP_ORIGIN (for example https://code.example.com), GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET and GITHUB_USERS (comma-separated allowed GitHub logins) in your server environment. Start with npm start. Each person signs in to GitHub independently. Sessions are in memory, expire after one hour and are cleared when the process restarts. For loopback-only use without team login, the operator can set GITHUB_TOKEN in the environment to access their own repositories.
4. Use Invite to grant project editor or viewer permissions by verified primary email. A chat can override project permissions. A chat-only guest cannot access project files. Sharing a link does not grant access. Keep your own private credentials out of the repository.

## Start with a Codex Cloud project

1. Push the Codex work to a GitHub branch. A Codex task link on its own does not include a checkout or permission to read the native thread.
2. In CodePocket, create a blank project from the top project menu. Choose GitHub sync, select or type owner/repository and set the branch. Optionally link the original Codex task. Each project tracks one base branch.
3. The project owner can refresh, select text files and pull them into the shared editor. This explicitly shares the selected copies with all project readers. Check for sensitive data first. Only invite people who are authorized to see it.
4. Edit alongside teammates and discuss changes. The editor uses Yjs and polls every two seconds. Wait for Synced before leaving. Disconnected changes remain in memory only.
5. Editors with GitHub write access can refresh the comparison, select files, review the diff, and explicitly open a pull request. The app creates a separate branch. It never pushes directly to the base branch or merges. After merging on GitHub, pull again to mark identical copies synced. Divergent copies require manual reconciliation. No automatic deletion or overwrite occurs.
6. You can clone your repository in any editor or AI assistant. Keep using GitHub even if you stop using CodePocket.

Small projects currently support 30 text files, 100 KB per imported file and under 58 KB of serialized file entries per proposal. Large repository trees may exceed the connector response limit. Split larger work into separate changes. The preview renders HTML and CSS with scripts disabled. The chat shows the latest 200 messages.

## Keep your data

Git contains the application source and whatever code your team submits through branches. Unsubmitted edits, chats and membership live in the workspace database. The owner can export files and persisted project chats as a ZIP containing text files and a JSON history. Keep private exports out of public repositories. For a full standalone backup stop the server and copy .local/projects.sqlite to a private location. Restore the file on another server using the same authentication mode. Models, secrets and the database are excluded from version control.

The optional Sites adapter uses a private deployment, signed-in visitor access, D1, and the visitor's GitHub connection. A site visitor must also be granted access in CodePocket. The private plugin can exchange selected requests with ChatGPT or Codex when available. The hosted site and a self-hosted instance use separate databases.

## License

The application is MIT licensed. Dependencies, fonts and optional model weights retain their own licenses. Qwen2.5-Coder 0.5B Instruct uses Apache 2.0. No model weights are redistributed with this source.
