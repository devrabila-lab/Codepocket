package win.rollsgame.codepocket;

import android.app.*;
import android.app.job.*;
import android.content.*;
import java.util.concurrent.*;
import org.json.JSONObject;

public class ActivityJob extends JobService {
  static final String CHANNEL = "team";
  static final int JOB = 73;
  private Future<?> running;
  private final ExecutorService executor = Executors.newSingleThreadExecutor();

  static boolean enable(Context ctx) {
    NotificationManager m = ctx.getSystemService(NotificationManager.class);
    m.createNotificationChannel(
        new NotificationChannel(
            CHANNEL, "Project activity", NotificationManager.IMPORTANCE_DEFAULT));
    if (!m.areNotificationsEnabled()
        || m.getNotificationChannel(CHANNEL).getImportance() == NotificationManager.IMPORTANCE_NONE)
      return false;
    JobInfo config =
        new JobInfo.Builder(JOB, new ComponentName(ctx, ActivityJob.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setPersisted(true)
            .setPeriodic(15 * 60 * 1000L)
            .build();
    return ctx.getSystemService(JobScheduler.class).schedule(config) == JobScheduler.RESULT_SUCCESS;
  }

  static void disable(Context ctx) {
    new Vault(ctx).stopWatch();
    ctx.getSystemService(JobScheduler.class).cancel(JOB);
    ctx.getSystemService(NotificationManager.class).cancel(JOB);
  }

  @Override
  public boolean onStartJob(JobParameters params) {
    Vault vault = new Vault(this);
    String encrypted = vault.store.getString(Vault.WATCH, "");
    if (encrypted.isEmpty()) return false;
    running =
        executor.submit(
            () -> {
              try {
                JSONObject cfg = vault.watched(encrypted);
                String stamp =
                    new GitHub(cfg.getString("token"))
                        .stamp(cfg.getString("repo"), cfg.getString("branch"));
                getMainExecutorCompat(
                    () -> {
                      if (encrypted.equals(vault.store.getString(Vault.WATCH, ""))) {
                        if (Rules.changed(vault.store.getString("last", ""), stamp)) {
                          notifyActivity();
                        }
                        vault.store.edit().putString("last", stamp).apply();
                      }
                      jobFinished(params, false);
                    });
              } catch (Exception ex) {
                if (!Thread.currentThread().isInterrupted()) jobFinished(params, false);
              }
            });
    return true;
  }

  private void getMainExecutorCompat(Runnable task) {
    new android.os.Handler(getMainLooper()).post(task);
  }

  private void notifyActivity() {
    PendingIntent open =
        PendingIntent.getActivity(
            this,
            0,
            new Intent(this, MainActivity.class),
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    Notification message =
        new Notification.Builder(this, CHANNEL)
            .setContentTitle("Project activity")
            .setContentText("Open CodePocket to check new changes or discussion.")
            .setSmallIcon(R.drawable.notice)
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setContentIntent(open)
            .setAutoCancel(true)
            .build();
    try {
      getSystemService(NotificationManager.class).notify(JOB, message);
    } catch (SecurityException ignored) {
    }
  }

  @Override
  public boolean onStopJob(JobParameters params) {
    if (running != null) running.cancel(true);
    return false;
  }

  @Override
  public void onDestroy() {
    executor.shutdownNow();
    super.onDestroy();
  }
}
