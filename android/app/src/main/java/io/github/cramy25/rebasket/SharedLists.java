package io.github.cramy25.rebasket;

import java.io.IOException;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.IntFunction;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Lit les listes partagées quand l'app est fermée. Passe par l'API web de Firebase : l'app elle-même vit
 * dans un navigateur interne, qui ne tourne pas en arrière-plan.
 */
class SharedLists {

    static final class Item {

        final String id;
        final String name;
        final String qty;
        final String sectionId;
        final String addedBy;

        Item(String id, String name, String qty, String sectionId, String addedBy) {
            this.id = id;
            this.name = name;
            this.qty = qty;
            this.sectionId = sectionId;
            this.addedBy = addedBy;
        }

        JSONObject toJson() throws JSONException {
            return new JSONObject().put("id", id).put("name", name).put("qty", qty).put("sectionId", sectionId);
        }
    }

    private static final Pattern COUNT = Pattern.compile("[xX]?\\s*(\\d+(?:[.,]\\d+)?)\\s*[xX]?");
    private static final int TIMEOUT_MS = 15_000;
    private static final int MAX_ITEMS = 300;

    private final String authUrl;
    private final String tokenUrl;
    private final String documentsUrl;
    private final String apiKey;
    private String refreshToken;
    private String idToken;

    SharedLists(String apiKey, String projectId, String refreshToken) {
        this(
            "https://identitytoolkit.googleapis.com/v1/",
            "https://securetoken.googleapis.com/v1/",
            "https://firestore.googleapis.com/v1/",
            apiKey,
            projectId,
            refreshToken
        );
    }

    SharedLists(String authUrl, String tokenUrl, String firestoreUrl, String apiKey, String projectId, String refreshToken) {
        this.authUrl = authUrl;
        this.tokenUrl = tokenUrl;
        this.documentsUrl = firestoreUrl + "projects/" + projectId + "/databases/(default)/documents/";
        this.apiKey = apiKey;
        this.refreshToken = refreshToken;
    }

    /** À garder pour la fois suivante, sinon chaque lecture créerait un nouveau compte anonyme. */
    String refreshToken() {
        return refreshToken;
    }

    void signIn() throws IOException, JSONException {
        if (!refreshToken.isEmpty()) {
            try {
                String form = "grant_type=refresh_token&refresh_token=" + URLEncoder.encode(refreshToken, "UTF-8");
                JSONObject answer = new JSONObject(send(tokenUrl + "token?key=" + apiKey, "application/x-www-form-urlencoded", form));
                idToken = answer.getString("id_token");
                refreshToken = answer.getString("refresh_token");
                return;
            } catch (HttpError e) {
                // Compte effacé ou jeton révoqué : on en crée un autre. Une panne du serveur, elle, se retente plus tard.
                if (e.status != 400) throw e;
            }
        }
        JSONObject answer = new JSONObject(
            send(authUrl + "accounts:signUp?key=" + apiKey, "application/json", "{\"returnSecureToken\":true}")
        );
        idToken = answer.getString("idToken");
        refreshToken = answer.getString("refreshToken");
    }

    /** Ce qui reste à prendre. Les photos ne sont pas demandées, pour ne pas consommer de données. */
    List<Item> toBuy(String code) throws IOException, JSONException {
        JSONArray fields = new JSONArray();
        for (String field : new String[] { "name", "qty", "sectionId", "addedBy" }) fields.put(new JSONObject().put("fieldPath", field));
        JSONObject query = new JSONObject()
            .put("select", new JSONObject().put("fields", fields))
            .put("from", new JSONArray().put(new JSONObject().put("collectionId", "products")))
            .put("where", new JSONObject().put("compositeFilter", new JSONObject()
                .put("op", "AND")
                .put("filters", new JSONArray().put(isEqual("inList", true)).put(isEqual("checked", false)))))
            .put("limit", MAX_ITEMS);
        JSONArray rows = new JSONArray(
            send(documentsUrl + "lists/" + code + ":runQuery", "application/json", new JSONObject().put("structuredQuery", query).toString())
        );
        List<Item> items = new ArrayList<>();
        for (int i = 0; i < rows.length(); i++) {
            JSONObject document = rows.getJSONObject(i).optJSONObject("document");
            if (document == null) continue;
            String path = document.getString("name");
            JSONObject values = document.getJSONObject("fields");
            items.add(new Item(
                path.substring(path.lastIndexOf('/') + 1),
                text(values, "name"),
                text(values, "qty"),
                text(values, "sectionId"),
                text(values, "addedBy")
            ));
        }
        return items;
    }

