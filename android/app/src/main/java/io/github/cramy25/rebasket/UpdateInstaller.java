package io.github.cramy25.rebasket;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

final class UpdateInstaller {

    interface Progress {
        void onPercent(int percent);
    }

    private static final int TIMEOUT_MS = 20_000;

    private UpdateInstaller() {}

    static File download(Context context, URL url, Progress progress) throws IOException {
        File folder = new File(context.getCacheDir(), "updates");
        if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("Dossier de téléchargement indisponible");
        File apk = new File(folder, "rebasket.apk");

        HttpURLConnection connection = (HttpURLConnection) url.openConnection();
        connection.setConnectTimeout(TIMEOUT_MS);
        connection.setReadTimeout(TIMEOUT_MS);
        try {
            if (connection.getResponseCode() != HttpURLConnection.HTTP_OK) {
                throw new IOException("Réponse " + connection.getResponseCode());
            }
            long total = connection.getContentLengthLong();
            long received = 0;
            int lastPercent = -1;
            try (InputStream in = connection.getInputStream(); OutputStream out = new FileOutputStream(apk)) {
                byte[] buffer = new byte[64 * 1024];
                for (int n; (n = in.read(buffer)) != -1; ) {
                    out.write(buffer, 0, n);
                    received += n;
                    int percent = total > 0 ? (int) ((received * 100) / total) : 0;
                    if (percent != lastPercent) progress.onPercent(lastPercent = percent);
                }
            }
            if (total > 0 && received != total) throw new IOException("Téléchargement interrompu");
        } finally {
            connection.disconnect();
        }
        return apk;
    }

    /**
     * Android demande toujours l'accord de la personne, et refuse un fichier qui n'est pas signé avec la
     * même clé que l'app installée. Les données de l'app restent en place.
     */
    static Intent installIntent(Context context, File apk) {
        Uri uri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", apk);
        return new Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
    }
}
