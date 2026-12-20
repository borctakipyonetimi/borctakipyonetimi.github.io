package com.butcetakip.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

public class ExpenseSummaryWidgetProvider extends AppWidgetProvider {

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

        Bitmap chartBitmap = AndroidWidgetBridge.renderBarsBitmap(
                last7,
                420,
                96,
                Color.parseColor("#9EC5F8"),
                Color.parseColor("#0B63CE"),
                Color.parseColor("#E2E8F0")
        );

        for (int widgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_expense_summary);
            views.setTextViewText(R.id.widget_month_name, month);
            views.setTextViewText(R.id.widget_monthly_amount, monthlyAmt);
            views.setTextViewText(R.id.widget_diff_badge, diffLabel);
            views.setTextViewText(R.id.widget_today_amount, "Bugün " + todayAmt);
            views.setImageViewBitmap(R.id.widget_bar_chart, chartBitmap);

            views.setOnClickPendingIntent(
                    R.id.widget_header,
                    AndroidWidgetBridge.createLaunchIntent(context, "", 4100 + widgetId)
            );
            views.setOnClickPendingIntent(
                    R.id.widget_btn_add,
                    AndroidWidgetBridge.createLaunchIntent(context, "quick_add", 4200 + widgetId)
            );
            views.setOnClickPendingIntent(
                    R.id.widget_btn_voice,
                    AndroidWidgetBridge.createLaunchIntent(context, "voice", 4300 + widgetId)
            );
            views.setOnClickPendingIntent(
                    R.id.widget_btn_receipt,
                    AndroidWidgetBridge.createLaunchIntent(context, "receipt", 4400 + widgetId)
            );

            appWidgetManager.updateAppWidget(widgetId, views);
        }
    }
}
