package com.shivarghya.math;

import android.content.ContentResolver;
import android.content.Context;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.pdf.PdfRenderer;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * PDF books kept inside the app (up to 1 GB each). A whole book is far too big for any AI, so the student picks
 * the pages they need; those pages are drawn on the phone (PdfRenderer) and sent as pictures, like photos.
 *
 *   files/pdfs/b<id>.pdf   the book
 *   files/pdfs/b<id>.json  {id, name, size, pages, time, last}
 *
 * Not thread-safe for rendering: call render methods from one thread only.
 */
final class Pdfs {
    static final long MAX_BYTES = 1024L * 1024 * 1024;     // 1 GB
    static final int MAX_PAGES_PER_QUESTION = 10;
    static final int VIEW_SIDE = 1500, AI_SIDE = 1600, THUMB_SIDE = 480;

    interface Progress { void at(long done, long total); }

    static final class Cancelled extends IOException { Cancelled() { super("Stopped."); } }

    private final File dir;
    private String openId;
    private ParcelFileDescriptor openFd;
    private PdfRenderer openRenderer;

    Pdfs(Context c) {
        dir = new File(c.getFilesDir(), "pdfs");
        //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
    }

    static boolean validId(String id) { return id != null && id.matches("b[0-9]{6,20}"); }

    private File pdf(String id) { return new File(dir, id + ".pdf"); }
    private File metaFile(String id) { return new File(dir, id + ".json"); }

    // ------------------------------------------------------------------ import

    /** Copies a PDF into the app. Returns its meta. Throws IOException with a message the student can read. */
    JSONObject importPdf(ContentResolver cr, Uri uri, Progress p, boolean[] cancel) throws IOException {
        String name = "Book.pdf";
        long size = -1;
        try (Cursor c = cr.query(uri, new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE}, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                if (!c.isNull(0)) name = c.getString(0);
                if (!c.isNull(1)) size = c.getLong(1);
            }
        } catch (RuntimeException ignored) {
            // some apps don't answer; we still copy and check the size while copying
        }
        if (size > MAX_BYTES) throw new IOException("That PDF is " + mb(size) + ". The limit is 1 GB.");
        long need = (size > 0 ? size : 50L * 1024 * 1024) + 100L * 1024 * 1024;
        if (dir.getUsableSpace() < need) {
            throw new IOException("Not enough free space on the phone. Free up " + mb(need) + " and try again.");
        }

        long now = System.currentTimeMillis();
        String id = "b" + now;
        while (metaFile(id).exists() || pdf(id).exists()) id = "b" + (++now);
        File tmp = new File(dir, id + ".part"), out = pdf(id);
        long copied = 0;
        try (InputStream in = cr.openInputStream(uri); OutputStream o = new FileOutputStream(tmp)) {
            if (in == null) throw new IOException("Could not open that PDF.");
            byte[] buf = new byte[1 << 20];
            int n;
            long lastReport = 0;
            while ((n = in.read(buf)) > 0) {
                if (cancel[0]) throw new Cancelled();
                copied += n;
                if (copied > MAX_BYTES) throw new IOException("That PDF is bigger than 1 GB.");
                o.write(buf, 0, n);
                if (copied - lastReport >= 4L * 1024 * 1024) { lastReport = copied; p.at(copied, size); }
            }
        } catch (IOException | RuntimeException e) {
            //noinspection ResultOfMethodCallIgnored
            tmp.delete();
            if (e instanceof IOException) throw (IOException) e;
            throw new IOException("Could not read that PDF.");
        }
        if (copied < 8) {
            //noinspection ResultOfMethodCallIgnored
            tmp.delete();
            throw new IOException("That file is empty.");
        }
        if (!tmp.renameTo(out)) {
            //noinspection ResultOfMethodCallIgnored
            tmp.delete();
            throw new IOException("Could not save the PDF.");
        }

