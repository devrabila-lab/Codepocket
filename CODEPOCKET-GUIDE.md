# CodePocket: Work together on Codex Cloud projects from Android

*By Rolls Labs · Open-source preview · December 23, 2026*

[Watch the 29-second Hindi reel with optional English subtitles on Rolls Labs](https://rollsgame.win/codepocket).

We sent a teammate a Codex Cloud task link. They could open the link, but they couldn’t pick up the work where we’d left it. Which branch had the latest code? Which decisions were final? And how could they help from an Android phone while the laptop was at home?

That’s why we built **CodePocket, the first open-source repo from Rolls Labs**. It gives a group of people a shared place to read the plan, edit the same files and see who changed what. You can start on a computer and bring in a designer, a frontend developer or a reviewer midway through the job. Everyone keeps their own account.

**What travels with the project?** You choose the files from a GitHub branch and write the context your teammates need. CodePocket has its own shared conversation. Your private Codex Cloud transcript, tool history and running task stay in your account. You can link back to that task for people who already have access.

## From a Cloud branch to a teammate’s phone

Imagine you’re preparing a meetup page. The time is correct. The Join button is missing. Your teammate has ten minutes and a phone.

1. **Bring the code over.** Push the work from Codex Cloud to a GitHub branch. In a blank CodePocket project, open **GitHub sync**, choose the repository and base branch, then **Link repository**. The owner can **Refresh** and **Pull into shared project**. Choose only the text files everyone on the project may read.
2. **Leave a useful handoff.** In **Chat → Team Codex → Start shared chat**, write “Keep the 7 pm heading. Add a Join button below it. Leave the signup link for tomorrow.” Now a teammate knows what to change and what to leave alone.
3. **Bring people in.** Choose **+ Add teammate**, confirm their identity and pass control to the person taking the next step. Share the invitation link privately. Each person signs in independently. They can read the earlier shared discussion and use **Code** and **Preview** on their own screen.
4. **Work together.** Your teammate adds the button and waits for **Synced**. The other open preview updates, and a file-change entry credits the editor. Passing control identifies who leads next. Other editors can keep working.
5. **Review before shipping.** A teammate with GitHub write access can refresh the comparison, select files, choose **Review changes** and **Create pull request**. CodePocket opens a separate branch for review. You decide when to merge on GitHub. After merging, pull again and reconcile any differences.

**Choose access carefully.** Adding a teammate gives them editing rights across the project, earlier shared messages and other chats that inherit project access. “Frontend” describes the job. It doesn’t restrict which files they can edit. Use **Invite** for a viewer, or grant chat-only access to discuss a task without sharing files. Taking back control leaves membership intact. Remove the member to revoke project access.

## Can we each use our own Codex?

Yes, with a compatible client. Each person can choose **Continue in my own Codex** and connect a client that supports authenticated HTTP MCP, a way for the assistant to use the workspace’s tools. The default personal key lets that client read and post in the shared thread. Enabling project access also allows file reads, creation and edits that check the current revision. Keys last at most 30 minutes. Keep them in the client’s secret storage.

If your Codex Cloud interface lacks that connection option, use the shared editor. You can still bring in branch files, copy a reviewed excerpt to your assistant and post the parts of its answer you choose to share. [Read the connection and permissions guide](https://github.com/devrabila-lab/Codepocket/blob/af0aec9d4e65dabeb5992c1535811052520a5cd7/PARTNERS.md).

## Try the handoff without a subscription

The [MIT-licensed source](https://github.com/devrabila-lab/Codepocket) includes an independent Node.js and SQLite server. Use Node.js 24, Git and npm. These commands select the [collaboration preview](https://github.com/devrabila-lab/Codepocket/tree/af0aec9d4e65dabeb5992c1535811052520a5cd7) used for this guide. Keep this demo on your computer. Anyone who can reach it can choose a test identity.

```sh
git clone https://github.com/devrabila-lab/Codepocket.git
cd Codepocket
git switch --detach af0aec9d4e65dabeb5992c1535811052520a5cd7
npm ci
npm run demo -- --partners
```

Open `http://127.0.0.1:3000/demo?as=alex` in one browser. Start a blank project with `<h1>Meet at 7</h1>` in `index.html`. Start the shared chat, leave the request above, then **Add and pass control** to `sam@demo.test`. Copy the link. Leave Alex’s preview open.

In a private window, open `http://127.0.0.1:3000/demo?as=sam` first. Paste the invitation link there. Check that Sam can read the request. Add `<button>Join</button>` beneath the heading. Can Alex see it without refreshing? This button is just a visual test. Stop the demo with Ctrl+C.

### Take it to Android

The [Android preview and build instructions](https://github.com/devrabila-lab/Codepocket/blob/af0aec9d4e65dabeb5992c1535811052520a5cd7/PARTNERS.md#android-preview) cover Android 10 or newer with a current WebView. Use the standalone server on private HTTPS with persistent storage, a GitHub App and separate accounts with distinct verified primary emails. Follow the [two-device setup](https://github.com/devrabila-lab/Codepocket/blob/af0aec9d4e65dabeb5992c1535811052520a5cd7/LIVE-TEST.md) for an empty test project. Enable repository permissions separately if you need GitHub sync.

Choose one of three phone profiles, confirm the browser identity, pair within two minutes and set a PIN. The profiles share one Android app. Sign out of the browser after pairing. Sessions last up to an hour. Optional change notifications are best effort and can take 15 minutes or longer.

### What to keep and what to expect

- Save decisions in regular project chat. The temporary team discussion holds 40 entries and disappears on restart, explicit end or 30 minutes of inactivity. The owner can export files and saved project chats as a ZIP. Temporary discussion stays out of that export.
- The workspace handles up to 30 text files of 100 KB each. Keep proposals under 58 KB of serialized file entries. HTML and CSS previews have scripts disabled. Wait for sync before closing a disconnected editor.
- Editing needs no AI subscription. Optional local Qwen, browser inference on supported hardware and compatible model servers are available. [Review the model and hosting options](https://github.com/devrabila-lab/Codepocket/blob/af0aec9d4e65dabeb5992c1535811052520a5cd7/README.md) before sending code to any provider. Hosting and third-party clients can have their own costs.

## What should we improve first?

We reproduced the handoff in two local browser sessions using test identities, simulated GitHub sign-in and real synchronized edits. The video uses those captures, illustrated workflows and AI-generated narration. Live Codex Cloud accounts and physical Android devices still need community testing.

**Try it with a teammate and [tell Rolls Labs what to improve](https://github.com/devrabila-lab/Codepocket/issues/new?title=CodePocket%20feedback%20-%20).** Could you tell what to do next without asking the first person? Did anything slow you down on a phone? Tell us what you expected, what happened and the one change you’d make first. Include your device, Android or browser version and the preview revision. Issues are public. Leave out code from private projects, account details, server addresses, pairing codes, PINs and credentials.
