package win.rollsgame.codepocket;

import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.text.*;
import android.text.method.PasswordTransformationMethod;
import android.view.*;
import android.view.inputmethod.*;
import android.widget.*;
import java.io.IOException;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

public class MainActivity extends Activity {
  static final int BG = 0xfffafafe,
      INK = 0xff20213b,
      GRAY = 0xff666782,
      VIOLET = 0xff5a39ce,
      TINT = 0xffefebff,
      WHITE = 0xffffffff;
  static final String DEFAULT = "devrabila-lab/Codepocket";
  final ExecutorService pool = Executors.newFixedThreadPool(3);
  final Handler handler = new Handler(Looper.getMainLooper());
  Vault vault;
  Vault.Session session;
  GitHub git;
  LinearLayout body, frame;
  TextView message;
  ProgressBar progress;
  Runnable back;
  int epoch;
  boolean busy, foreground, protect;
  AlertDialog dialog;
  String repo = "",
      branch = "",
      pendingRepo = "",
      pendingBranch = "",
      client = "",
      editing = "",
      original = "",
      editHead = "",
      editSha = "";
  EditText editor;

  interface Work<T> {
    T run() throws Exception;
  }

  interface Done<T> {
    void run(T value) throws Exception;
  }

  @Override
  public void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
    if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
    getWindow()
        .getDecorView()
        .setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
    frame = new LinearLayout(this);
    frame.setBackgroundColor(BG);
    frame.setOrientation(LinearLayout.VERTICAL);
    frame.setOnApplyWindowInsetsListener(
        (v, insets) -> {
          if (Build.VERSION.SDK_INT >= 30) {
            android.graphics.Insets i =
                insets.getInsets(
                    WindowInsets.Type.systemBars()
                        | WindowInsets.Type.ime()
                        | WindowInsets.Type.displayCutout());
            v.setPadding(i.left, i.top, i.right, i.bottom);
          }
          return insets;
        });
    setContentView(frame);
    vault = new Vault(this);
    client = vault.store.getString("public-client", "");
    welcome();
    invitation(getIntent());
  }

  @Override
  public void onNewIntent(Intent in) {
    super.onNewIntent(in);
    if (in.getData() != null) invitation(in);
  }

  @Override
  public void onStart() {
    super.onStart();
    foreground = true;
  }

  @Override
  public void onStop() {
    foreground = false;
    if (session != null || protect) {
      if (!saveDraft()) toast("Could not save the draft.");
      lock();
    }
    super.onStop();
  }

  @Override
  public void onDestroy() {
    epoch++;
    pool.shutdownNow();
    handler.removeCallbacksAndMessages(null);
    super.onDestroy();
  }

  @Override
  public void onBackPressed() {
    if (back != null) back.run();
    else finish();
  }

  int dp(int n) {
    return Math.round(n * getResources().getDisplayMetrics().density);
  }

  GradientDrawable card(int color, int radius) {
    GradientDrawable d = new GradientDrawable();
    d.setColor(color);
    d.setCornerRadius(dp(radius));
    if (color == WHITE) d.setStroke(dp(1), 0xffe3e2ee);
    return d;
  }

  <T extends View> T add(T v, int height, int top) {
    LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, height);
    params.topMargin = dp(top);
    body.addView(v, params);
    return v;
  }

  TextView text(String value, int size, int color, int margin) {
    TextView v = new TextView(this);
    v.setText(value);
    v.setTextColor(color);
    v.setTextSize(size);
    v.setLineSpacing(0, 1.12f);
    if (size >= 20) v.setTypeface(Typeface.DEFAULT_BOLD);
    return add(v, -2, margin);
  }

  void note(String value) {
    text(value, 15, GRAY, 9);
  }

  void label(String value) {
    TextView t = text(value.toUpperCase(Locale.ROOT), 12, GRAY, 22);
    t.setLetterSpacing(.09f);
    t.setTypeface(Typeface.DEFAULT_BOLD);
  }

  Button action(String title, int bg, int fg, Runnable callback) {
    Button b = new Button(this);
    b.setText(title);
    b.setAllCaps(false);
    b.setTextSize(15);
    b.setTypeface(Typeface.create("sans-serif-medium", 0));
    b.setTextColor(fg);
    b.setBackground(card(bg, 13));
    b.setPadding(dp(14), dp(11), dp(14), dp(11));
    b.setMinHeight(dp(50));
    b.setMinimumHeight(dp(50));
    b.setOnClickListener(v -> callback.run());
    return add(b, -2, 10);
  }

  Button primary(String title, Runnable callback) {
    return action(title, VIOLET, WHITE, callback);
  }

  Button secondary(String title, Runnable callback) {
    return action(title, TINT, VIOLET, callback);
  }

  Button row(String title, Runnable callback) {
    Button b = action(title, WHITE, INK, callback);
    b.setGravity(Gravity.CENTER_VERTICAL | Gravity.START);
    return b;
  }

  EditText input(String hint, String initial, boolean secret) {
    EditText e = new EditText(this);
    e.setHint(hint);
    e.setText(initial);
    e.setTextSize(16);
    e.setTextColor(INK);
    e.setHintTextColor(0xff797992);
    e.setSingleLine();
    e.setInputType(
        InputType.TYPE_CLASS_TEXT
            | (secret
                ? InputType.TYPE_TEXT_VARIATION_PASSWORD
                : InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS));
    if (secret) {
      e.setTransformationMethod(PasswordTransformationMethod.getInstance());
      e.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
    }
    e.setSaveEnabled(false);
    e.setBackground(card(WHITE, 12));
    e.setPadding(dp(14), dp(14), dp(14), dp(14));
    return add(e, -2, 9);
  }

  String val(EditText field) {
    return field.getText().toString().trim();
  }

  void page(String title, Runnable up) {
    if (dialog != null) {
      dialog.dismiss();
      dialog = null;
    }
    epoch++;
    busy = false;
    protect = false;
    back = up;
    if (getCurrentFocus() != null)
      getSystemService(InputMethodManager.class).hideSoftInputFromWindow(frame.getWindowToken(), 0);
    frame.removeAllViews();
    LinearLayout bar = new LinearLayout(this);
    bar.setGravity(Gravity.CENTER_VERTICAL);
    bar.setPadding(dp(14), 0, dp(14), 0);
    frame.addView(bar, -1, dp(60));
    ImageView icon = new ImageView(this);
    icon.setImageResource(R.drawable.icon);
    bar.addView(icon, dp(34), dp(34));
    TextView brand = new TextView(this);
    brand.setText("CodePocket");
    brand.setTypeface(Typeface.DEFAULT_BOLD);
    brand.setTextSize(19);
    brand.setTextColor(INK);
    brand.setPadding(dp(9), 0, 0, 0);
    bar.addView(brand, new LinearLayout.LayoutParams(0, -2, 1));
    if (up != null) toolbar(bar, "Back", up);
    if (session != null)
      toolbar(
          bar,
          "Lock",
          () -> {
            if (saveDraft()) lock();
          });
    progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
    progress.setIndeterminate(true);
    frame.addView(progress, -1, dp(4));
    progress.setVisibility(View.INVISIBLE);
    message = new TextView(this);
    message.setTextColor(0xff982f39);
    message.setTextSize(14);
    message.setBackgroundColor(0xffffecee);
    message.setPadding(dp(18), dp(10), dp(18), dp(10));
    message.setVisibility(View.GONE);
    message.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
    frame.addView(message, -1, -2);
    ScrollView scroll = new ScrollView(this);
    frame.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
    body = new LinearLayout(this);
    body.setOrientation(LinearLayout.VERTICAL);
    body.setPadding(dp(20), dp(6), dp(20), dp(32));
    scroll.addView(body);
    if (title != null) text(title, 25, INK, 8);
  }

  void toolbar(LinearLayout bar, String value, Runnable cb) {
    TextView t = new TextView(this);
    t.setText(value);
    t.setTextColor(VIOLET);
    t.setTextSize(15);
    t.setPadding(dp(10), 0, dp(8), 0);
    t.setGravity(Gravity.CENTER);
    t.setOnClickListener(v -> cb.run());
    bar.addView(t, -2, dp(48));
  }

  void error(String msg) {
    message.setText(msg);
    message.setVisibility(View.VISIBLE);
  }

  void toast(String s) {
    Toast.makeText(this, s, Toast.LENGTH_LONG).show();
  }

  void confirm(String title, String msg, String ok, Runnable cb) {
    int generation = epoch;
    dialog =
        new AlertDialog.Builder(this)
            .setTitle(title)
            .setMessage(msg)
            .setNegativeButton("Cancel", null)
            .setPositiveButton(
                ok,
                (d, w) -> {
                  if (epoch == generation) cb.run();
                })
            .show();
  }

  void problem(Exception ex) {
    if (ex instanceof java.net.SocketTimeoutException)
      error("Connection timed out. Check GitHub before repeating a submission.");
    else if (ex instanceof java.net.UnknownHostException)
      error("Could not reach GitHub. Check your connection.");
    else if (ex instanceof GitHub.Failure
        || ex.getClass() == IOException.class
        || ex instanceof IllegalArgumentException) error(ex.getMessage());
    else error("Could not complete this step. Check your sign-in and connection.");
  }

  <T> void async(Work<T> work, Done<T> observer) {
    if (busy) return;
    int generation = epoch;
    busy = true;
    message.setVisibility(View.GONE);
    progress.setVisibility(View.VISIBLE);
    pool.execute(
        () -> {
          try {
            T data = work.run();
            handler.post(
                () -> {
                  if (generation != epoch) return;
                  busy = false;
                  progress.setVisibility(View.INVISIBLE);
                  try {
                    observer.run(data);
                  } catch (Exception ex) {
                    problem(ex);
                  }
                });
          } catch (Exception ex) {
            handler.post(
                () -> {
                  if (generation == epoch) {
                    busy = false;
                    progress.setVisibility(View.INVISIBLE);
                    problem(ex);
                  }
                });
          }
        });
  }

  void external(String url) {
    try {
      startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
    } catch (ActivityNotFoundException ex) {
      error("Install a browser to open this link.");
    }
  }

  void share(String text) {
    Intent i =
        new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
    startActivity(Intent.createChooser(i, "Share with teammates"));
  }

  void invitation(Intent in) {
    Uri u = in.getData();
    if (u == null || !"codepocket".equals(u.getScheme()) || !"join".equals(u.getHost())) return;
    try {
      String target = Rules.repo(u.getQueryParameter("repo"));
      String ref = u.getQueryParameter("branch"), app = u.getQueryParameter("client");
      if (ref == null || ref.length() > 255 || !ref.matches("[^\\p{Cc}\\s]+") || ref.contains(".."))
        throw new IllegalArgumentException();
      if (app != null && !app.matches("[a-zA-Z0-9]{10,40}")) throw new IllegalArgumentException();
      confirm(
          "Open " + target + "?",
          "Branch "
              + ref
              + (app == null
                  ? ""
                  : "\nGitHub client ID "
                      + app
                      + "\n"
                      + "Only use an ID from a trusted owner. Check the app and permissions on"
                      + " GitHub.")
              + "\nJoining does not grant repository access.",
          "Continue",
          () -> {
            pendingRepo = target;
            pendingBranch = ref;
            if (app != null && session == null) client = app;
            if (!saveDraft()) return;
            editor = null;
            if (session == null) welcome();
            else {
              pickRepository();
              selectRepo(target, ref);
            }
          });
    } catch (Exception ignored) {
      error("This invitation is invalid.");
    }
  }

  void lock() {
    pendingRepo = "";
    pendingBranch = "";
    client = vault.store.getString("public-client", "");
    session = null;
    git = null;
    repo = "";
    branch = "";
    editor = null;
    original = "";
    editing = "";
    editHead = "";
    editSha = "";
    welcome();
  }

  void welcome() {
    page(null, null);
    add(new Landscape(this), dp(148), 4);
    if (pendingRepo.isEmpty()) {
      primary("Join a shared workspace", () -> startActivity(new Intent(this, Home.class)));
      note("Pair with your team’s CodePocket server for live editing, chat and Codex handoffs.");
    }
    if (!pendingRepo.isEmpty()) {
      note("Team project · " + pendingRepo + " / " + pendingBranch);
      secondary("Cancel invitation", this::lock);
    }
    List<String> ids = new ArrayList<>();
    for (String k : vault.store.getAll().keySet()) if (k.startsWith("account-")) ids.add(k);
    Collections.sort(ids);
    if (!ids.isEmpty()) {
      label("Your profiles");
      for (String id : ids)
        row("@" + vault.store.getString("label-" + id, "") + "    ·    Locked", () -> unlock(id));
    } else {
      text("Work directly on GitHub", 21, INK, 22);
      note(
          "Open the branch you started in Codex. Edit code, join discussions and review pull"
              + " requests from one place.");
    }
    secondary(ids.isEmpty() ? "Sign in with GitHub" : "Add a GitHub profile", this::login);
    secondary(
        "Open GitHub project invite",
        () -> {
          page("Join a project", this::welcome);
          note("Paste the codepocket:// link your teammate shared.");
          EditText value = input("Team link", "", false);
          primary(
              "Review invitation",
              () -> {
                Uri uri = Uri.parse(val(value));
                if (!"codepocket".equals(uri.getScheme()) || !"join".equals(uri.getHost())) {
                  error("Use a CodePocket team link.");
                  return;
                }
                invitation(new Intent(Intent.ACTION_VIEW, uri));
              });
        });
    row(
        "Browse a public repository",
        () -> {
          git = new GitHub(null);
          pickRepository();
        });
    note("Free and open source. No OpenAI account required.");
  }

  void unlock(String id) {
    page("Unlock @" + vault.store.getString("label-" + id, ""), this::welcome);
    protect = true;
    note("Enter your CodePocket passphrase for this phone.");
    EditText pass = input("Profile passphrase", "", true);
    primary(
        "Unlock",
        () -> {
          final char[] secret = pass.getText().toString().toCharArray();
          pass.setText("");
          async(
              () -> {
                try {
                  return vault.unlock(id, secret);
                } catch (Exception e) {
                  throw new IOException("Incorrect passphrase or inaccessible profile.");
                }
              },
              this::signedIn);
        });
    note(
        "Forgot it? Sign in again with this GitHub account to replace the profile and its drafts.");
  }

  void removeProfile(String id) {
    action(
        "Remove from this phone",
        WHITE,
        0xffa82c45,
        () ->
            confirm(
                "Remove profile?",
                "Local access and drafts will be deleted. GitHub files stay intact.",
                "Remove",
                () -> {
                  try {
                    if (vault.store.getString("watch-id", "").equals(id)) ActivityJob.disable(this);
                    vault.remove(id);
                    lock();
                  } catch (Exception ex) {
                    problem(ex);
                  }
                }));
  }

  void login() {
    page("GitHub sign-in", this::welcome);
    note(
        "Sign in through your browser. Verify the account and app name on GitHub. Public repository"
            + " access allows changes across your public repos.");
    if (client.isEmpty()) secondary("Set up team sign-in", this::setup);
    label("Team’s public client ID");
    EditText app = input("OAuth client ID", client, false);
    CheckBox box = new CheckBox(this);
    box.setText("Include private repositories (repo scope)");
    box.setTextColor(INK);
    add(box, -2, 8);
    primary(
        "Get sign-in code",
        () -> {
          String cid = val(app);
          boolean priv = box.isChecked();
          if (!cid.matches("[A-Za-z0-9]{10,40}")) {
            error("Open a team invite, enter the public client ID, or use a fine-grained token.");
            return;
          }
          async(
              () -> GitHub.device(cid, null, priv),
              data -> {
                if (!data.has("device_code")) {
                  error("Check the client ID and enable Device Flow on GitHub.");
                  return;
                }
                client = cid;
                showCode(
                    data.getString("user_code"),
                    data.getString("device_code"),
                    data.optInt("interval", 5),
                    data.optInt("expires_in", 900));
              });
        });
    secondary("Use a fine-grained token", this::tokenLogin);
    label("Setting up your team?");
    note(
        "One owner registers a GitHub OAuth app, enables Device Flow and shares its public client"
            + " ID. A team invite fills it in for you. No client secret is needed.");
    if (!client.isEmpty()) row("Owner setup guide", this::setup);
  }

  void setup() {
    page("One-time GitHub setup", this::login);
    label("1   Create an OAuth app");
    note(
        "Use a name your team recognizes, such as CodePocket · My Team. Set the homepage and"
            + " callback URL to your GitHub repository. Device Flow does not use the callback.");
    label("2   Enable Device Flow");
    note("Tick Enable Device Flow, then register the application. Copy only the public Client ID.");
    label("3   Invite your teammates");
    note(
        "Return here, sign in and select your repository. Tap Share team link. Each person approves"
            + " access on their own account.");
    primary("Open GitHub settings", () -> external("https://github.com/settings/applications/new"));
  }

  void showCode(String code, String device, int interval, int seconds) {
    page("Authorize this phone", this::login);
    note(
        "Enter this code at github.com/login/device. Check the requested access. Never share this"
            + " code.");
    TextView display = text(code, 29, VIOLET, 20);
    display.setTextIsSelectable(true);
    primary("Open GitHub", () -> external("https://github.com/login/device"));
    note("Return here after approving. Waiting for GitHub…");
    poll(
        client,
        device,
        Math.max(5, interval),
        SystemClock.elapsedRealtime() + seconds * 1000L,
        epoch);
  }

  void poll(String cid, String device, int seconds, long until, int gen) {
    handler.postDelayed(
        () -> {
          if (epoch != gen) return;
          if (SystemClock.elapsedRealtime() > until) {
            error("Code expired. Go back for a new one.");
            return;
          }
          if (!foreground) {
            poll(cid, device, seconds, until, gen);
            return;
          }
          async(
              () -> GitHub.device(cid, device, false),
              info -> {
                if (info.has("access_token")) {
                  vault.store.edit().putString("public-client", cid).apply();
                  validate(info.getString("access_token"), cid);
                  return;
                }
                String reason = info.optString("error");
                if (reason.equals("authorization_pending") || reason.equals("slow_down"))
                  poll(cid, device, seconds + (reason.equals("slow_down") ? 5 : 0), until, gen);
                else error("GitHub approval expired or was denied. Start again.");
              });
        },
        seconds * 1000L);
  }

  void tokenLogin() {
    page("Fine-grained token", this::login);
    note(
        "Create a personal token for the selected repositories only. Give Contents, Pull requests"
            + " and Issues read/write access for editing and discussions. Use read-only for"
            + " browsing.");

    EditText token = input("Fine-grained token", "", true);
    token.addTextChangedListener(
        new TextWatcher() {
          public void beforeTextChanged(CharSequence s, int a, int b, int c) {}

          public void onTextChanged(CharSequence s, int a, int b, int c) {
            protect = s.length() > 0;
          }

          public void afterTextChanged(Editable s) {}
        });
    row(
        "Open GitHub token settings",
        () -> {
          token.setText("");
          protect = false;
          external("https://github.com/settings/personal-access-tokens/new");
        });

    primary(
        "Verify with GitHub",
        () -> {
          String value = val(token);
          if (!value.startsWith("github_pat_") || value.length() < 30) {
            error("Use a fine-grained GitHub token.");
            return;
          }
          token.setText("");
          protect = true;
          validate(value, "");
        });
    note(
        "The app sends it only to api.github.com. Never send it in chat or include it in an"
            + " invitation.");
  }

  void validate(String token, String cid) {
    async(
        () -> new GitHub(token).get("/user"),
        user -> {
          if (!foreground) {
            lock();
            return;
          }
          page("Protect @" + user.getString("login"), this::welcome);
          protect = true;
          note(
              "Create a separate passphrase for this profile. Choose eight or more characters. This"
                  + " is not your GitHub password.");
          EditText one = input("New passphrase", "", true),
              two = input("Repeat passphrase", "", true);
          if (vault.store.contains("account-" + user.getLong("id")))
            note("Saving replaces the existing profile for this account and its local drafts.");
          primary(
              "Save profile",
              () -> {
                String value = one.getText().toString();
                if (value.length() < 8 || !value.equals(two.getText().toString())) {
                  error("Passphrases must match and contain at least eight characters.");
                  return;
                }
                one.setText("");
                two.setText("");
                ActivityJob.disable(this);
                async(() -> vault.create(user, token, cid, value.toCharArray()), this::signedIn);
              });
        });
  }

  void signedIn(Vault.Session s) {
    if (!foreground) {
      lock();
      return;
    }
    if (!s.id.equals(vault.store.getString("watch-id", ""))) ActivityJob.disable(this);
    session = s;
    git = s.client();
    repo = s.field("repo");
    branch = s.field("branch");
    if (!pendingRepo.isEmpty()) {
      pickRepository();
      selectRepo(pendingRepo, pendingBranch);
    } else if (repo.isEmpty()) pickRepository();
    else dashboard();
  }

  void pickRepository() {
    page("Choose a project", repo.isEmpty() ? this::lock : this::dashboard);
    note(
        session == null
            ? "Preview a public GitHub project in read-only mode."
            : "Signed in as @"
                + session.field("login")
                + ". Choose the same repository and branch as your team.");
    EditText project =
        input(
            "owner/repository",
            !pendingRepo.isEmpty() ? pendingRepo : (session == null ? DEFAULT : ""),
            false);
    EditText ref = input("Branch (defaults to repository default)", pendingBranch, false);
    primary("Open project", () -> selectRepo(val(project), val(ref)));
    if (session != null) {
      GitHub api = git;
      secondary(
          "Show my recent repositories",
          () ->
              async(
                  () -> api.list("/user/repos?sort=pushed&per_page=30"),
                  list -> {
                    label("Choose a repository");
                    for (int i = 0; i < list.length(); i++) {
                      String name = list.getJSONObject(i).getString("full_name");
                      row(
                          name,
                          () -> {
                            project.setText(name);
                            ref.setText("");
                            project.requestFocus();
                          });
                    }
                  }));
    }
  }

  void selectRepo(String raw, String ref) {
    GitHub api = git;
    async(
        () -> {
          JSONObject info = api.get(GitHub.root(raw));
          String full = Rules.repo(info.getString("full_name"));
          String selected = ref.isEmpty() ? info.getString("default_branch") : ref;
          api.branch(full, selected);
          return new String[] {full, selected};
        },
        result -> {
          if (session != null) {
            if (!repo.equals(result[0]) || !branch.equals(result[1])) ActivityJob.disable(this);
            session.data.put("repo", result[0]).put("branch", result[1]);
            vault.save(session);
          }
          repo = result[0];
          branch = result[1];
          pendingRepo = "";
          pendingBranch = "";
          dashboard();
        });
  }

  String web() {
    return "https://github.com/" + repo;
  }

  void dashboard() {
    page(null, null);
    label(session == null ? "Public preview" : "@" + session.field("login"));
    text(repo, 24, INK, 5);
    text("Branch  ·  " + branch, 16, VIOLET, 6);
    primary("Browse files", () -> files(""));
    secondary("Issues & pull requests", this::discussions);
    row("Recent commits", this::commits);
    if (session != null && session.data.has("draft")) {
      JSONObject d = session.data.optJSONObject("draft");
      label("Saved draft");
      note(d.optString("repo") + " · " + d.optString("branch") + " / " + d.optString("path"));
      if (repo.equals(d.optString("repo")) && branch.equals(d.optString("branch")))
        row(
            "Continue editing",
            () ->
                edit(
                    d.optString("path"),
                    d.optString("head"),
                    d.optString("sha"),
                    d.optString("original"),
                    d.optString("text")));
      else row("Open draft project", () -> selectRepo(d.optString("repo"), d.optString("branch")));
      row(
          "Discard draft",
          () ->
              confirm(
                  "Discard saved work?",
                  "This deletes the local draft.",
                  "Discard",
                  () -> {
                    clearDraft();
                    dashboard();
                  }));
    }
    label("Team");
    row("Share team link", this::invite);
    if (session != null) {
      boolean enabled = session.id.equals(vault.store.getString("watch-id", ""));
      row("Project notifications    ·    " + (enabled ? "On" : "Off"), () -> alerts(enabled));
      row("Manage access on GitHub", () -> external(web() + "/settings/access"));
    }
    label("Codex Cloud");
    String target = session == null ? "" : session.field("task:" + repo + ":" + branch);
    row(
        target.isEmpty() ? "Open Codex Cloud" : "Open linked Codex task",
        () -> external(target.isEmpty() ? "https://chatgpt.com/codex" : target));
    if (session != null) secondary("Set task link", () -> taskLink(target));
    note(
        "Use your own account in the browser. Push Codex work to this branch or open a pull"
            + " request. Private chats stay in Codex.");
    label("Workspace");
    row("Change repository or branch", this::pickRepository);
    secondary(session == null ? "Exit preview" : "Switch profile", this::lock);
    if (session != null) removeProfile(session.id);
  }

  void taskLink(String initial) {
    page("Codex task", this::dashboard);
    note(
        "Keep a shortcut for this profile and branch. Only people with access in Codex can open the"
            + " task. Leave blank to remove.");
    EditText url = input("https://chatgpt.com/codex/…", initial, false);
    primary(
        "Save shortcut",
        () -> {
          try {
            String value = val(url);
            session.data.put(
                "task:" + repo + ":" + branch, value.isEmpty() ? "" : Rules.codex(value));
            vault.save(session);
            dashboard();
          } catch (Exception ex) {
            problem(ex);
          }
        });
  }

  void invite() {
    Uri.Builder link =
        new Uri.Builder()
            .scheme("codepocket")
            .authority("join")
            .appendQueryParameter("repo", repo)
            .appendQueryParameter("branch", branch);
    String id = session == null ? "" : session.field("client");
    if (session != null && !id.isEmpty()) link.appendQueryParameter("client", id);
    confirm(
        "Share project details?",
        "Includes "
            + repo
            + " and branch "
            + branch
            + (session != null && !id.isEmpty() ? " plus the public GitHub client ID." : ".")
            + " Teammates still need their own GitHub access.",
        "Share",
        () -> share(link.build().toString()));
  }

  void alerts(boolean enabled) {
    page("Project notifications", this::dashboard);
    note(
        "Check "
            + repo
            + " for new commits on "
            + branch
            + " and changes to issues or pull requests across the repository. Alerts hide project"
            + " details.");
    note(
        "Android schedules checks about every 15 minutes and may delay them. Switching profiles or"
            + " projects turns checks off.");
    note(
        "While enabled, a separate copy of your GitHub authorization and project name stays"
            + " encrypted with Android Keystore so checks can run while your profile is locked.");
    if (enabled)
      primary(
          "Turn off notifications",
          () -> {
            ActivityJob.disable(this);
            dashboard();
          });
    else
      primary(
          "Enable notifications",
          () -> {
            if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED)
              requestPermissions(new String[] {android.Manifest.permission.POST_NOTIFICATIONS}, 42);
            else startAlerts();
          });
    secondary(
        "Android notification settings",
        () ->
            startActivity(
                new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName())));
  }

  @Override
  public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
    super.onRequestPermissionsResult(code, permissions, results);
    if (code == 42 && session != null) {
      if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) startAlerts();
      else error("Notifications are off. Allow them in Android settings to continue.");
    }
  }

  void startAlerts() {
    GitHub api = git;
    String project = repo, ref = branch;
    async(
        () -> api.stamp(project, ref),
        stamp -> {
          vault.watch(session, stamp);
          try {
            if (!ActivityJob.enable(this))
              throw new IOException("Check Android notification permissions and try again.");
          } catch (Exception ex) {
            ActivityJob.disable(this);
            throw ex;
          }
          dashboard();
        });
  }

  static String parent(String path) {
    int i = path.lastIndexOf('/');
    return i < 0 ? "" : path.substring(0, i);
  }

  void files(String path) {
    page(
        path.isEmpty() ? "Project files" : path,
        path.isEmpty() ? this::dashboard : () -> files(parent(path)));
    note(repo + " · " + branch);
    GitHub api = git;
    String project = repo, ref = branch;
    String url = GitHub.root(project) + "/contents/" + Rules.path(path) + "?ref=" + Rules.part(ref);
    secondary(
        "View directory on GitHub",
        () -> external(web() + "/tree/" + Rules.path(ref) + "/" + Rules.path(path)));
    async(
        () -> api.list(url),
        list -> {
          List<JSONObject> entries = new ArrayList<>();
          for (int i = 0; i < list.length(); i++) entries.add(list.getJSONObject(i));
          entries.sort(
              Comparator.comparing(
                  o -> (o.optString("type").equals("dir") ? "0" : "1") + o.optString("name")));
          if (list.length() >= 1000)
            note(
                "GitHub returns up to 1,000 items. Open the directory on GitHub for the full"
                    + " list.");
          moreFiles(entries, 0);
        });
  }

  void moreFiles(List<JSONObject> files, int start) {
    int end = Math.min(start + 60, files.size());
    for (JSONObject item : files.subList(start, end)) {
      String path = item.optString("path"), name = item.optString("name");
      if ("dir".equals(item.optString("type")))
        row("▸    " + name, () -> files(path)).setTextColor(VIOLET);
      else if ("file".equals(item.optString("type")) && item.optLong("size") <= 100000)
        row(name, () -> loadFile(path));
      else
        row(
            name + "   ↗",
            () -> external(web() + "/blob/" + Rules.path(branch) + "/" + Rules.path(path)));
    }
    if (end < files.size()) {
      secondary(
          "Show more",
          () -> {
            body.removeViewAt(body.getChildCount() - 1);
            moreFiles(files, end);
          });
    }
  }

  void loadFile(String path) {
    GitHub api = git;
    String project = repo, ref = branch;
    async(
        () -> {
          String head = api.branch(project, ref).getString("sha");
          JSONObject file =
              api.get(
                  GitHub.root(project)
                      + "/contents/"
                      + Rules.path(path)
                      + "?ref="
                      + Rules.part(head));
          if (!path.equals(file.getString("path")) || !"file".equals(file.getString("type")))
            throw new IOException("Open this item on GitHub.");
          return new String[] {head, file.getString("sha"), GitHub.decode(file)};
        },
        data -> edit(path, data[0], data[1], data[2], data[2]));
  }

  void edit(String path, String head, String sha, String source, String value) {
    editing = path;
    original = source;
    editHead = head;
    editSha = sha;
    page(
        path,
        () -> {
          if (saveDraft()) {
            editor = null;
            files(parent(path));
          }
        });
    note(repo + " · " + branch + " · " + head.substring(0, 7));
    boolean writable = session != null;
    if (writable && session.data.has("draft") && value.equals(source)) {
      note("You have a saved draft. Continue or discard it from the project to enable editing.");
      writable = false;
    }
    if (writable) {
      primary(
          "Review changes",
          () -> {
            if (editor.getText().toString().equals(original)) {
              error("Edit the file first.");
              return;
            }
            if (saveDraft()) review();
          });
      secondary(
          "Save draft & close",
          () -> {
            if (saveDraft()) {
              editor = null;
              dashboard();
            }
          });
    } else if (session == null) note("Sign in with GitHub to propose edits.");
    EditText field = input("File contents", value, false);
    field.setSingleLine(false);
    field.setInputType(
        InputType.TYPE_CLASS_TEXT
            | InputType.TYPE_TEXT_FLAG_MULTI_LINE
            | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
    field.setImeOptions(
        EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING | EditorInfo.IME_FLAG_NO_EXTRACT_UI);
    field.setTypeface(Typeface.MONOSPACE);
    field.setTextSize(14);
    field.setGravity(Gravity.TOP | Gravity.START);
    field.setMinLines(14);
    if (!writable) {
      field.setKeyListener(null);
      field.setTextIsSelectable(true);
    } else editor = field;
  }

  boolean saveDraft() {
    if (session == null || editor == null) return true;
    String value = editor.getText().toString();
    if (value.equals(original)) {
      clearDraft();
      return true;
    }
    try {
      JSONObject d =
          new JSONObject()
              .put("repo", repo)
              .put("branch", branch)
              .put("path", editing)
              .put("head", editHead)
              .put("sha", editSha)
              .put("original", original)
              .put("text", value);
      session.data.put("draft", d);
      vault.save(session);
      return true;
    } catch (Exception ex) {
      error("Could not save the draft.");
      return false;
    }
  }

  void clearDraft() {
    if (session != null && session.data.has("draft")) {
      session.data.remove("draft");
      try {
        vault.save(session);
      } catch (Exception ex) {
        toast("Could not clear the saved draft.");
      }
    }
  }

  void review() {
    String path = editing,
        head = editHead,
        sha = editSha,
        source = original,
        updated = editor.getText().toString();
    editor = null;
    page("Review changes", () -> edit(path, head, sha, source, updated));
    String project = repo, base = branch;
    GitHub api = git;
    note(project + " · " + base + "\n" + path);
    note(
        "Create a new branch and propose a pull request. Anyone with repository access can see the"
            + " changes.");
    EditText title =
        input("Pull request title", "Update " + path.substring(path.lastIndexOf('/') + 1), false);
    primary(
        "Create pull request",
        () -> {
          String summary = val(title);
          if (summary.isEmpty()) {
            error("Enter a title.");
            return;
          }
          confirm(
              "Submit to GitHub?",
              summary + "\n" + project + " → " + base,
              "Create",
              () ->
                  async(
                      () -> api.propose(project, base, head, path, sha, updated, summary),
                      pr -> {
                        clearDraft();
                        int number = pr.getInt("number");
                        page("Pull request #" + number, this::dashboard);
                        note(summary + " is ready for review.");
                        primary("View on GitHub", () -> external(web() + "/pull/" + number));
                        secondary("Back to project", this::dashboard);
                      }));
        });
    label("Changed section");
    String[] before = source.split("\n", -1), after = updated.split("\n", -1);
    int left = 0, a = before.length, b = after.length;
    while (left < a && left < b && before[left].equals(after[left])) left++;
    while (a > left && b > left && before[a - 1].equals(after[b - 1])) {
      a--;
      b--;
    }
    note("Starting at line " + (left + 1));
    snippet(before, left, a, "− ", 0xff982f39);
    snippet(after, left, b, "+ ", 0xff137155);
  }

  void snippet(String[] lines, int start, int end, String prefix, int color) {
    if (end <= start) return;
    StringBuilder out = new StringBuilder();
    for (int i = start; i < end; i++) out.append(prefix).append(lines[i]).append('\n');
    text(out.toString(), 14, color, 12).setTypeface(Typeface.MONOSPACE);
  }

  void commits() {
    page("Recent commits", this::dashboard);
    note(repo + " · " + branch + " · Times in UTC");
    secondary("Refresh", this::commits);
    GitHub api = git;
    String url = GitHub.root(repo) + "/commits?sha=" + Rules.part(branch) + "&per_page=30";
    async(
        () -> api.list(url),
        items -> {
          for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.getJSONObject(i),
                commit = item.getJSONObject("commit"),
                account = item.optJSONObject("author");
            JSONObject author = commit.optJSONObject("author");
            String who =
                account != null
                    ? "@" + account.optString("login")
                    : (author == null ? "Unknown" : author.optString("name"));
            String stamp =
                author == null ? "" : author.optString("date").replace('T', ' ').replace("Z", "");
            String sha = item.getString("sha");
            row(
                who + "  ·  " + stamp + "\n" + commit.optString("message").split("\n", 2)[0],
                () -> external(web() + "/commit/" + sha));
          }
        });
  }

  void discussions() {
    page("Team activity", this::dashboard);
    note(repo + " · All branches");
    if (session != null) primary("Start an issue", this::newIssue);
    secondary("Refresh", this::discussions);
    label("Recently updated open issues and PRs");
    GitHub api = git;
    String project = repo;
    async(
        () ->
            api.list(
                GitHub.root(project)
                    + "/issues?state=open&sort=updated&direction=desc&per_page=40"),
        items -> {
          if (items.length() == 0) note("No open discussions yet.");
          for (int i = 0; i < items.length(); i++) {
            JSONObject entry = items.getJSONObject(i);
            int number = entry.getInt("number");
            row(
                (entry.has("pull_request") ? "PR" : "Issue")
                    + " #"
                    + number
                    + "    "
                    + entry.getString("title")
                    + "\n@"
                    + entry.getJSONObject("user").optString("login")
                    + "  ·  "
                    + entry.optString("updated_at").replace("T", " ").replace("Z", " UTC"),
                () -> thread(number));
          }
          row("All activity on GitHub", () -> external(web() + "/issues"));
        });
  }

  void newIssue() {
    page("New issue", this::discussions);
    note(
        "This will be visible to everyone with access to "
            + repo
            + ". Public repository issues are public.");
    EditText title = input("Title", "", false), content = input("Message", "", false);
    content.setSingleLine(false);
    content.setMinLines(4);
    GitHub api = git;
    String url = GitHub.root(repo) + "/issues";
    primary(
        "Post issue on GitHub",
        () -> {
          String subject = val(title), msg = val(content);
          if (subject.isEmpty()) {
            error("Add a title.");
            return;
          }
          confirm(
              "Create issue on " + repo + "?",
              subject,
              "Post",
              () ->
                  async(
                      () -> api.post(url, new JSONObject().put("title", subject).put("body", msg)),
                      issue -> thread(issue.getInt("number"))));
        });
  }

  void thread(int number) {
    page("#" + number, this::discussions);
    GitHub api = git;
    String url = GitHub.root(repo) + "/issues/" + number;
    async(
        () -> api.get(url),
        issue -> {
          text(issue.getString("title"), 20, INK, 8);
          String link = web() + (issue.has("pull_request") ? "/pull/" : "/issues/") + number;
          row("View on GitHub", () -> external(link));
          secondary("Share discussion", () -> share(link));
          comment(issue);
          int count = issue.getInt("comments");
          if (count == 0) {
            reply(url, number);
            return;
          }
          if (count > 50) note("Showing the last page. View the full discussion on GitHub.");
          async(
              () -> api.list(url + "/comments?per_page=50&page=" + ((count + 49) / 50)),
              comments -> {
                for (int i = 0; i < comments.length(); i++) comment(comments.getJSONObject(i));
                reply(url, number);
              });
        });
  }

  void comment(JSONObject item) {
    JSONObject user = item.optJSONObject("user");
    text(user == null ? "Former contributor" : "@" + user.optString("login"), 15, VIOLET, 21);
    if (!item.isNull("body")) text(item.optString("body"), 15, INK, 6).setTextIsSelectable(true);
  }

  void reply(String url, int number) {
    if (session == null) return;
    label("Reply as @" + session.field("login"));
    EditText content = input("Write a comment", "", false);
    content.setSingleLine(false);
    content.setMinLines(3);
    GitHub api = git;
    primary(
        "Post comment on GitHub",
        () -> {
          String msg = val(content);
          if (msg.isEmpty()) {
            error("Enter your comment.");
            return;
          }
          confirm(
              "Comment on " + repo + " #" + number + "?",
              "Everyone with access to this repository can read your reply.",
              "Post",
              () ->
                  async(
                      () -> api.post(url + "/comments", new JSONObject().put("body", msg)),
                      posted -> thread(number)));
        });
  }
}
