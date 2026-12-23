package win.rollsgame.codepocket;

import java.io.*;
import java.net.*;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.UUID;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

class GitHub {
  static final String API = "https://api.github.com";
  private final String token;

  GitHub(String token) {
    this.token = token;
  }

  static class Failure extends IOException {
    final int code;

    Failure(int code, String message) {
      super(message);
      this.code = code;
    }
  }

  static String request(String url, String method, String body, String token) throws Exception {
    HttpsURLConnection con = (HttpsURLConnection) new URL(url).openConnection();
    con.setConnectTimeout(15000);
    con.setReadTimeout(25000);
    con.setInstanceFollowRedirects(false);
    con.setUseCaches(false);
    con.setRequestMethod(method);
    con.setRequestProperty("User-Agent", "CodePocket-Android/1.0");
    con.setRequestProperty("Accept", "application/json");
    if (token != null) {
      if (!url.startsWith(API + "/")) throw new IOException("Invalid API destination.");
      con.setRequestProperty("Authorization", "Bearer " + token);
    }
    try {
      if (body != null) {
        con.setRequestProperty("Content-Type", "application/json");
        con.setDoOutput(true);
        try (OutputStream os = con.getOutputStream()) {
          os.write(body.getBytes(StandardCharsets.UTF_8));
        }
      }
      int code = con.getResponseCode();
      if (code < 200 || code >= 300) {
        String msg = "GitHub request failed (" + code + ").";
        if (code == 401) msg = "Your GitHub authorization expired. Sign in again.";
        if (code == 403) msg = "Check GitHub permissions or rate limits.";
        if (code == 404) msg = "Unavailable. Check the repository, branch and account permissions.";
        if (code == 409 || code == 422)
          msg = "GitHub could not apply this change. Refresh and review the latest version.";
        throw new Failure(code, msg);
      }
      try (InputStream in = con.getInputStream();
          ByteArrayOutputStream out = new ByteArrayOutputStream()) {
        byte[] chunk = new byte[8192];
        for (int n; (n = in.read(chunk)) >= 0; ) {
          if (out.size() + n > 5000000)
            throw new IOException("Response too large. Open on GitHub instead.");
          out.write(chunk, 0, n);
        }
        return out.toString("UTF-8");
      }
    } finally {
      con.disconnect();
    }
  }

  static JSONObject device(String client, String code, boolean privateAccess) throws Exception {
    JSONObject data = new JSONObject().put("client_id", client);
    if (code == null) data.put("scope", privateAccess ? "repo" : "public_repo");
    else
      data.put("device_code", code)
          .put("grant_type", "urn:ietf:params:oauth:grant-type:device_code");
    String url =
        code == null
            ? "https://github.com/login/device/code"
            : "https://github.com/login/oauth/access_token";
    return new JSONObject(request(url, "POST", data.toString(), null));
  }

  String call(String method, String suffix, JSONObject data) throws Exception {
    return request(API + suffix, method, data == null ? null : data.toString(), token);
  }

  JSONObject get(String suffix) throws Exception {
    return new JSONObject(call("GET", suffix, null));
  }

  JSONArray list(String suffix) throws Exception {
    return new JSONArray(call("GET", suffix, null));
  }

  JSONObject post(String suffix, JSONObject data) throws Exception {
    return new JSONObject(call("POST", suffix, data));
  }

  static String root(String repo) {
    return "/repos/" + Rules.repo(repo);
  }

  JSONObject branch(String repo, String branch) throws Exception {
    return get(root(repo) + "/branches/" + Rules.part(branch)).getJSONObject("commit");
  }

  String stamp(String repo, String branch) throws Exception {
    String sha = branch(repo, branch).getString("sha");
    JSONArray activity =
        list(root(repo) + "/issues?state=all&sort=updated&direction=desc&per_page=1");
    JSONObject first = activity.optJSONObject(0);
    return sha
        + ":"
        + (first == null ? "" : first.optString("updated_at") + ":" + first.optInt("number"));
  }

  static String decode(JSONObject file) throws Exception {
    if (!"base64".equals(file.optString("encoding")) || file.optInt("size") > 100000)
      throw new IOException("Open this file on GitHub. The editor supports text up to 100 KB.");
    byte[] raw = Base64.getMimeDecoder().decode(file.getString("content"));
    String text = StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(raw)).toString();
    if (text.indexOf(0) >= 0) throw new IOException("This is a binary file.");
    return text;
  }

  JSONObject propose(
      String repo, String base, String head, String path, String sha, String text, String title)
      throws Exception {
    if (text.getBytes(StandardCharsets.UTF_8).length > 100000)
      throw new IOException("The file exceeds 100 KB.");
    if (!branch(repo, base).getString("sha").equals(head))
      throw new IOException(
          "The branch changed. Save a copy of your edits and reload before submitting.");
    String location = root(repo);
    String name = "codepocket/android-" + UUID.randomUUID().toString().substring(0, 12);
    post(
        location + "/git/refs", new JSONObject().put("ref", "refs/heads/" + name).put("sha", head));
    try {
      JSONObject commit =
          new JSONObject()
              .put("message", title)
              .put("branch", name)
              .put("sha", sha)
              .put(
                  "content",
                  Base64.getEncoder().encodeToString(text.getBytes(StandardCharsets.UTF_8)));
      call("PUT", location + "/contents/" + Rules.path(path), commit);
      return post(
          location + "/pulls",
          new JSONObject()
              .put("title", title)
              .put("head", name)
              .put("base", base)
              .put("body", "Proposed from CodePocket for Android."));
    } catch (Exception ex) {
      throw new IOException(
          "Check branch "
              + name
              + " and open pull requests on GitHub before retrying. "
              + ex.getMessage());
    }
  }
}
