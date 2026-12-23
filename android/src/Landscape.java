package win.rollsgame.codepocket;

import android.content.Context;
import android.graphics.*;
import android.view.View;
import java.util.Random;

/** A miniature version of the Horizon project landscape. */
final class Landscape extends View {
  Landscape(Context context) {
    super(context);
  }

  @Override
  protected void onDraw(Canvas c) {
    float w = getWidth(), h = getHeight(), d = getResources().getDisplayMetrics().density;
    Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    Path clip = new Path();
    clip.addRoundRect(0, 0, w, h, 22 * d, 22 * d, Path.Direction.CW);
    c.clipPath(clip);
    p.setShader(
        new LinearGradient(
            0,
            0,
            0,
            h,
            new int[] {0xff493aa6, 0xffa06aec, 0xffffabac, 0xffffd59d},
            null,
            Shader.TileMode.CLAMP));
    c.drawRect(0, 0, w, h, p);
    p.setShader(null);
    Random random = new Random(37);
    p.setColor(0xbaffffff);
    for (int i = 0; i < 75; i++)
      c.drawCircle(
          random.nextFloat() * w,
          random.nextFloat() * h * .53f,
          (.3f + random.nextFloat() * .68f) * d,
          p);
    float x = w * .73f, y = h * .52f;
    p.setShader(new RadialGradient(x, y, h * .64f, 0xffffcc8f, 0x00ffac8a, Shader.TileMode.CLAMP));
    c.drawCircle(x, y, h * .64f, p);
    p.setShader(null);
    p.setColor(0xfffff0ce);
    c.drawCircle(x, y, h * .18f, p);
    int[] tones = {0xffba72bd, 0xff8651ae, 0xff583993, 0xff35236d, 0xff241b4e};
    for (int i = 0; i < 5; i++) {
      Path line = new Path();
      line.moveTo(0, h);
      for (int j = 0; j <= 100; j++) {
        double t = j / 100.;
        double v =
            .59
                + i * .097
                + .072 * Math.sin(t * 8 - i * .85)
                + .043 * Math.cos(t * 21 + 2 * i)
                - .1 * Math.pow(t, 6)
                + random.nextDouble() * .033;
        line.lineTo((float) (t * w), (float) (v * h));
      }
      line.lineTo(w, h);
      line.close();
      p.setColor(tones[i]);
      c.drawPath(line, p);
    }
    p.setColor(Color.WHITE);
    p.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
    p.setTextSize(12 * d);
    p.setLetterSpacing(.12f);
    c.drawText("CODEPOCKET", 20 * d, 31 * d, p);
    p.setTextSize(26 * d);
    p.setLetterSpacing(-.025f);
    c.drawText("Team workspace", 19 * d, h - 20 * d, p);
  }
}
