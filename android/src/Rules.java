package win.rollsgame.codepocket;

import java.net.URLEncoder;
import java.util.regex.Pattern;

final class Rules {
  static String repo(String input) {
    String repo =
        input
            .trim()
            .replaceFirst("(?i)^https://github\\.com/", "")
            .replaceFirst("/$", "")
            .replaceFirst("\\.git$", "");
    if (!Pattern.matches("[A-Za-z0-9-]{1,39}/[A-Za-z0-9_.-]{1,100}", repo)
        || repo.endsWith("/.")
        || repo.endsWith("/.."))
      throw new IllegalArgumentException("Enter a GitHub URL or owner/repository.");
    return repo;
  }

  static String part(String value) {
    try {
      return URLEncoder.encode(value, "UTF-8").replace("+", "%20");
    } catch (Exception ex) {
      throw new IllegalArgumentException("Invalid path.");
    }
  }

  static String path(String path) {
    if (path.isEmpty()) return "";
    StringBuilder out = new StringBuilder();
    for (String seg : path.split("/", -1)) {
      if (seg.equals(".") || seg.equals("..") || seg.isEmpty())
        throw new IllegalArgumentException("Invalid path.");
      if (out.length() > 0) out.append('/');
      out.append(part(seg));
    }
    return out.toString();
  }

  static boolean changed(String last, String now) {
    return !last.isEmpty() && !now.isEmpty() && !last.equals(now);
  }

  static String codex(String url) {
    if (!url.matches("https://(chatgpt\\.com/codex|codex\\.openai\\.com)(/[A-Za-z0-9._/-]*)?")
        || url.contains(".."))
      throw new IllegalArgumentException("Use a Codex task URL without query parameters.");
    return url;
  }
}
