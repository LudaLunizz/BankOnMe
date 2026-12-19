package tech.bankonme;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;
import android.widget.FrameLayout;

public class Main extends Activity {
    WebView web;
    ValueCallback<Uri[]> pick; // set while the file picker is open: leaving the app for the picker must not lock it

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(false); // no balance in the recent-apps thumbnail
        WebView w = new WebView(this);
        w.getSettings().setJavaScriptEnabled(true);
        w.getSettings().setDomStorageEnabled(true); // accounts and lines live in localStorage, on this phone only
        w.setWebViewClient(new WebViewClient());
        w.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (pick != null) pick.onReceiveValue(null);
                pick = cb;
                // */*: banks label CSV files with many MIME types (text/csv, text/comma-separated-values, application/vnd.ms-excel, ...)
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
                        .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(i, 1);
                } catch (ActivityNotFoundException e) {
                    pick = null;
                    return false;
                }
                return true;
            }
        });
        w.loadUrl("file:///android_asset/index.html");
        FrameLayout f = new FrameLayout(this);
        // what shows behind the status bar (green, like the page top) and the nav bar (light, like the page bottom)
        f.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[] { 0xFF0F6B4B, 0xFFEEF3F0 }));
        f.addView(w);
        // Android 15+ draws edge-to-edge: keep the page clear of the status bar, nav bar and keyboard
        f.setOnApplyWindowInsetsListener((v, i) -> {
            v.setPadding(0, i.getSystemWindowInsetTop(), 0, i.getSystemWindowInsetBottom());
            return i.consumeSystemWindowInsets();
        });
        setContentView(f);
        web = w;
        if (Build.VERSION.SDK_INT >= 33)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req != 1 || pick == null) return;
        Uri[] r = null;
        if (res == RESULT_OK && data != null) {
            ClipData c = data.getClipData();
            if (c != null) {
                r = new Uri[c.getItemCount()];
                for (int i = 0; i < r.length; i++) r[i] = c.getItemAt(i).getUri();
            } else if (data.getData() != null) r = new Uri[] { data.getData() };
        }
        pick.onReceiveValue(r);
        pick = null;
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (pick == null) web.evaluateJavascript("lock()", null); // back to the PIN whenever the app leaves the screen
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { back(); } // Android 12 and older

    void back() { web.evaluateJavascript("back()", v -> { if (!"true".equals(v)) finish(); }); }
}
