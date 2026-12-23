package win.rollsgame.codepocket;

import android.content.*;
import android.security.keystore.*;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;
import javax.crypto.*;
import javax.crypto.spec.*;
import org.json.JSONObject;

/**
 * Account encryption needs both this installation's Keystore key and the per-profile passphrase.
 */
final class Vault {
  static final String WATCH = "watch";
  private static final SecureRandom RNG = new SecureRandom();
  final SharedPreferences store;

  Vault(Context ctx) {
    store = ctx.getSharedPreferences("profiles", Context.MODE_PRIVATE);
  }

  static synchronized SecretKey key(String alias, boolean create) throws Exception {
    KeyStore keys = KeyStore.getInstance("AndroidKeyStore");
    keys.load(null);
    if (keys.containsAlias(alias)) return (SecretKey) keys.getKey(alias, null);
    if (!create) throw new GeneralSecurityException("Profile unavailable.");
    KeyGenerator gen = KeyGenerator.getInstance("AES", "AndroidKeyStore");
    gen.init(
        new KeyGenParameterSpec.Builder(
                alias, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setKeySize(256)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .build());
    return gen.generateKey();
  }

  private static synchronized void removeKey(String alias) throws Exception {
    KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
    ks.load(null);
    ks.deleteEntry(alias);
  }

  private static String encode(byte[] data) {
    return Base64.encodeToString(data, Base64.NO_WRAP);
  }

  private static byte[] decode(String value) {
    return Base64.decode(value, Base64.NO_WRAP);
  }

  private static String seal(SecretKey key, String text) throws Exception {
    Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
    c.init(Cipher.ENCRYPT_MODE, key);
    return encode(c.getIV()) + "." + encode(c.doFinal(text.getBytes(StandardCharsets.UTF_8)));
  }

  private static String open(SecretKey key, String value) throws Exception {
    String[] fields = value.split("\\.");
    Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
    c.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, decode(fields[0])));
    return new String(c.doFinal(decode(fields[1])), StandardCharsets.UTF_8);
  }

  private static SecretKey derive(char[] pass, byte[] salt) throws Exception {
    PBEKeySpec spec = new PBEKeySpec(pass, salt, 210000, 256);
    try {
      byte[] raw =
          SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
      try {
        return new SecretKeySpec(raw, "AES");
      } finally {
        Arrays.fill(raw, (byte) 0);
      }
    } finally {
      spec.clearPassword();
      Arrays.fill(pass, '\0');
    }
  }

  static final class Session {
    final String id, salt;
    final SecretKey secret;
    final JSONObject data;

    Session(String id, String salt, SecretKey secret, JSONObject data) {
      this.id = id;
      this.salt = salt;
      this.secret = secret;
      this.data = data;
    }

    String field(String k) {
      return data.optString(k, "");
    }

    GitHub client() {
      return new GitHub(field("token"));
    }
  }

  Session create(JSONObject user, String token, String client, char[] pass) throws Exception {
    byte[] salt = new byte[16];
    RNG.nextBytes(salt);
    String id = "account-" + user.getLong("id");
    JSONObject data =
        new JSONObject()
            .put("client", client)
            .put("token", token)
            .put("login", user.getString("login"));
    Session s = new Session(id, encode(salt), derive(pass, salt), data);
    save(s);
    return s;
  }

  void save(Session s) throws Exception {
    String encrypted = seal(key(s.id, true), s.salt + "|" + seal(s.secret, s.data.toString()));
    store.edit().putString(s.id, encrypted).putString("label-" + s.id, s.field("login")).apply();
  }

  Session unlock(String id, char[] pass) throws Exception {
    String[] payload = open(key(id, false), store.getString(id, "")).split("\\|", 2);
    SecretKey secret = derive(pass, decode(payload[0]));
    return new Session(id, payload[0], secret, new JSONObject(open(secret, payload[1])));
  }

  void remove(String id) throws Exception {
    if (id.equals(store.getString("watch-id", ""))) stopWatch();
    store.edit().remove(id).remove("label-" + id).apply();
    removeKey(id);
  }

  // Background checks are a separate explicit opt-in. No screen can unlock a profile using this
  // key.
  void watch(Session session, String stamp) throws Exception {
    JSONObject cfg = new JSONObject();
    for (String field : new String[] {"repo", "branch", "token"})
      cfg.put(field, session.field(field));
    String payload = seal(key(WATCH, true), cfg.toString());
    store
        .edit()
        .putString(WATCH, payload)
        .putString("watch-id", session.id)
        .putString("last", stamp)
        .apply();
  }

  void stopWatch() {
    store.edit().remove(WATCH).remove("watch-id").remove("last").apply();
    try {
      removeKey(WATCH);
    } catch (Exception ignored) {
    }
  }

  JSONObject watched(String payload) throws Exception {
    return new JSONObject(open(key(WATCH, false), payload));
  }
}
