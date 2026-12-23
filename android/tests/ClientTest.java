package win.rollsgame.codepocket;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.*;

public class ClientTest {
  static final String PROJECT = "devrabila-lab/Codepocket";

  static class Fixture extends GitHub {
    String ref;
    int writes = 0;
    boolean fail;

    Fixture() {
      super(null);
    }

    @Override
    String call(String method, String suffix, JSONObject data) throws Exception {
      assert suffix.startsWith("/repos/" + PROJECT + "/");
      if (method.equals("GET")) {
        if (suffix.contains("/issues?")) return "[{\"number\":2,\"updated_at\":\"now\"}]";
        assert suffix.endsWith("/branches/team%2Fwork");
        return "{\"commit\":{\"sha\":\"head\"}}";
      }
      writes++;
      if (writes == 1) {
        assert method.equals("POST") && suffix.endsWith("/git/refs");
        assert data.getString("sha").equals("head");
        ref = data.getString("ref").substring(11);
        assert ref.startsWith("codepocket/android-");
      } else if (writes == 2) {
        assert method.equals("PUT") && suffix.endsWith("/contents/folder/hello%20world.txt");
        assert data.getString("branch").equals(ref) && data.getString("sha").equals("blob");
        assert new String(
                Base64.getDecoder().decode(data.getString("content")), StandardCharsets.UTF_8)
            .equals("हैलो\n");
        if (fail) throw new IOException("Conflict");
      } else {
        assert method.equals("POST") && suffix.endsWith("/pulls");
        assert data.getString("base").equals("team/work") && data.getString("head").equals(ref);
        return "{\"number\":4}";
      }
      return "{}";
    }

    JSONObject propose(String head) throws Exception {
      return propose(
          PROJECT, "team/work", head, "folder/hello world.txt", "blob", "हैलो\n", "Test");
    }
  }

  interface Check {
    void run() throws Exception;
  }

  static void reject(Check c) throws Exception {
    try {
      c.run();
      throw new AssertionError("Expected rejection");
    } catch (IOException | IllegalArgumentException expected) {
    }
  }

  public static void main(String[] args) throws Exception {
    assert Rules.repo("https://github.com/" + PROJECT + ".git").equals(PROJECT);
    reject(() -> Rules.repo("https://example.com/org/repo"));
    reject(() -> Rules.repo("org/.."));
    reject(() -> Rules.path("src/../secret"));
    reject(() -> Rules.codex("https://chatgpt.com.example/codex"));
    assert Rules.path("src/a #%.js").equals("src/a%20%23%25.js");
    assert !Rules.changed("", "first")
        && !Rules.changed("same", "same")
        && Rules.changed("first", "second");
    JSONObject file =
        new JSONObject().put("size", 3).put("content", "YWJj\n").put("encoding", "base64");
    assert GitHub.decode(file).equals("abc");
    reject(() -> GitHub.decode(file.put("content", "AA==")));
    reject(() -> GitHub.decode(file.put("size", 100001)));
    Fixture f = new Fixture();
    assert f.stamp(PROJECT, "team/work").equals("head:now:2");
    reject(() -> f.propose("stale"));
    assert f.writes == 0;
    assert f.propose("head").getInt("number") == 4 && f.writes == 3;
    Fixture broken = new Fixture();
    broken.fail = true;
    try {
      broken.propose("head");
      throw new AssertionError("Expected partial failure");
    } catch (IOException ex) {
      assert broken.writes == 2 && ex.getMessage().contains(broken.ref);
    }
    System.out.println("Passed URL, UTF-8, file size, notification, conflict and mock PR checks.");
    if (Arrays.asList(args).contains("--public")) {
      GitHub client = new GitHub(null);
      assert client.get(GitHub.root(PROJECT)).getString("full_name").equalsIgnoreCase(PROJECT);
      assert client.stamp(PROJECT, "main").length() >= 41;
      assert client.list(GitHub.root(PROJECT) + "/contents/?ref=main").length() > 0;
      assert GitHub.decode(client.get(GitHub.root(PROJECT) + "/contents/README.md?ref=main"))
          .contains("CodePocket");
      System.out.println(
          "Read CodePocket metadata, main branch, issues, directory and README using public"
              + " GitHub.");
    }
  }
}
