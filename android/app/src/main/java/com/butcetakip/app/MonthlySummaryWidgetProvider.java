package com.butcetakip.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

public class MonthlySummaryWidgetProvider extends AppWidgetProvider {

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent != null ? intent.getAction() : null;
        if (AndroidWidgetBridge.ACTION_PREV_MONTH.equals(action)) {
            AndroidWidgetBridge.shiftMonth(context, -1);
            return;
        }
        if (AndroidWidgetBridge.ACTION_NEXT_MONTH.equals(action)) {
            AndroidWidgetBridge.shiftMonth(context, 1);
            return;
        }
        super.onReceive(context, intent);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        updateWidgets(context, appWidgetManager, appWidgetIds);
    }

    public static void updateWidgets(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        JSONObject snapshot = AndroidWidgetBridge.readActiveMonthSnapshot(context);
        String month = AndroidWidgetBridge.optStringSafe(snapshot, "monthName", "Bu Ay");
        String monthlyAmt = AndroidWidgetBridge.optStringSafe(snapshot, "monthlyExpenseFormatted", "0 ₺");
        String diffLabel = AndroidWidgetBridge.optStringSafe(snapshot, "diffLabel", "Bu ay harcama yok");
        String todayAmt = AndroidWidgetBridge.optStringSafe(snapshot, "todayExpenseFormatted", "0 ₺");
        String secondaryLabel = AndroidWidgetBridge.optStringSafe(snapshot, "secondaryLabel", "Bugün " + todayAmt);
        JSONArray last7 = snapshot.optJSONArray("last7Days");

        Bitmap logoBitmap = AndroidWidgetBridge.loadAppLogoBitmap(context, 64);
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
            if (logoBitmap != null) {
                views.setImageViewBitmap(R.id.widget_monthly_logo, logoBitmap);
            } else {
                views.setImageViewResource(R.id.widget_monthly_logo, R.mipmap.ic_launcher_round);
            }

            views.setTextViewText(R.id.widget_monthly_month, month);
            views.setTextViewText(R.id.widget_monthly_total, monthlyAmt);
            views.setTextViewText(R.id.widget_monthly_badge, diffLabel);
            views.setTextViewText(R.id.widget_monthly_today, secondaryLabel);
            views.setImageViewBitmap(R.id.widget_monthly_bars, miniBars);

            views.setOnClickPendingIntent(
                    R.id.widget_monthly_root,
                    AndroidWidgetBridge.createLaunchIntent(context, "quick_add", 5100 + widgetId)
            );
            views.setOnClickPendingIntent(
                    R.id.widget_monthly_prev,
                    AndroidWidgetBridge.createBroadcastIntent(
                            context,
                            MonthlySummaryWidgetProvider.class,
                            AndroidWidgetBridge.ACTION_PREV_MONTH,
                            5500 + widgetId
                    )
            );
            views.setOnClickPendingIntent(
                    R.id.widget_monthly_next,
                    AndroidWidgetBridge.createBroadcastIntent(
                            context,
                            MonthlySummaryWidgetProvider.class,
                            AndroidWidgetBridge.ACTION_NEXT_MONTH,
                            5600 + widgetId
                    )
            );

            appWidgetManager.updateAppWidget(widgetId, views);
        }
    }
}
