package io.github.cramy25.rebasket;

import android.Manifest;
import android.os.Build;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/** Relie l'app au widget et aux notifications. */
@CapacitorPlugin(
    name = "Watch",
    permissions = @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
)
public class WatchPlugin extends Plugin {

    /** L'app montre cette liste à l'écran : tout ce qu'elle contient est considéré comme vu. */
    @PluginMethod
    public void update(PluginCall call) {
        JSObject snapshot = call.getData();
        WatchState state = new WatchState(getContext());
        state.setSnapshot(snapshot);
        JSONObject current = snapshot.optJSONObject("current");
        String code = current == null || current.isNull("code") ? "" : current.optString("code");
        if (!code.isEmpty()) {
            Set<String> ids = new HashSet<>();
            JSONArray items = current.optJSONArray("items");
            for (int i = 0; items != null && i < items.length(); i++) ids.add(items.optJSONObject(i).optString("id"));
            state.setKnown(code, ids);
            NotificationManagerCompat.from(getContext()).cancel(code, 1);
        }
        ListWidget.refresh(getContext());
        WatchWorker.schedule(getContext());
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(new JSObject().put("on", new WatchState(getContext()).notifies() && allowed()));
    }

    @PluginMethod
    public void setNotifications(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        if (on && Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "permissionAnswered");
            return;
        }
        apply(call, on);
    }

    @PermissionCallback
    private void permissionAnswered(PluginCall call) {
        apply(call, true);
    }

    private void apply(PluginCall call, boolean on) {
        boolean active = on && allowed();
        new WatchState(getContext()).setNotifies(active);
        WatchWorker.schedule(getContext());
        call.resolve(new JSObject().put("on", active));
    }

    private boolean allowed() {
        return NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
    }
}
