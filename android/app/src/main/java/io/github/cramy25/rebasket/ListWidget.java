package io.github.cramy25.rebasket;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/** La liste en cours sur l'écran d'accueil. La toucher ouvre l'app. */
public class ListWidget extends AppWidgetProvider {

    static boolean isPlaced(Context context) {
        return ids(context).length > 0;
    }

    /** Un seul passage à la fois : sinon, le plus ancien pourrait s'afficher en dernier. */
    static synchronized void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = ids(context);
        for (int id : ids) manager.updateAppWidget(id, views(context));
        manager.notifyAppWidgetViewDataChanged(ids, R.id.widget_items);
    }

    private static int[] ids(Context context) {
        return AppWidgetManager.getInstance(context).getAppWidgetIds(new ComponentName(context, ListWidget.class));
    }

    static RemoteViews views(Context context) {
        WatchState state = new WatchState(context);
        Context texts = state.localized(context);
        JSONObject current = state.snapshot().optJSONObject("current");
        JSONArray items = current == null ? null : current.optJSONArray("items");
        int count = items == null ? 0 : items.length();

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_list);
        views.setTextViewText(R.id.widget_title, current == null ? texts.getString(R.string.app_name) : current.optString("name"));
        views.setTextViewText(R.id.widget_count, count == 0 ? "" : texts.getString(R.string.widget_count, count));
        views.setTextViewText(R.id.widget_empty, texts.getString(current == null ? R.string.widget_open_once : R.string.widget_empty));
        views.setRemoteAdapter(R.id.widget_items, new Intent(context, ListWidgetService.class));
        views.setEmptyView(R.id.widget_items, R.id.widget_empty);
        views.setOnClickPendingIntent(R.id.widget_root, WatchWorker.openApp(context));
        // Android complète cette intention avec la ligne touchée : elle doit donc rester modifiable, et explicite.
        Intent open = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        views.setPendingIntentTemplate(
            R.id.widget_items,
            PendingIntent.getActivity(context, 1, open, PendingIntent.FLAG_MUTABLE | PendingIntent.FLAG_UPDATE_CURRENT)
        );
        return views;
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        refresh(context);
        WatchWorker.schedule(context);
    }

    @Override
    public void onDisabled(Context context) {
        WatchWorker.schedule(context);
    }
}
