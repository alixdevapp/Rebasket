package io.github.cramy25.rebasket;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Télécharge une nouvelle version publiée sur GitHub et ouvre l'installateur d'Android. */
@CapacitorPlugin(name = "Updater")
public class UpdaterPlugin extends Plugin {

    /** Rien d'autre que les versions publiées de Rebasket ne peut être téléchargé. */
    private static final String DOWNLOADS = "https://alixdevapp.github.io/Rebasket/telechargement/";

    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void install(PluginCall call) {
        String url = call.getString("url", "");
        if (!url.startsWith(DOWNLOADS)) {
            call.reject("Adresse refusée");
            return;
        }
        worker.execute(() -> {
            try {
                File apk = UpdateInstaller.download(getContext(), new URL(url), (percent) ->
                    notifyListeners("progress", new JSObject().put("percent", percent))
                );
                getContext().startActivity(UpdateInstaller.installIntent(getContext(), apk));
                call.resolve();
            } catch (Exception e) {
                call.reject("Téléchargement impossible", e);
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        worker.shutdownNow();
    }
}
