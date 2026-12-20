package com.butcetakip.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.webkit.JavascriptInterface;
import androidx.core.content.ContextCompat;
import java.util.Calendar;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

public class AndroidWidgetBridge {
    public static final String PREFS_NAME = "butcem_widget_prefs";
    public static final String KEY_WIDGET_JSON = "widget_snapshot_json";
    public static final String KEY_SELECTED_MONTH = "widget_selected_month_key";
    public static final String EXTRA_WIDGET_ACTION = "widget_action";

    public static final String ACTION_PREV_MONTH = "com.butcetakip.app.WIDGET_PREV_MONTH";
    public static final String ACTION_NEXT_MONTH = "com.butcetakip.app.WIDGET_NEXT_MONTH";

    private static final String[] MONTH_NAMES_TR = {
        "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
        "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
    };

    private static Bitmap cachedLogoBitmap = null;

    private final Context appContext;

    public AndroidWidgetBridge(Context context) {
        this.appContext = context.getApplicationContext();
    }

    @JavascriptInterface
    public boolean isAvailable() {
        return true;
    }

    @JavascriptInterface
    public boolean isPinSupported() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                AppWidgetManager manager = AppWidgetManager.getInstance(appContext);
                return manager != null && manager.isRequestPinAppWidgetSupported();
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
        return false;
    }

    @JavascriptInterface
    public void syncWidgetData(String jsonPayload) {
        try {
            if (jsonPayload == null || jsonPayload.trim().isEmpty()) {
                return;
            }
            SharedPreferences prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            SharedPreferences.Editor editor = prefs.edit();
            editor.putString(KEY_WIDGET_JSON, jsonPayload);

            // Follow the month selected inside the app automatically
            try {
                JSONObject obj = new JSONObject(jsonPayload);
                String selectedKey = optStringSafe(obj, "selectedMonthKey", optStringSafe(obj, "monthKey", ""));
                if (!selectedKey.isEmpty()) {
                    editor.putString(KEY_SELECTED_MONTH, selectedKey);
                }
            } catch (Exception ignore) {
                // Keep existing selected month key if payload had unexpected structure
            }

            editor.apply();
            refreshAllWidgets(appContext);
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    @JavascriptInterface
    public boolean requestPinWidget(String widgetType) {
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
                return false;
            }
            AppWidgetManager manager = AppWidgetManager.getInstance(appContext);
            if (manager == null || !manager.isRequestPinAppWidgetSupported()) {
                return false;
            }
            ComponentName provider;
            if ("monthly_summary".equals(widgetType)) {
                provider = new ComponentName(appContext, MonthlySummaryWidgetProvider.class);
            } else if ("upcoming_debts".equals(widgetType)) {
                provider = new ComponentName(appContext, UpcomingDebtsWidgetProvider.class);
            } else {
                provider = new ComponentName(appContext, ExpenseSummaryWidgetProvider.class);
            }
            return manager.requestPinAppWidget(provider, null, null);
        } catch (Exception e) {
            e.printStackTrace();
            return false;
        }
    }

    public static JSONObject readSnapshot(Context context) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY_WIDGET_JSON, null);
            if (raw != null && !raw.trim().isEmpty()) {
                return new JSONObject(raw);
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
        return new JSONObject();
    }

    public static String getSelectedMonthKey(Context context, JSONObject rootSnapshot) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String stored = prefs.getString(KEY_SELECTED_MONTH, null);
        if (stored != null && stored.matches("^\\d{4}-\\d{2}$")) {
            return stored;
        }
        String fromRoot = optStringSafe(rootSnapshot, "selectedMonthKey", optStringSafe(rootSnapshot, "monthKey", ""));
        if (fromRoot.matches("^\\d{4}-\\d{2}$")) {
            return fromRoot;
        }
        Calendar cal = Calendar.getInstance();
        return String.format(Locale.US, "%04d-%02d", cal.get(Calendar.YEAR), cal.get(Calendar.MONTH) + 1);
    }

    public static JSONObject readActiveMonthSnapshot(Context context) {
        JSONObject root = readSnapshot(context);
        String activeKey = getSelectedMonthKey(context, root);

        JSONObject monthlyMap = root.optJSONObject("monthlySnapshots");
        if (monthlyMap != null && monthlyMap.has(activeKey)) {
            JSONObject found = monthlyMap.optJSONObject(activeKey);
            if (found != null) {
                return found;
            }
        }

        String rootKey = optStringSafe(root, "monthKey", "");
        if (rootKey.isEmpty() || rootKey.equals(activeKey)) {
            return root;
        }

        // Fallback when user navigates outside the precomputed ±6 month range offline
        JSONObject emptyMonth = new JSONObject();
        try {
            String[] parts = activeKey.split("-");
            int year = Integer.parseInt(parts[0]);
            int monthIdx = Math.max(0, Math.min(11, Integer.parseInt(parts[1]) - 1));
            String mName = MONTH_NAMES_TR[monthIdx];
            String totalRem = optStringSafe(root, "remainingDebtFormatted", "0 ₺");

            emptyMonth.put("monthKey", activeKey);
            emptyMonth.put("year", year);
            emptyMonth.put("monthIndex", monthIdx);
            emptyMonth.put("monthName", mName);
            emptyMonth.put("monthLabel", mName + " " + year);
            emptyMonth.put("isCurrentMonth", false);
            emptyMonth.put("monthlyExpenseFormatted", "0 ₺");
            emptyMonth.put("todayExpenseFormatted", "0 ₺");
            emptyMonth.put("chartLabel", mName + " dağılımı");
            emptyMonth.put("secondaryLabel", "Toplam 0 ₺");
            emptyMonth.put("diffLabel", "Bu ay harcama yok");
            emptyMonth.put("last7Days", new JSONArray());
            emptyMonth.put("remainingDebtFormatted", totalRem);
            emptyMonth.put("debtsHeadlineLabel", "Kalan toplam borç");
            emptyMonth.put("debtsHeadlineAmount", totalRem);
            emptyMonth.put("upcomingDebtCount", 0);
            emptyMonth.put("overdueDebtCount", 0);
            emptyMonth.put("upcomingDebts", new JSONArray());
        } catch (Exception e) {
            return root;
        }
        return emptyMonth;
    }

    public static void shiftMonth(Context context, int delta) {
        try {
            JSONObject root = readSnapshot(context);
            String currentKey = getSelectedMonthKey(context, root);
            int year;
            int monthOneBased;
            try {
                String[] parts = currentKey.split("-");
                year = Integer.parseInt(parts[0]);
                monthOneBased = Integer.parseInt(parts[1]);
            } catch (Exception parseErr) {
                Calendar now = Calendar.getInstance();
                year = now.get(Calendar.YEAR);
                monthOneBased = now.get(Calendar.MONTH) + 1;
            }

            Calendar cal = Calendar.getInstance();
            cal.set(Calendar.DAY_OF_MONTH, 1);
            cal.set(Calendar.YEAR, year);
            cal.set(Calendar.MONTH, monthOneBased - 1);
            cal.add(Calendar.MONTH, delta);

            String newKey = String.format(Locale.US, "%04d-%02d", cal.get(Calendar.YEAR), cal.get(Calendar.MONTH) + 1);
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putString(KEY_SELECTED_MONTH, newKey).apply();

            refreshAllWidgets(context);
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    public static void refreshAllWidgets(Context context) {
        try {
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            if (manager == null) return;

            int[] expIds = manager.getAppWidgetIds(new ComponentName(context, ExpenseSummaryWidgetProvider.class));
            if (expIds != null && expIds.length > 0) {
                ExpenseSummaryWidgetProvider.updateWidgets(context, manager, expIds);
            }

            int[] monthIds = manager.getAppWidgetIds(new ComponentName(context, MonthlySummaryWidgetProvider.class));
            if (monthIds != null && monthIds.length > 0) {
                MonthlySummaryWidgetProvider.updateWidgets(context, manager, monthIds);
            }

            int[] debtIds = manager.getAppWidgetIds(new ComponentName(context, UpcomingDebtsWidgetProvider.class));
            if (debtIds != null && debtIds.length > 0) {
                UpcomingDebtsWidgetProvider.updateWidgets(context, manager, debtIds);
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    public static PendingIntent createLaunchIntent(Context context, String action, int requestCode) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (action != null && !action.isEmpty()) {
            intent.putExtra(EXTRA_WIDGET_ACTION, action);
        }
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getActivity(context, requestCode, intent, flags);
    }

    public static PendingIntent createBroadcastIntent(Context context, Class<?> receiverClass, String action, int requestCode) {
        Intent intent = new Intent(context, receiverClass);
        intent.setAction(action);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getBroadcast(context, requestCode, intent, flags);
    }

    public static Bitmap loadAppLogoBitmap(Context context, int sizePx) {
        if (cachedLogoBitmap != null && !cachedLogoBitmap.isRecycled()) {
            return cachedLogoBitmap;
        }
        try {
            Drawable drawable = ContextCompat.getDrawable(context, R.mipmap.ic_launcher_round);
            if (drawable == null) {
                drawable = ContextCompat.getDrawable(context, R.mipmap.ic_launcher);
            }
            if (drawable == null) {
                return null;
            }

            Bitmap raw = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888);
            Canvas rawCanvas = new Canvas(raw);
            drawable.setBounds(0, 0, sizePx, sizePx);
            drawable.draw(rawCanvas);

            Bitmap circular = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888);
            Canvas outCanvas = new Canvas(circular);

            float radius = sizePx / 2f;
            Paint imgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            imgPaint.setShader(new BitmapShader(raw, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
            outCanvas.drawCircle(radius, radius, radius - 2f, imgPaint);

            Paint ringPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
            ringPaint.setStyle(Paint.Style.STROKE);
            ringPaint.setStrokeWidth(2.5f);
            ringPaint.setColor(Color.parseColor("#66FFFFFF"));
            outCanvas.drawCircle(radius, radius, radius - 2f, ringPaint);

            raw.recycle();
            cachedLogoBitmap = circular;
            return cachedLogoBitmap;
        } catch (Exception e) {
            e.printStackTrace();
            return null;
        }
    }

    public static Bitmap renderBarsBitmap(JSONArray values, int widthPx, int heightPx, int barColor, int todayColor, int emptyColor) {
        Bitmap bitmap = Bitmap.createBitmap(widthPx, heightPx, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);

        int count = 7;
        double[] data = new double[count];
        double max = 0;
        for (int i = 0; i < count; i++) {
            double v = 0;
            if (values != null && i < values.length()) {
                v = Math.max(0, values.optDouble(i, 0));
            }
            data[i] = v;
            if (v > max) max = v;
        }
        if (max <= 0) max = 1;

        float totalGapRatio = 0.36f;
        float slotWidth = (float) widthPx / count;
        float barWidth = slotWidth * (1f - totalGapRatio);
        float gap = (slotWidth - barWidth) / 2f;
        float radius = Math.min(barWidth / 2f, 12f);

        for (int i = 0; i < count; i++) {
            boolean isToday = (i == count - 1);
            float heightRatio;
            if (data[i] <= 0) {
                heightRatio = 0.12f;
                paint.setColor(isToday ? todayColor : emptyColor);
            } else {
                heightRatio = (float) Math.max(0.18, data[i] / max);
                paint.setColor(isToday ? todayColor : barColor);
            }
            float left = i * slotWidth + gap;
            float right = left + barWidth;
            float barHeight = Math.max(6f, heightPx * heightRatio);
            float top = heightPx - barHeight;
            RectF rect = new RectF(left, top, right, heightPx);
            canvas.drawRoundRect(rect, radius, radius, paint);
        }
        return bitmap;
    }

    public static String optStringSafe(JSONObject obj, String key, String fallback) {
        if (obj == null) return fallback;
        String val = obj.optString(key, fallback);
        return (val == null || val.trim().isEmpty()) ? fallback : val;
    }
}
