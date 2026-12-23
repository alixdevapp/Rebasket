package io.github.cramy25.rebasket;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Ce que l'app laisse au widget et aux notifications avant de se fermer. */
final class WatchState {

    private static final String SNAPSHOT = "snapshot";
    private static final String NOTIFY = "notify";
    private static final String TOKEN = "token";
    private static final String KNOWN = "known.";

    private final SharedPreferences preferences;

    WatchState(Context context) {
        preferences = context.getSharedPreferences("rebasket.watch", Context.MODE_PRIVATE);
    }

    /** `apiKey`, `projectId`, `me`, `language`, `shared` (code et nom) et `current` (code, nom, rayons et produits). */
    JSONObject snapshot() {
        try {
            return new JSONObject(preferences.getString(SNAPSHOT, "{}"));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    void setSnapshot(JSONObject snapshot) {
        SharedPreferences.Editor editor = preferences.edit().putString(SNAPSHOT, snapshot.toString());
        // Une liste quittée n'a plus rien à surveiller.
        Set<String> codes = new HashSet<>();
        JSONArray shared = snapshot.optJSONArray("shared");
        for (int i = 0; shared != null && i < shared.length(); i++) codes.add(shared.optJSONObject(i).optString("code"));
        for (String key : preferences.getAll().keySet()) {
            if (key.startsWith(KNOWN) && !codes.contains(key.substring(KNOWN.length()))) editor.remove(key);
        }
        editor.apply();
    }

    /** Pour lire les textes dans la langue choisie dans l'app, qui peut différer de celle du téléphone. */
    Context localized(Context context) {
        String language = snapshot().optString("language");
        if (language.isEmpty()) return context;
        Configuration configuration = new Configuration(context.getResources().getConfiguration());
        configuration.setLocale(Locale.forLanguageTag(language));
        return context.createConfigurationContext(configuration);
    }

    boolean notifies() {
        return preferences.getBoolean(NOTIFY, false);
    }

    void setNotifies(boolean on) {
        preferences.edit().putBoolean(NOTIFY, on).apply();
    }

    String token() {
        return preferences.getString(TOKEN, "");
    }

    void setToken(String token) {
        preferences.edit().putString(TOKEN, token).apply();
    }

    /** Les produits déjà vus, ou `null` si la liste n'a encore jamais été lue. */
    Set<String> known(String code) {
        Set<String> saved = preferences.getStringSet(KNOWN + code, null);
        return saved == null ? null : new HashSet<>(saved);
    }

    void setKnown(String code, Set<String> ids) {
        preferences.edit().putStringSet(KNOWN + code, ids).apply();
    }

    /** Remplace les produits du widget, dans l'ordre des rayons de la liste. */
    void setCurrentItems(List<SharedLists.Item> items) throws JSONException {
        JSONObject snapshot = snapshot();
        JSONObject current = snapshot.getJSONObject("current");
        JSONArray sections = current.optJSONArray("sections");
        List<String> order = new ArrayList<>();
        for (int i = 0; sections != null && i < sections.length(); i++) order.add(sections.getString(i));
        List<SharedLists.Item> sorted = new ArrayList<>(items);
        sorted.sort((a, b) -> {
            int rayon = Integer.compare(rank(order, a.sectionId), rank(order, b.sectionId));
            return rayon != 0 ? rayon : a.name.compareToIgnoreCase(b.name);
        });
        JSONArray json = new JSONArray();
        for (SharedLists.Item item : sorted) json.put(item.toJson());
        current.put("items", json);
        setSnapshot(snapshot);
    }

    private static int rank(List<String> order, String sectionId) {
        int i = order.indexOf(sectionId);
        return i < 0 ? order.size() : i;
    }
}
