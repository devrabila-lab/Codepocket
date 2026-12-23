package win.rollsgame.codepocket;
import android.app.*;
import android.content.*;
import android.os.*;
import android.graphics.*;
import android.view.*;
import android.widget.*;
import android.graphics.drawable.GradientDrawable;

abstract class Screen extends Activity {
 LinearLayout body;
 final int ink=0xff201c38,violet=0xff5634d1,gray=0xff565371;
 int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
 public void onCreate(Bundle s){
  super.onCreate(s);
  getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE,WindowManager.LayoutParams.FLAG_SECURE);
 }
 void insets(View root){
  root.setOnApplyWindowInsetsListener((v,w)->{v.setPadding(w.getSystemWindowInsetLeft(),w.getSystemWindowInsetTop(),w.getSystemWindowInsetRight(),w.getSystemWindowInsetBottom());return w.consumeSystemWindowInsets();});
 }
 void page(String title){
  ScrollView sc=new ScrollView(this);insets(sc);
  body=new LinearLayout(this);body.setOrientation(LinearLayout.VERTICAL);
  body.setPadding(dp(24),dp(36),dp(24),dp(36));sc.addView(body);setContentView(sc);
  TextView brand=text("〈/〉   CODEPOCKET",14,violet);brand.setLetterSpacing(.1f);
  text(title,32,ink).setTypeface(Typeface.DEFAULT_BOLD);
 }
 TextView text(String s,int size,int color){
  TextView v=new TextView(this);v.setText(s);v.setTextSize(size);v.setTextColor(color);v.setPadding(0,dp(10),0,dp(10));body.addView(v);return v;
 }
 Button button(String s,boolean primary,Runnable tap){
  Button v=new Button(this);v.setAllCaps(false);v.setText(s);v.setTextSize(16);v.setTextColor(primary?Color.WHITE:violet);
  GradientDrawable bg=new GradientDrawable();bg.setColor(primary?violet:Color.WHITE);bg.setCornerRadius(dp(15));bg.setStroke(dp(1),primary?violet:0xffdedbf2);v.setBackground(bg);
  LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.topMargin=dp(12);
  v.setMinHeight(dp(54));v.setOnClickListener(x->tap.run());body.addView(v,lp);return v;
 }
 void info(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
}
public final class Home extends Screen {
 public void onCreate(Bundle s){
  super.onCreate(s);page("Choose a profile");
  text("One device, separate workspaces. Each person pairs their own GitHub account.",17,gray);
  Class<?>[] slots={Slot1.class,Slot2.class,Slot3.class};
  for(int i=0;i<3;i++){
   Class<?> cls=slots[i];
   Button b=button("Profile 0"+(i+1)+"     →",false,()->startActivity(new Intent(this,cls)));
   b.setMinHeight(dp(76));
  }
  text("Use the same number each time. Wait for Synced before locking your profile.",14,gray);
  button("How to connect",true,()->new AlertDialog.Builder(this).setTitle("Connect your team")
   .setMessage("Ask your team owner for the HTTPS address of their CodePocket server. Choose a profile and enter that address. Sign in with GitHub in your browser, check the username, then enter the one-time code here. Never share your code.").setPositiveButton("Got it",null).show());
 }
}
