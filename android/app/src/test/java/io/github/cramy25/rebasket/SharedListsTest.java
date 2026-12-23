package io.github.cramy25.rebasket;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertTrue;
import static org.junit.Assume.assumeNotNull;

import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import org.junit.Test;

public class SharedListsTest {

    private static SharedLists.Item item(String id, String name, String addedBy) {
        return new SharedLists.Item(id, name, "", "", addedBy);
    }

    @Test
    public void neSignaleQueLesNouveautesDesAutres() {
        List<SharedLists.Item> items = Arrays.asList(
            item("1", "Lait", "camille"), item("2", "Pain", "camille"), item("3", "Riz", "moi"), item("4", "Eau", ""), item("5", "Kiwi", "sam")
        );
        assertEquals("{camille=[Pain], sam=[Kiwi]}", SharedLists.additions(items, new HashSet<>(Collections.singletonList("1")), "moi").toString());
    }

    @Test
    public void resumeLesAjoutsEnUnePhrase() {
        assertEquals("Camille a ajouté Lait", SharedLists.sentence("Camille", Collections.singletonList("Lait")));
        assertEquals("Camille a ajouté Lait, Pain et Riz", SharedLists.sentence("Camille", Arrays.asList("Lait", "Pain", "Riz")));
        assertEquals("Quelqu’un a ajouté A, B, C et 2 autres produits", SharedLists.sentence("", Arrays.asList("A", "B", "C", "D", "E")));
    }

    @Test
    public void ecritLaQuantiteCommeLApp() {
        assertEquals("×5", SharedLists.quantityLabel("5"));
        assertEquals("×1,5", SharedLists.quantityLabel("x1,5"));
        assertEquals("", SharedLists.quantityLabel("1"));
        assertEquals("2 L", SharedLists.quantityLabel("2 L"));
    }

    /** Contre l'émulateur Firebase, avec les vraies règles. Ignoré quand il ne tourne pas. */
    @Test
    public void litCeQuiResteAPrendre() throws Exception {
        String firestore = System.getenv("FIRESTORE_EMULATOR_HOST");
        String auth = System.getenv("FIREBASE_AUTH_EMULATOR_HOST");
        assumeNotNull(firestore, auth);
        String code = "abcdefghjkmnpqrstuvw";
        String root = "http://" + firestore + "/v1/projects/demo-courses/databases/(default)/documents/lists/" + code;
        seed(root, "{\"fields\":{\"sections\":{\"arrayValue\":{}}}}");
        seed(root + "/products/p1", product("p1", "Lait", true, false));
        seed(root + "/products/p2", product("p2", "Pain", true, true));
        seed(root + "/products/p3", product("p3", "Riz", false, false));
        seed(root + "/members/camille", "{\"fields\":{\"name\":{\"stringValue\":\"Camille\"}}}");

        SharedLists lists = open(firestore, auth, "");
        lists.signIn();
        List<SharedLists.Item> items = lists.toBuy(code);
        assertEquals(1, items.size());
        assertEquals("p1 Lait 2 L frais camille", String.join(" ", items.get(0).id, items.get(0).name, items.get(0).qty, items.get(0).sectionId, items.get(0).addedBy));
        assertEquals("Camille", lists.nameOf(code, "camille"));
        assertEquals("", lists.nameOf(code, "inconnu"));

        // Le même compte resservira, et un jeton refusé en crée un autre.
        SharedLists again = open(firestore, auth, lists.refreshToken());
        again.signIn();
        assertEquals(1, again.toBuy(code).size());
        SharedLists revoked = open(firestore, auth, "perime");
        revoked.signIn();
        assertNotEquals("perime", revoked.refreshToken());
        assertTrue(revoked.toBuy("bbbbbbbbbbbbbbbbbbbb").isEmpty());
    }

    private static SharedLists open(String firestore, String auth, String token) {
        return new SharedLists(
            "http://" + auth + "/identitytoolkit.googleapis.com/v1/", "http://" + auth + "/securetoken.googleapis.com/v1/",
            "http://" + firestore + "/v1/", "demo", "demo-courses", token
        );
    }

    private static String product(String id, String name, boolean inList, boolean checked) {
        return "{\"fields\":{\"id\":{\"stringValue\":\"" + id + "\"},\"name\":{\"stringValue\":\"" + name + "\"},\"qty\":{\"stringValue\":\"2 L\"},"
            + "\"sectionId\":{\"stringValue\":\"frais\"},\"addedBy\":{\"stringValue\":\"camille\"},"
            + "\"inList\":{\"booleanValue\":" + inList + "},\"checked\":{\"booleanValue\":" + checked + "}}}";
    }

    /** « owner » écrit sans passer par les règles, dans l'émulateur seulement. */
    private static void seed(String document, String fields) throws IOException {
        String name = document.substring(document.indexOf("projects/"));
        String commit = document.substring(0, document.indexOf("/lists/")) + ":commit";
        String json = "{\"writes\":[{\"update\":{\"name\":\"" + name + "\"," + fields.substring(1) + "}]}";
        HttpURLConnection connection = (HttpURLConnection) new URL(commit).openConnection();
        connection.setRequestMethod("POST");
        connection.setRequestProperty("Authorization", "Bearer owner");
        connection.setRequestProperty("Content-Type", "application/json");
        connection.setDoOutput(true);
        connection.getOutputStream().write(json.getBytes(StandardCharsets.UTF_8));
        assertEquals(200, connection.getResponseCode());
    }
}