    /** Le prénom d'une personne, ou un texte vide si son profil n'est pas lisible. */
    String nameOf(String code, String member) throws JSONException {
        try {
            return text(new JSONObject(send(documentsUrl + "lists/" + code + "/members/" + member, null, null)).getJSONObject("fields"), "name");
        } catch (IOException e) {
            return "";
        }
    }

    /** Ce que les autres ont ajouté depuis la dernière fois, par personne. */
    static Map<String, List<String>> additions(List<Item> items, Set<String> known, String me) {
        Map<String, List<String>> byAuthor = new LinkedHashMap<>();
        for (Item item : items) {
            if (known.contains(item.id) || item.addedBy.isEmpty() || item.addedBy.equals(me)) continue;
            List<String> names = byAuthor.get(item.addedBy);
            if (names == null) byAuthor.put(item.addedBy, names = new ArrayList<>());
            names.add(item.name);
        }
        return byAuthor;
    }

    /** « Lait, Pain et Riz ». Au-delà de quatre produits, les derniers sont seulement comptés. */
    static String enumerate(List<String> products, String and, IntFunction<String> others) {
        int shown = products.size() <= 4 ? products.size() : 3;
        List<String> parts = new ArrayList<>(products.subList(0, shown));
        if (shown < products.size()) parts.add(others.apply(products.size() - shown));
        int last = parts.size() - 1;
        return last == 0 ? parts.get(0) : String.join(", ", parts.subList(0, last)) + " " + and + " " + parts.get(last);
    }

    /** Comme dans l'app : « 5 » s'affiche « ×5 », et un seul ne se précise pas. */
    static String quantityLabel(String qty) {
        Matcher count = COUNT.matcher(qty.trim());
        if (!count.matches()) return qty.trim();
        return Double.parseDouble(count.group(1).replace(',', '.')) == 1 ? "" : "×" + count.group(1);
    }

    private static JSONObject isEqual(String field, boolean value) throws JSONException {
        return new JSONObject().put("fieldFilter", new JSONObject()
            .put("field", new JSONObject().put("fieldPath", field))
            .put("op", "EQUAL")
            .put("value", new JSONObject().put("booleanValue", value)));
    }

    private static String text(JSONObject fields, String key) {
        JSONObject value = fields.optJSONObject(key);
        return value == null ? "" : value.optString("stringValue", "");
    }

    static final class HttpError extends IOException {

        final int status;

        HttpError(int status) {
            super("Réponse " + status);
            this.status = status;
        }
    }

    private String send(String url, String type, String body) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
        connection.setConnectTimeout(TIMEOUT_MS);
        connection.setReadTimeout(TIMEOUT_MS);
        try {
            if (url.startsWith(documentsUrl)) connection.setRequestProperty("Authorization", "Bearer " + idToken);
            if (body != null) {
                connection.setRequestMethod("POST");
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", type);
                connection.getOutputStream().write(body.getBytes(StandardCharsets.UTF_8));
            }
            int status = connection.getResponseCode();
            if (status != HttpURLConnection.HTTP_OK) throw new HttpError(status);
            try (InputStream in = connection.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buffer = new byte[16 * 1024];
                for (int n; (n = in.read(buffer)) != -1; ) out.write(buffer, 0, n);
                return out.toString("UTF-8");
            }
        } finally {
            connection.disconnect();
        }
    }
}
