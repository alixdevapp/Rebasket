package io.github.cramy25.rebasket;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.IOException;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Regarde les listes partagées de temps en temps, app fermée, pour le widget et les notifications. */
public class WatchWorker extends Worker {

    private static final String NAME = "listes-partagees";
    private static final String CHANNEL = "ajouts";
    /** Le minimum permis par Android. */
    private static final long EVERY_MINUTES = 15;

    public WatchWorker(@NonNull Context context, @NonNull WorkerParameters parameters) {
        super(context, parameters);
    }

    /** Ne tourne que si quelqu'un s'en sert : le widget est posé, ou les notifications sont activées. */
    static void schedule(Context context) {
        WatchState state = new WatchState(context);
        JSONArray shared = state.snapshot().optJSONArray("shared");
        boolean useful = shared != null && shared.length() > 0 && (state.notifies() || ListWidget.isPlaced(context));
        WorkManager manager = WorkManager.getInstance(context);
        if (!useful) {
            manager.cancelUniqueWork(NAME);
            return;
        }
        PeriodicWorkRequest request = new PeriodicWorkRequest.Builder(WatchWorker.class, EVERY_MINUTES, TimeUnit.MINUTES)
            .setInitialDelay(EVERY_MINUTES, TimeUnit.MINUTES)
            .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build();
        manager.enqueueUniquePeriodicWork(NAME, ExistingPeriodicWorkPolicy.KEEP, request);
    }

    @NonNull
    @Override
    public Result doWork() {
        // App ouverte : la personne voit déjà la liste en direct.
        if (MainActivity.visible) return Result.success();
        WatchState state = new WatchState(getApplicationContext());
        JSONObject snapshot = state.snapshot();
        try {
            SharedLists lists = new SharedLists(snapshot.getString("apiKey"), snapshot.getString("projectId"), state.token());
            lists.signIn();
            state.setToken(lists.refreshToken());
            check(getApplicationContext(), state, lists);
        } catch (IOException | JSONException e) {
            // Le prochain passage réessaiera.
        }
        return Result.success();
    }

    static void check(Context context, WatchState state, SharedLists lists) throws IOException, JSONException {
        JSONObject snapshot = state.snapshot();
        Context texts = state.localized(context);
        String current = snapshot.getJSONObject("current").optString("code");
        JSONArray shared = snapshot.getJSONArray("shared");
        for (int i = 0; i < shared.length(); i++) {
            String code = shared.getJSONObject(i).getString("code");
            boolean onWidget = code.equals(current);
            if (!state.notifies() && !onWidget) continue;

            List<SharedLists.Item> items = lists.toBuy(code);
            Set<String> known = state.known(code);
            if (known != null && state.notifies()) {
                StringBuilder text = new StringBuilder();
                for (Map.Entry<String, List<String>> added : SharedLists.additions(items, known, snapshot.optString("me")).entrySet()) {
                    if (text.length() > 0) text.append('\n');
                    text.append(sentence(texts, lists.nameOf(code, added.getKey()), added.getValue()));
                }
                if (text.length() > 0) notify(context, code, shared.getJSONObject(i).optString("name"), text.toString());
            }
            Set<String> ids = new HashSet<>();
            for (SharedLists.Item item : items) ids.add(item.id);
            state.setKnown(code, ids);
            if (onWidget) {
                state.setCurrentItems(items);
                ListWidget.refresh(context);
            }
        }
    }

    static String sentence(Context texts, String author, List<String> products) {
        String list = SharedLists.enumerate(
            products, texts.getString(R.string.and_word), (n) -> texts.getResources().getQuantityString(R.plurals.other_products, n, n)
        );
        return texts.getString(R.string.added_by, author.isEmpty() ? texts.getString(R.string.someone) : author, list);
    }

    static void notify(Context context, String code, String list, String text) {
        if (Build.VERSION.SDK_INT >= 33
            && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        context.getSystemService(NotificationManager.class).createNotificationChannel(
            new NotificationChannel(CHANNEL, new WatchState(context).localized(context).getString(R.string.channel_added), NotificationManager.IMPORTANCE_DEFAULT)
        );
        NotificationManagerCompat.from(context).notify(code, 1, new NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_basket)
            .setColor(ContextCompat.getColor(context, R.color.aubergine))
            .setContentTitle(list)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setContentIntent(openApp(context))
            .setAutoCancel(true)
            .build());
    }

    static PendingIntent openApp(Context context) {
        Intent intent = new Intent(context, MainActivity.class).setAction(Intent.ACTION_MAIN).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }
}
