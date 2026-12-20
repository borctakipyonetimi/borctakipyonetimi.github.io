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

public class ExpenseSummaryWidgetProvider extends AppWidgetProvider {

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
        String chartLabel = AndroidWidgetBridge.optStringSafe(snapshot, "chartLabel", "Son 7 gün");
        String todayAmt = AndroidWidgetBridge.optStringSafe(snapshot, "todayExpenseFormatted", "0 ₺");
        String secondaryLabel = AndroidWidgetBridge.optStringSafe(snapshot, "secondaryLabel", "Bugün " + todayAmt);
        JSONArray last7 = snapshot.optJSONArray("last7Days");

        Bitmap logoBitmap = AndroidWidgetBridge.loadAppLogoBitmap(context, 72);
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
            if (logoBitmap != null) {
                views.setImageViewBitmap(R.id.widget_logo, logoBitmap);
            } else {
                views.setImageViewResource(R.id.widget_logo, R.mipmap.ic_launcher_round);
            }

            views.setTextViewText(R.id.widget_month_name, month);
            views.setTextViewText(R.id.widget_monthly_amount, monthlyAmt);
            views.setTextViewText(R.id.widget_diff_badge, diffLabel);
            views.setTextViewText(R.id.widget_chart_label, chartLabel);
            views.setTextViewText(R.id.widget_today_amount, secondaryLabel);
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
            views.setOnClickPendingIntent(
                    R.id.widget_btn_prev_month,
                    AndroidWidgetBridge.createBroadcastIntent(
                            context,
                            ExpenseSummaryWidgetProvider.class,
                            AndroidWidgetBridge.ACTION_PREV_MONTH,
                            4500 + widgetId
                    )
            );
            views.setOnClickPendingIntent(
                    R.id.widget_btn_next_month,
                    AndroidWidgetBridge.createBroadcastIntent(
                            context,
                            ExpenseSummaryWidgetProvider.class,
                            AndroidWidgetBridge.ACTION_NEXT_MONTH,
                            4600 + widgetId
                    )
            );

            appWidgetManager.updateAppWidget(widgetId, views);
        }
    }
}
