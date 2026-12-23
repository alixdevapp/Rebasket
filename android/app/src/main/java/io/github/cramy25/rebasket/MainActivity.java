package io.github.cramy25.rebasket;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(UpdaterPlugin.class);
        registerPlugin(ScreenPlugin.class);
        registerPlugin(FilesPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