        int pages;
        try (ParcelFileDescriptor fd = ParcelFileDescriptor.open(out, ParcelFileDescriptor.MODE_READ_ONLY);
             PdfRenderer r = new PdfRenderer(fd)) {
            pages = r.getPageCount();
        } catch (SecurityException e) {
            //noinspection ResultOfMethodCallIgnored
            out.delete();
            throw new IOException("That PDF is locked with a password. Remove the password and add it again.");
        } catch (IOException | RuntimeException e) {
            //noinspection ResultOfMethodCallIgnored
            out.delete();
            throw new IOException("That file is not a readable PDF.");
        }
        if (pages <= 0) {
            //noinspection ResultOfMethodCallIgnored
            out.delete();
            throw new IOException("That PDF has no pages.");
        }
        try {
            JSONObject m = new JSONObject().put("id", id).put("name", name.replaceAll("(?i)\\.pdf$", ""))
                    .put("size", copied).put("pages", pages).put("time", System.currentTimeMillis()).put("last", 0);
            writeMeta(m);
            return m;
        } catch (JSONException e) {
            throw new IOException("Could not save the PDF.");
        }
    }

    static String mb(long bytes) {
        if (bytes >= 1024L * 1024 * 1024) return String.format(java.util.Locale.US, "%.2f GB", bytes / 1073741824.0);
        return Math.max(1, Math.round(bytes / 1048576.0)) + " MB";
    }

    // ------------------------------------------------------------------ library

    synchronized JSONObject get(String id) {
        if (!validId(id)) return null;
        File f = metaFile(id);
        if (!f.exists() || !pdf(id).exists()) return null;
        try (InputStream in = new FileInputStream(f)) {
            return new JSONObject(Gemini.read(in));
        } catch (IOException | JSONException e) {
            return null;
        }
    }

    private synchronized void writeMeta(JSONObject m) {
        String id = m.optString("id");
        if (!validId(id)) return;
        File tmp = new File(dir, id + ".jtmp");
        try (FileOutputStream o = new FileOutputStream(tmp)) {
            o.write(m.toString().getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            return;
        }
        //noinspection ResultOfMethodCallIgnored
        tmp.renameTo(metaFile(id));
    }

    void setLast(String id, int page) {
        JSONObject m = get(id);
        if (m == null || m.optInt("last") == page) return;
        try {
            writeMeta(m.put("last", page));
        } catch (JSONException ignored) { }
    }

    String list() {
        File[] fs = dir.listFiles((d, n) -> n.endsWith(".json"));
        List<JSONObject> out = new ArrayList<>();
        if (fs != null) for (File f : fs) {
            JSONObject m = get(f.getName().replace(".json", ""));
            if (m != null) out.add(m);
        }
        Collections.sort(out, (a, b) -> Long.compare(b.optLong("time"), a.optLong("time")));
        JSONArray a = new JSONArray();
        for (JSONObject o : out) a.put(o);
        return a.toString();
    }

    /** Call from the render thread. */
    void delete(String id) {
        if (!validId(id)) return;
        if (id.equals(openId)) close();
        //noinspection ResultOfMethodCallIgnored
        pdf(id).delete();
        //noinspection ResultOfMethodCallIgnored
        metaFile(id).delete();
    }

    /** Removes half-copied files left by an import that was interrupted. */
    void cleanUp() {
        File[] fs = dir.listFiles((d, n) -> n.endsWith(".part") || n.endsWith(".jtmp"));
        if (fs != null) for (File f : fs) {
            //noinspection ResultOfMethodCallIgnored
            f.delete();
        }
    }

    // ------------------------------------------------------------------ drawing pages (render thread only)

    private PdfRenderer renderer(String id) throws IOException {
        if (id.equals(openId) && openRenderer != null) return openRenderer;
        close();
        File f = pdf(id);
        if (!validId(id) || !f.exists()) throw new IOException("That PDF is not on the phone any more.");
        openFd = ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY);
        try {
            openRenderer = new PdfRenderer(openFd);
        } catch (IOException | RuntimeException e) {
            openFd.close();
            openFd = null;
            throw new IOException("Could not open that PDF.");
        }
        openId = id;
        return openRenderer;
    }

    void close() {
        try {
            if (openRenderer != null) openRenderer.close();
        } catch (RuntimeException ignored) { }
        try {
            if (openFd != null) openFd.close();
        } catch (IOException ignored) { }
        openRenderer = null;
        openFd = null;
        openId = null;
    }

    int pageCount(String id) throws IOException { return renderer(id).getPageCount(); }

    /** Page (0-based) as a white-backed bitmap whose longer side is about maxSide pixels. */
    Bitmap draw(String id, int page, int maxSide) throws IOException {
        PdfRenderer r = renderer(id);
        if (page < 0 || page >= r.getPageCount()) throw new IOException("That page is not in the PDF.");
        try (PdfRenderer.Page pg = r.openPage(page)) {
            int w = Math.max(1, pg.getWidth()), h = Math.max(1, pg.getHeight());   // in points
            float s = maxSide / (float) Math.max(w, h);
            int bw = Math.max(1, Math.round(w * s)), bh = Math.max(1, Math.round(h * s));
            Bitmap b = Bitmap.createBitmap(bw, bh, Bitmap.Config.ARGB_8888);
            b.eraseColor(Color.WHITE);
            Matrix m = new Matrix();
            m.setScale(bw / (float) w, bh / (float) h);
            pg.render(b, null, m, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
            return b;
        }
    }

    static byte[] jpeg(Bitmap b, int q) {
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.JPEG, q, bo);
        return bo.toByteArray();
    }

    static void write(byte[] data, File f) throws IOException {
        try (FileOutputStream o = new FileOutputStream(f)) {
            o.write(data);
        }
    }

    static Bitmap shrink(Bitmap b, int maxSide) {
        int w = b.getWidth(), h = b.getHeight();
        float s = Math.min(1f, maxSide / (float) Math.max(w, h));
        if (s >= 1f) return b;
        return Bitmap.createScaledBitmap(b, Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)), true);
    }
}
