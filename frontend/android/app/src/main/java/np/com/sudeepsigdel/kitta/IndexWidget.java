package np.com.sudeepsigdel.kitta;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** The NEPSE index on the home screen. Android refreshes it about every half hour; a tap on the figure refreshes it now. */
public class IndexWidget extends AppWidgetProvider {
    private static final String OVERVIEW = "https://kitta-api.sudeepsigdel.com.np/api/market/overview";
    private static final String REFRESH = "np.com.sudeepsigdel.kitta.REFRESH_INDEX";

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (REFRESH.equals(intent.getAction())) {
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            onUpdate(context, manager, manager.getAppWidgetIds(new ComponentName(context, IndexWidget.class)));
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.partiallyUpdateAppWidget(id, frame(context));
        final PendingResult pending = goAsync();
        new Thread(() -> {
            try {
                RemoteViews views = frame(context);
                try {
                    fill(views, fetch());
                } catch (Exception error) {
                    // The last figure stays; only the line under it says it could not be refreshed.
                    views.setTextViewText(R.id.widget_note, context.getString(R.string.widget_offline));
                }
                for (int id : ids) manager.partiallyUpdateAppWidget(id, views);
            } finally {
                pending.finish();
            }
        }).start();
    }

    private static RemoteViews frame(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_index);
        Intent refresh = new Intent(context, IndexWidget.class).setAction(REFRESH);
        views.setOnClickPendingIntent(R.id.widget_value, PendingIntent.getBroadcast(context, 0, refresh, PendingIntent.FLAG_IMMUTABLE));
        Intent open = new Intent(context, MainActivity.class);
        views.setOnClickPendingIntent(R.id.widget_title, PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE));
        return views;
    }

    private static JSONObject fetch() throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(OVERVIEW).openConnection();
        // A broadcast may only run for about ten seconds.
        connection.setConnectTimeout(4000);
        connection.setReadTimeout(4000);
        try (InputStream in = connection.getInputStream()) {
            ByteArrayOutputStream body = new ByteArrayOutputStream();
            byte[] part = new byte[8192];
            for (int n = in.read(part); n > 0; n = in.read(part)) body.write(part, 0, n);
            return new JSONObject(body.toString("UTF-8"));
        } finally {
            connection.disconnect();
        }
    }

    private static void fill(RemoteViews views, JSONObject overview) throws Exception {
        JSONArray index = overview.getJSONArray("index");
        double latest = index.getJSONObject(index.length() - 1).getDouble("c");
        double previous = index.getJSONObject(index.length() - 2).getDouble("c");
        double change = latest - previous;
        views.setTextViewText(R.id.widget_value, String.format(Locale.US, "%,.1f", latest));
        views.setTextViewText(R.id.widget_change,
            String.format(Locale.US, "%+.2f (%+.2f%%)", change, change / previous * 100));
        views.setTextColor(R.id.widget_change, change < 0 ? 0xFFBE123C : 0xFF047857);
        String checked = new SimpleDateFormat("h:mm a", Locale.US).format(new Date());
        String state = overview.optBoolean("market_open") ? "Open" : "Closed " + overview.optString("session_date");
        views.setTextViewText(R.id.widget_note, state + " · " + checked);
    }
}
