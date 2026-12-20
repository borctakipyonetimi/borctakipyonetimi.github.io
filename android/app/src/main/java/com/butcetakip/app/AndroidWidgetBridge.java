package com.butcetakip.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.os.Build;
import android.webkit.JavascriptInterface;
import org.json.JSONArray;
import org.json.JSONObject;

public class AndroidWidgetBridge {
    public static final String PREFS_NAME = "butcem_widget_prefs";
    public static final String KEY_WIDGET_JSON = "widget_snapshot_json";
    public static final String EXTRA_WIDGET_ACTION = "widget_action";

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
            prefs.edit().putString(KEY_WIDGET_JSON, jsonPayload).apply();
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
