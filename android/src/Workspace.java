package win.rollsgame.codepocket;
import android.app.*;
import android.app.job.*;
import android.content.*;
import android.os.*;
import android.net.Uri;

import android.view.*;
import android.webkit.*;
import android.widget.*;
import android.text.InputType;
import java.util.*;

import java.security.*;
import javax.crypto.*;
import javax.crypto.spec.*;
import org.json.JSONObject;

abstract class Workspace extends Screen {
 abstract int slot();
 SharedPreferences store;
 WebView browser;
 boolean active,processing;
 static boolean initialized;
 public void onCreate(Bundle b){
  super.onCreate(b);
  if(!initialized){WebView.setDataDirectorySuffix("cp"+slot());initialized=true;}
  store=getSharedPreferences("profile"+slot(),MODE_PRIVATE);
  if(store.getLong("until",0)>System.currentTimeMillis())unlock();else setup();
 }
 EditText field(String label,int mode){
  EditText v=new EditText(this);v.setHint(label);v.setInputType(mode);v.setTextSize(16);v.setSingleLine(true);
  v.setSaveEnabled(false);v.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
  v.setMinHeight(dp(58));body.addView(v);return v;
 }
 EditText pin(){return field("Profile PIN · 6 or more digits",InputType.TYPE_CLASS_NUMBER|InputType.TYPE_NUMBER_VARIATION_PASSWORD);}
 void setup(){
  page("Pair profile "+slot());
  text("Use your team’s CodePocket address. Check the domain before you sign in.",16,gray);
  EditText address=field("https://your-team.example",InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_URI);
  address.setText(store.getString("host",""));
  button("Sign in with GitHub  ↗",true,()->{
   try{
    String host=Net.origin(address.getText().toString());
    store.edit().putString("host",host).apply();
    address.setText(host);
    startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(host+"/mobile/pair")));
   }catch(Exception e){info("Use a valid HTTPS host without a path or port.");}
  });
  text("Return with the one-time code. Check your GitHub name in the browser first.",15,gray);
  EditText code=field("One-time code",InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
  EditText secret=pin();
  CheckBox alerts=new CheckBox(this);alerts.setText("Notify me about file changes");body.addView(alerts);
  button("Connect workspace",true,()->{
   String host=store.getString("host",""),value=code.getText().toString().trim(),digits=secret.getText().toString();
   if(host.isEmpty()||!address.getText().toString().equals(host)||!value.matches("[0-9a-f]{24}")||!digits.matches("[0-9]{6,32}")){info("Sign in first, then enter your code and a 6–32 digit PIN.");return;}
   boolean opt=alerts.isChecked();
   run(()->{
    String reply=Net.post(host,"/mobile/redeem",value);
    if(reply==null)throw new Exception();
    JSONObject data=new JSONObject(reply);
    if(isDestroyed()||isFinishing())return;
    String session=data.getString("session"),watch=data.getString("watch");
    if(!session.matches("[0-9a-f]{64}")||!watch.matches("[0-9a-f]{64}"))throw new Exception();
    byte[] salt=new byte[16];new SecureRandom().nextBytes(salt);
    Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
    cipher.init(Cipher.ENCRYPT_MODE,key(digits,salt));
    store.edit().clear().putString("host",host).putString("salt",enc(salt)).putString("iv",enc(cipher.getIV()))
     .putString("box",enc(cipher.doFinal(session.getBytes("UTF-8")))).putLong("until",data.getLong("until")).putString("watch",opt?watch:"").commit();
    runOnUiThread(()->{if(!isFinishing()&&!isDestroyed()){
     if(opt)enableAlerts();
     code.setText("");secret.setText("");unlock();info("Paired. Sign out of GitHub in the browser on shared phones.");
    }});
   },"Could not pair. Check your host and get a fresh code.");
  });
  button("Back to profiles",false,this::finish);
 }
 interface Action{void perform()throws Exception;}
 void run(Action fn,String message){
  if(processing)return;processing=true;
  new Thread(()->{try{fn.perform();}catch(Exception ex){runOnUiThread(()->info(message));}finally{runOnUiThread(()->processing=false);}}).start();
 }
 String enc(byte[] b){return Base64.getEncoder().encodeToString(b);}
 byte[] val(String k){return Base64.getDecoder().decode(store.getString(k,""));}
 SecretKey key(String pin,byte[] salt)throws Exception{
  PBEKeySpec spec=new PBEKeySpec(pin.toCharArray(),salt,310000,256);
  try{return new SecretKeySpec(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded(),"AES");}
  finally{spec.clearPassword();}
 }
 void enableAlerts(){
  if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)
   requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},1);
  Class<?> cls=slot()==1?Alerts1.class:slot()==2?Alerts2.class:Alerts3.class;
  getSystemService(JobScheduler.class).schedule(new JobInfo.Builder(slot(),new ComponentName(this,cls)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(900000).build());
 }
 void unlock(){
  page("Profile "+slot());
  text(store.getString("host",""),16,gray);
  text("Your workspace locks when you leave the app. Sessions last up to one hour.",15,gray);
  EditText field=pin();
  button("Unlock",true,()->{
   String pin=field.getText().toString();field.setText("");
   if(System.currentTimeMillis()>=store.getLong("until",0)){setup();return;}
   if(store.getLong("delay",0)>System.currentTimeMillis()){info("Wait before trying again.");return;}
   run(()->{
    Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
    cipher.init(Cipher.DECRYPT_MODE,key(pin,val("salt")),new GCMParameterSpec(128,val("iv")));
    String token;
    try{token=new String(cipher.doFinal(val("box")),"UTF-8");}
    catch(Exception e){
     int tries=store.getInt("tries",0)+1;
     store.edit().putInt("tries",tries).putLong("delay",System.currentTimeMillis()+(tries>=5?60000:0)).apply();
     throw e;
    }
    store.edit().remove("tries").remove("delay").apply();
    runOnUiThread(()->{if(active&&!isFinishing())open(token);});
   },"PIN did not match.");
  });
  button("Switch profiles",false,this::finish);
  button("Forget this profile",false,()->new AlertDialog.Builder(this).setMessage("Remove the local session and alerts? The server session expires separately.").setPositiveButton("Forget",(d,w)->forget()).setNegativeButton("Cancel",null).show());
 }
 void forget(){
  store.edit().clear().commit();getSystemService(JobScheduler.class).cancel(slot());
  CookieManager.getInstance().removeAllCookies(null);WebStorage.getInstance().deleteAllData();finish();
 }
 void open(String token){
  String host=Net.origin(store.getString("host",""));
  CookieManager cookies=CookieManager.getInstance();
  cookies.removeAllCookies(ignored->cookies.setCookie(host,"session="+token+"; Path=/; Secure; HttpOnly; SameSite=Lax",ok->{
   if(!ok||isDestroyed()||isFinishing()||!active||browser!=null)return;
   LinearLayout frame=new LinearLayout(this);frame.setOrientation(LinearLayout.VERTICAL);insets(frame);
   Button lock=new Button(this);lock.setAllCaps(false);lock.setText("Lock & switch   ·   Profile "+slot());lock.setOnClickListener(v->finish());frame.addView(lock);
   browser=new WebView(this);WebSettings prefs=browser.getSettings();
   prefs.setJavaScriptEnabled(true);prefs.setDomStorageEnabled(true);prefs.setAllowFileAccess(false);prefs.setAllowContentAccess(false);
   prefs.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);cookies.setAcceptThirdPartyCookies(browser,false);
   browser.setWebViewClient(new WebViewClient(){
    public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest request){
     Uri uri=request.getUrl();
     if(!request.isForMainFrame())return false;
     if(!"https".equals(uri.getScheme())||!host.equals("https://"+uri.getEncodedAuthority())){
      info("External navigation blocked. Pair again if signed out.");return true;
     }
     return uri.getPath().startsWith("/mobile/")||uri.getPath().startsWith("/login/");
    }
   });
   browser.setWebChromeClient(new WebChromeClient());
   frame.addView(browser,new LinearLayout.LayoutParams(-1,0,1));setContentView(frame);browser.loadUrl(host+"/");
  }));
 }
 protected void onResume(){super.onResume();active=true;}
 protected void onPause(){active=false;super.onPause();}
 protected void onStop(){super.onStop();if(browser!=null)finish();}
 protected void onDestroy(){
  if(browser!=null){
   browser.stopLoading();browser.clearCache(true);
   ((ViewGroup)browser.getParent()).removeView(browser);browser.destroy();
   CookieManager.getInstance().removeAllCookies(null);
  }
  super.onDestroy();
 }
}
