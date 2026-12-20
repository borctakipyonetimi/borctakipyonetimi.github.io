package com.butcetakip.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

public class MonthlySummaryWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        updateWidgets(context, appWidgetManager, appWidgetIds);
    }

    public static void updateWidgets(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        JSONObject snapshot = AndroidWidgetBridge.readSnapshot(context);
        String month = AndroidWidgetBridge.optStringSafe(snapshot, "monthName", "Bu Ay");
        String monthlyAmt = AndroidWidgetBridge.optStringSafe(snapshot, "monthlyExpenseFormatted", "0 ₺");
        String diffLabel = AndroidWidgetBridge.optStringSafe(snapshot, "diffLabel", "Bu ayki özet");
        String todayAmt = AndroidWidgetBridge.optStringSafe(snapshot, "todayExpenseFormatted", "0 ₺");
        JSONArray last7 = snapshot.optJSONArray("last7Days");

        Bitmap miniBars = AndroidWidgetBridge.renderBarsBitmap(
                last7,
                140,
                60,
                Color.parseColor("#80FFFFFF"),
                Color.parseColor("#FFFFFF"),
                Color.parseColor("#4DFFFFFF")
        );

        for (int widgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_monthly_summary);
            views.setTextViewText(R.id.widget_monthly_month, month);
            views.setTextViewText(R.id.widget_monthly_total, monthlyAmt);
            views.setTextViewText(R.id.widget_monthly_badge, diffLabel);
            views.setTextViewText(R.id.widget_monthly_today, "Bugün " + todayAmt);
            views.setImageViewBitmap(R.id.widget_monthly_bars, miniBars);

            views.setOnClickPendingIntent(
                    R.id.widget_monthly_root,
                    AndroidWidgetBridge.createLaunchIntent(context, "quick_add", 5100 + widgetId)
            );

            appWidgetManager.updateAppWidget(widgetId, views);
        }
    }
}
