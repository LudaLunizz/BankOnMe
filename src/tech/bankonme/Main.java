package tech.bankonme;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Parcelable;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.view.WindowManager;
import android.window.OnBackInvokedDispatcher;
import android.widget.FrameLayout;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import org.json.JSONArray;
import org.json.JSONObject;

public class Main extends Activity {
    WebView web;
    ValueCallback<Uri[]> pick; // set while the file picker is open: leaving the app for the picker must not lock it
    String shared; // files shared from another app, as JSON, until the page has loaded
    boolean loaded;
    static final int MAX = 10 << 20; // bigger than any bank export; any app can share to us, so never read without a limit

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(false); // no balance in the recent-apps thumbnail
        WebView w = new WebView(this);
        w.getSettings().setJavaScriptEnabled(true);
        w.getSettings().setDomStorageEnabled(true); // accounts and lines live in localStorage, on this phone only
        w.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView v, String url) { loaded = true; deliver(); }
        });
        w.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (pick != null) pick.onReceiveValue(null);
                pick = cb;
                boolean photo = p.getAcceptTypes().length > 0 && p.getAcceptTypes()[0].startsWith("image/");
                Intent i;
                if (photo) { // a ticket: the phone's camera app takes it and writes it into Shot (Android lends it write access to that one file)
                    Shot.file(Main.this).delete();
                    i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, Shot.URI);
                } else // */*: banks label CSV files with many MIME types (text/csv, text/comma-separated-values, application/vnd.ms-excel, ...)
                    i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
                            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(i, photo ? 2 : 1);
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
        // b != null: Android rebuilt this screen (dark mode, font size, back after the process was stopped) with the old intent,
        // whose share was already offered
        if (b == null) take(getIntent());
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        take(i);
    }

    // Share to BankOnMe: read the files now, while Android lends access; the page asks before importing, after the code.
    void take(Intent i) {
        String act = i.getAction();
        if (!Intent.ACTION_SEND.equals(act) && !Intent.ACTION_SEND_MULTIPLE.equals(act)) return;
        ArrayList<Uri> us = new ArrayList<>();
        ClipData c = i.getClipData(); // Android copies EXTRA_STREAM here for app-to-app shares
        if (c != null) for (int k = 0; k < c.getItemCount(); k++) if (c.getItemAt(k).getUri() != null) us.add(c.getItemAt(k).getUri());
        if (us.isEmpty()) { // senders that skip ClipData, like "adb shell am start"
            Object o = Intent.ACTION_SEND.equals(act) ? i.getParcelableExtra(Intent.EXTRA_STREAM) : null;
            ArrayList<Parcelable> l = Intent.ACTION_SEND.equals(act) ? null : i.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (o instanceof Uri) us.add((Uri) o);
            if (l != null) for (Parcelable p : l) if (p instanceof Uri) us.add((Uri) p);
        }
        JSONArray a = new JSONArray();
        for (Uri u : us) {
            JSONObject f = new JSONObject();
            try {
                f.put("name", name(u));
                f.put("data", "content".equals(u.getScheme()) ? read(u) : null); // file:// could point into our own folder
            } catch (Exception e) { /* unreadable: data stays empty, the page says so */ }
            a.put(f);
        }
        if (a.length() == 0) return;
        shared = a.toString();
        deliver();
    }

    String name(Uri u) {
        try (Cursor c = getContentResolver().query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (Exception e) { /* fall back to the last part of the address */ }
        return u.getLastPathSegment() != null ? u.getLastPathSegment() : "CSV";
    }

    String read(Uri u) throws Exception {
        try (InputStream in = getContentResolver().openInputStream(u)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[65536];
            for (int n; (n = in.read(b)) > 0;) {
                out.write(b, 0, n);
                if (out.size() > MAX) return null;
            }
            return Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
        }
    }

    void deliver() {
        if (!loaded || shared == null) return;
        web.evaluateJavascript("shared(" + shared + ")", null);
        shared = null;
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if ((req != 1 && req != 2) || pick == null) return;
        Uri[] r = null;
        if (req == 2) {
            if (res == RESULT_OK && Shot.file(this).length() > 0) r = new Uri[] { Shot.URI };
        } else if (res == RESULT_OK && data != null) {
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
    protected void onResume() {
        super.onResume();
        if (Build.VERSION.SDK_INT < 33) getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (pick != null) return; // the picker or camera is open on top of us
        web.evaluateJavascript("lock()", null); // back to the PIN whenever the app leaves the screen
        // Android 12 and older: the recents thumbnail is taken before the page shows the lock, so blank it (screenshots in the app still work)
        if (Build.VERSION.SDK_INT < 33) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        Shot.file(this).delete(); // and no ticket photo left behind
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { back(); } // Android 12 and older

    void back() { web.evaluateJavascript("back()", v -> { if (!"true".equals(v)) finish(); }); }
}
