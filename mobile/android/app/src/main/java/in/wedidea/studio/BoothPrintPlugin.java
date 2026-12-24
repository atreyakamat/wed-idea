package in.wedidea.studio;

import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.RectF;
import android.graphics.pdf.PdfDocument;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintDocumentInfo;
import android.print.PrintManager;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

/** Printing and sharing for the booth, which a web view can't do by itself. */
@CapacitorPlugin(name = "BoothPrint")
public class BoothPrintPlugin extends Plugin {

    /** Opens Android's print box with the sheet at its real size. */
    @PluginMethod
    public void print(PluginCall call) {
        final byte[] bytes = bytes(call);
        final Double widthMm = call.getDouble("widthMm");
        final Double heightMm = call.getDouble("heightMm");
        final Bitmap bitmap = bytes == null ? null : BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
        if (bitmap == null || widthMm == null || heightMm == null) {
            call.reject("Couldn't read the print.");
            return;
        }
        getActivity().runOnUiThread(() -> {
            PrintManager manager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
            PrintAttributes attributes = new PrintAttributes.Builder()
                .setMediaSize(mediaSize(widthMm, heightMm))
                .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                .build();
            manager.print("Polaroids", new SheetAdapter(bitmap, widthMm, heightMm), attributes);
            call.resolve();
        });
    }

    /** Hands the sheet to another app, such as the printer maker's. */
    @PluginMethod
    public void share(PluginCall call) {
        byte[] bytes = bytes(call);
        if (bytes == null) {
            call.reject("Couldn't read the print.");
            return;
        }
        // Only a plain file name, never a path.
        String name = new File(call.getString("filename", "polaroid.jpg")).getName();
        File file = new File(getContext().getCacheDir(), name);
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(bytes);
        } catch (IOException e) {
            call.reject("Couldn't save the print.");
            return;
        }
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType("image/jpeg");
        send.putExtra(Intent.EXTRA_STREAM, uri);
        send.setClipData(ClipData.newRawUri(name, uri));
        send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        getActivity().startActivity(Intent.createChooser(send, "Send to your printer app"));
        call.resolve();
    }

    private static byte[] bytes(PluginCall call) {
        String data = call.getString("data");
        if (data == null) return null;
        try {
            return Base64.decode(data, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static PrintAttributes.MediaSize mediaSize(double widthMm, double heightMm) {
        if (Math.abs(widthMm - 210) < 1 && Math.abs(heightMm - 297) < 1) return PrintAttributes.MediaSize.ISO_A4;
        int width = (int) Math.round(widthMm / 25.4 * 1000);
        int height = (int) Math.round(heightMm / 25.4 * 1000);
        return new PrintAttributes.MediaSize("booth_" + width + "x" + height, "Booth paper", width, height);
    }

    /** One page. The sheet keeps its real size even if another paper is picked, so cards stay 54 x 86 mm. */
    private static class SheetAdapter extends PrintDocumentAdapter {

        private final Bitmap bitmap;
        private final float widthPt;
        private final float heightPt;
        private PrintAttributes attributes;

        SheetAdapter(Bitmap bitmap, double widthMm, double heightMm) {
            this.bitmap = bitmap;
            this.widthPt = (float) (widthMm / 25.4 * 72);
            this.heightPt = (float) (heightMm / 25.4 * 72);
        }

        @Override
        public void onLayout(PrintAttributes oldAttributes, PrintAttributes newAttributes, CancellationSignal cancel, LayoutResultCallback callback, Bundle extras) {
            if (cancel.isCanceled()) {
                callback.onLayoutCancelled();
                return;
            }
            attributes = newAttributes;
            PrintDocumentInfo info = new PrintDocumentInfo.Builder("polaroids.pdf")
                .setContentType(PrintDocumentInfo.CONTENT_TYPE_PHOTO)
                .setPageCount(1)
                .build();
            callback.onLayoutFinished(info, !newAttributes.equals(oldAttributes));
        }

        @Override
        public void onWrite(PageRange[] pages, ParcelFileDescriptor destination, CancellationSignal cancel, WriteResultCallback callback) {
            if (cancel.isCanceled()) {
                callback.onWriteCancelled();
                return;
            }
            PrintAttributes.MediaSize size = attributes.getMediaSize();
            int pageWidth = Math.round(size.getWidthMils() * 72 / 1000f);
            int pageHeight = Math.round(size.getHeightMils() * 72 / 1000f);
            PdfDocument pdf = new PdfDocument();
            try (FileOutputStream out = new FileOutputStream(destination.getFileDescriptor())) {
                PdfDocument.Page page = pdf.startPage(new PdfDocument.PageInfo.Builder(pageWidth, pageHeight, 1).create());
                float left = (pageWidth - widthPt) / 2;
                float top = (pageHeight - heightPt) / 2;
                page.getCanvas().drawBitmap(bitmap, null, new RectF(left, top, left + widthPt, top + heightPt), null);
                pdf.finishPage(page);
                pdf.writeTo(out);
                callback.onWriteFinished(new PageRange[] { PageRange.ALL_PAGES });
            } catch (IOException e) {
                callback.onWriteFailed("Couldn't prepare the page.");
            } finally {
                pdf.close();
            }
        }
    }
}
