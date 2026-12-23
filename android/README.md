# CodePocket for Android

This Android 10+ preview combines the existing three-profile team client with a direct GitHub client. [Download the signed preview](https://raw.githubusercontent.com/devrabila-lab/Codepocket/android-v0.2.0-preview/android/downloads/CodePocket-0.2.0-preview.apk) and check the SHA-256 file alongside it. Open the APK on the phone. If Android asks, allow installation from the browser or file manager you used, then turn that permission off again. A locally built app signed with a different key cannot update this installation. Back up pending work before uninstalling.

The project is MIT-licensed. No paid AI service, Firebase account or app subscription is required. Your chosen hosting and Codex plan may have separate costs. This is a test build. Use a test repository first.

## Join a shared workspace

Use this for a shared editor, project chat, invitations, partner handoffs and per-member Codex connections. Follow the [private host checklist](../LIVE-TEST.md) and [partner guide](../PARTNERS.md). The owner needs a standalone HTTPS CodePocket server with GitHub login. The private Sites version and a GitHub repo URL cannot serve as pairing hosts.

1. Choose **Join a shared workspace** and one of the three profiles. Enter your trusted team address.
2. Tap **Sign in with GitHub**, verify your own identity in the browser, then return with your one-use pairing code. Set a separate PIN. Choose whether to receive file-change alerts.
3. Open the project and Team Codex. Add a teammate only after reviewing the scope. Editors can access project files and inherited chats. Use Invite for a viewer. Save important decisions in regular project chat because the live thread expires.
4. Check that edits have synced before locking. Sign out of the external browser on shared phones. Each workspace profile has a separate WebView and a session of up to one hour. Android profiles inside this app are for convenience. Use separate Android users for stronger isolation.

## Work directly on GitHub

You can **Browse a public repository** without an account. Enter the project URL and the branch your team uses. Recent commits show authors and timestamps. Issues and pull requests show activity across branches. These records do not measure who is online.

**One-time browser sign-in setup**. A team owner opens **Sign in with GitHub → Set up team sign-in** and [registers a GitHub OAuth app](https://github.com/settings/applications/new). Use your team's name, your repository URL for the homepage and callback, and enable Device Flow. This flow does not use a callback or client secret. Copy the public Client ID into CodePocket, get a code and authorize it at github.com/login/device. Review the app and scopes before approving. The default public_repo scope allows changes across public repositories. The optional repo scope includes private repositories and is broad.

**Limited-access alternative**. Select **Use a fine-grained token** and create one in GitHub for just the project repositories. Choose Contents, Pull requests and Issues read/write for edits and discussion, or read-only to browse. Follow your organization’s approval requirements. Enter the token only on the phone. Never send it to teammates or include it in a link.

* Create a unique profile passphrase. Choose the repository and branch, then **Share team link**. Verify the recipient. It includes the repo, branch and optional public Client ID. Use **Open GitHub project invite** to paste a link when the messaging app does not make it clickable. Verify the app and owner on GitHub. The link grants no permissions.
* Manage repository permissions on GitHub. Give each person their own access. PR creation in this client requires permission to create branches in the same repository. Each person signs in to their own account.
* Browse a UTF-8 file up to 100 KB and make edits. One encrypted file draft per profile can be saved locally. Review the changed section and confirm before creating a new branch and pull request. If the base branch moves, preserve your draft, reload the file and reapply your work. Check GitHub after network errors. A partial submission can leave a branch.
* Use GitHub issues for shared discussion. Public issues and PRs are visible to everyone. They are separate from CodePocket server chats. Codex links open the external browser using its current login. Push your selected work to GitHub or share a reviewed handoff. Native private Codex history and running tasks stay in Codex.
* Direct GitHub profiles lock on leaving the app. Usernames and the last public client ID are visible locally. Profile data uses a passphrase and Android Keystore. Optional background checks store a separate Keystore-encrypted GitHub authorization, repo and branch while enabled. Android checks roughly every 15 minutes, subject to battery and network limits. Changes may be grouped or missed. Changing direct profiles or projects disables the previous direct watch. Paired workspace alerts are separate. Remove local profiles and revoke authorizations on GitHub when retiring a phone.

## Build and test

Use a JDK, Android SDK platform 35 or newer, Build Tools 35 or newer and zip on Linux. Set ANDROID_HOME and run `android/build.sh` from the repo root. For SDK 36, set ANDROID_JAR to the platform android.jar and BUILD_TOOLS to the installed build-tools directory. The APK is written to android/CodePocket.apk. The default key is for local testing only. For updates, supply CP_KEYSTORE pointing to your private signing keystore and optionally CP_PASS via a secure environment. Never commit these files.

Run `android/test.sh` for the JVM tests. It fetches a checksum-verified JSON library for testing only. Use `--public` to add live read-only checks against GitHub. The app uses Android’s built-in JSON parser. Run `npm test`, `npm run build`, `node integration/mobile.mjs` and `node integration/partners.mjs --paired` after installing the Node dependencies. These use simulated GitHub identities. For release acceptance, separately verify real sign-in, the two-device flow, background notifications, authorization removal and PR creation on a test repository.
