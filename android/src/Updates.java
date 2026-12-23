package win.rollsgame.codepocket;
import android.app.*;
import android.app.job.*;
import android.content.*;
import android.os.*;
import org.json.JSONTokener;

abstract class Updates extends JobService {
 abstract int slot();
 volatile boolean stopped;
 public boolean onStopJob(JobParameters p){stopped=true;return false;}
 public boolean onStartJob(JobParameters p){
  stopped=false;
  new Thread(()->{
   SharedPreferences s=getSharedPreferences("profile"+slot(),MODE_PRIVATE);
   String key=s.getString("watch","");
   try{
    if(key.isEmpty()||s.getLong("until",0)<=System.currentTimeMillis()){getSystemService(JobScheduler.class).cancel(slot());return;}
    String data=Net.post(s.getString("host",""),"/mobile/status",key);
    if(data==null){getSystemService(JobScheduler.class).cancel(slot());return;}
    String change=(String)new JSONTokener(data).nextValue();
    if(!change.matches("[a-f0-9]{64}")||stopped||!s.getString("watch","").equals(key))return;
    String old=s.getString("snapshot","");
    s.edit().putString("snapshot",change).apply();
    if(!old.isEmpty()&&!change.equals(old)&&(Build.VERSION.SDK_INT<33||checkSelfPermission("android.permission.POST_NOTIFICATIONS")==0)){
     NotificationManager m=getSystemService(NotificationManager.class);
     m.createNotificationChannel(new NotificationChannel("changes","Project changes",NotificationManager.IMPORTANCE_DEFAULT));
     PendingIntent open=PendingIntent.getActivity(this,slot(),new Intent(this,Home.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
     m.notify(slot(),new Notification.Builder(this,"changes").setSmallIcon(R.drawable.notice).setContentTitle("CodePocket · Profile "+slot()).setContentText("Project files have changed. Unlock to review.").setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true).setContentIntent(open).build());
    }
   }catch(Exception ignored){}finally{if(!stopped)jobFinished(p,false);}
  }).start();return true;
 }
}
