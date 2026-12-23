package io.github.cramy25.rebasket;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.app.Notification;
import android.app.NotificationManager;
import android.appwidget.AppWidgetHost;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.os.SystemClock;
import android.service.notification.StatusBarNotification;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ListView;
import android.widget.TextView;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.File;
import java.io.FileOutputStream;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Demande avant : `adb shell appwidget grantbind --package io.github.cramy25.rebasket` et l'accord pour les notifications. */
@RunWith(AndroidJUnit4.class)
public class WatchTest {

    private static final String CODE = "abcdefghjkmnpqrstuvw";

    private final Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
    private final WatchState state = new WatchState(context);

    /** Des listes lues sans réseau. */
    private static SharedLists answering(List<SharedLists.Item> items) {
        return new SharedLists("", "demo", "") {
            @Override
            List<Item> toBuy(String code) {
                return items;
            }

            @Override
            String nameOf(String code, String member) {
                return "Camille";
            }
        };
    }

    private static SharedLists.Item item(String id, String name, String qty, String section, String addedBy) {
        return new SharedLists.Item(id, name, qty, section, addedBy);
    }

    @Test
    public void previentEtMetLeWidgetAJour() throws Exception {
        state.setSnapshot(new JSONObject(
            "{\"apiKey\":\"demo\",\"projectId\":\"demo\",\"me\":\"moi\",\"language\":\"pl\",\"shared\":[{\"code\":\"" + CODE + "\",\"name\":\"Courses\"}],"
                + "\"current\":{\"name\":\"Courses\",\"code\":\"" + CODE + "\",\"sections\":[\"fruits\",\"frais\"],\"items\":[]}}"
        ));
        state.setNotifies(true);
        state.setKnown(CODE, new HashSet<>(Collections.singletonList("1")));

        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        AppWidgetHost host = new AppWidgetHost(context, 7);
        host.deleteHost();
        int id = host.allocateAppWidgetId();
        assertTrue(manager.bindAppWidgetIdIfAllowed(id, new ComponentName(context, ListWidget.class)));
        AppWidgetHostView[] view = new AppWidgetHostView[1];
        InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> {
            host.startListening();
            view[0] = host.createView(context, id, manager.getAppWidgetInfo(id));
        });
        assertTrue(ListWidget.isPlaced(context));

        WatchWorker.check(context, state, answering(Arrays.asList(
            item("1", "Lait", "2 L", "frais", "camille"),
            item("2", "Bananes", "5", "fruits", "camille"),
            item("3", "Salade", "1", "fruits", "moi"),
            item("4", "Beurre", "", "frais", "camille")
        )));

        long limit = SystemClock.uptimeMillis() + 90_000;
        ListView rows = null;
        while (SystemClock.uptimeMillis() < limit) {
            SystemClock.sleep(1000);
            InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> draw(view[0]));
            rows = view[0].findViewById(R.id.widget_items);
            TextView count = view[0].findViewById(R.id.widget_count);
            if (rows != null && rows.getChildCount() == 4 && count.length() > 0) break;
        }
        InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> save(draw(view[0]), "widget.png"));
        describe(view[0], "");
        assertEquals(4, rows.getChildCount());
        assertEquals("4 do kupienia", ((TextView) view[0].findViewById(R.id.widget_count)).getText().toString());
        assertEquals("Bananes", ((TextView) rows.getChildAt(0).findViewById(R.id.row_name)).getText().toString());
        assertEquals("×5", ((TextView) rows.getChildAt(0).findViewById(R.id.row_qty)).getText().toString());
        assertEquals("Beurre", ((TextView) rows.getChildAt(2).findViewById(R.id.row_name)).getText().toString());

        StatusBarNotification[] shown = context.getSystemService(NotificationManager.class).getActiveNotifications();
        assertEquals(1, shown.length);
        assertEquals("Courses", shown[0].getNotification().extras.getString(Notification.EXTRA_TITLE));
        assertEquals("Camille: dodano Bananes i Beurre", shown[0].getNotification().extras.getCharSequence(Notification.EXTRA_TEXT).toString());
        assertEquals(new HashSet<>(Arrays.asList("1", "2", "3", "4")), state.known(CODE));
    }

    @Test
    public void accordeLesPhrasesDansChaqueLangue() throws Exception {
        assertEquals("Quelqu’un a ajouté A, B, C et 2 autres produits", sentence("fr", 5));
        assertEquals("Someone added A, B, C and 2 more products", sentence("en", 5));
        assertEquals("Ktoś: dodano A, B, C i 2 inne produkty", sentence("pl", 5));
        assertEquals("Ktoś: dodano A, B, C i 5 innych produktów", sentence("pl", 8));
    }

    private String sentence(String language, int count) throws Exception {
        state.setSnapshot(new JSONObject().put("language", language));
        return WatchWorker.sentence(state.localized(context), "", Arrays.asList("A", "B", "C", "D", "E", "F", "G", "H").subList(0, count));
    }

    private static void describe(View view, String indent) {
        String text = view instanceof TextView ? " « " + ((TextView) view).getText() + " » #" + Integer.toHexString(((TextView) view).getCurrentTextColor()) : "";
        Log.i("WatchTest", indent + view.getClass().getSimpleName() + " " + view.getLeft() + "," + view.getTop() + " " + view.getWidth() + "x" + view.getHeight()
            + " visible=" + (view.getVisibility() == View.VISIBLE) + " alpha=" + view.getAlpha() + text);
        if (view instanceof ViewGroup) {
            for (int i = 0; i < ((ViewGroup) view).getChildCount(); i++) describe(((ViewGroup) view).getChildAt(i), indent + "  ");
        }
    }

    private static Bitmap draw(View view) {
        view.measure(View.MeasureSpec.makeMeasureSpec(700, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(700, View.MeasureSpec.EXACTLY));
        view.layout(0, 0, 700, 700);
        Bitmap bitmap = Bitmap.createBitmap(700, 700, Bitmap.Config.ARGB_8888);
        view.draw(new Canvas(bitmap));
        return bitmap;
    }

    private void save(Bitmap bitmap, String name) {
        try (FileOutputStream out = new FileOutputStream(new File(context.getExternalFilesDir(null), name))) {
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, out);
        } catch (Exception e) {
            throw new AssertionError(e);
        }
    }
}
