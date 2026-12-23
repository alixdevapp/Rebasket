package io.github.cramy25.rebasket;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.os.SystemClock;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.File;
import java.io.IOException;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Attend un APK de Rebasket servi par l'ordinateur sur http://localhost:8099/rebasket.apk, après `adb reverse tcp:8099 tcp:8099`. */
@RunWith(AndroidJUnit4.class)
public class UpdateInstallerTest {

    private static final long COPY_TIME_MS = 45_000;

    private final Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();

    @Test
    public void downloadsAReadableApkAndOpensTheInstaller() throws Exception {
        List<Integer> percents = new ArrayList<>();
        File apk = UpdateInstaller.download(context, new URL("http://localhost:8099/rebasket.apk"), percents::add);

        PackageInfo info = context.getPackageManager().getPackageArchiveInfo(apk.getPath(), 0);
        assertNotNull(info);
        assertEquals(context.getPackageName(), info.packageName);
        assertEquals(100, (int) percents.get(percents.size() - 1));

        Intent intent = UpdateInstaller.installIntent(context, apk);
        assertTrue(context.getContentResolver().openInputStream(intent.getData()).read() == 'P');
        context.startActivity(intent);
        // L'installateur recopie le fichier : l'app ne doit pas s'arrêter avant, comme c'est le cas en fin de test.
        SystemClock.sleep(COPY_TIME_MS);
    }

    @Test
    public void reportsAMissingFile() {
        assertThrows(IOException.class, () ->
            UpdateInstaller.download(context, new URL("http://localhost:8099/absent.apk"), (percent) -> {})
        );
    }
}
