package tech.bankonme;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

// The one file the camera app may write the ticket photo to (EXTRA_OUTPUT). Not exported: only the camera app we lend the address
// to can reach it, for that one photo. Main deletes the photo when the app leaves the screen.
public class Shot extends ContentProvider {
    static final Uri URI = Uri.parse("content://tech.bankonme.shot/ticket.jpg");

    static File file(Context c) { return new File(c.getCacheDir(), "ticket.jpg"); }

    @Override
    public boolean onCreate() { return true; }

    @Override
    public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        return ParcelFileDescriptor.open(file(getContext()), ParcelFileDescriptor.parseMode(mode));
    }

    @Override
    public Cursor query(Uri u, String[] cols, String sel, String[] args, String sort) {
        MatrixCursor c = new MatrixCursor(new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE });
        c.addRow(new Object[] { "ticket.jpg", file(getContext()).length() });
        return c;
    }

    @Override
    public String getType(Uri u) { return "image/jpeg"; }

    @Override
    public Uri insert(Uri u, ContentValues v) { return null; }

    @Override
    public int delete(Uri u, String s, String[] a) { return 0; }

    @Override
    public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
