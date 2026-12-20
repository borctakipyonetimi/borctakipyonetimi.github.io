package com.butcetakip.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONObject;

public class UpcomingDebtsWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        updateWidgets(context, appWidgetManager, appWidgetIds);
    }

    public static void updateWidgets(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        JSONObject snapshot = AndroidWidgetBridge.readSnapshot(context);
        String month = AndroidWidgetBridge.optStringSafe(snapshot, "monthName", "Bu Ay");
        String remaining = AndroidWidgetBridge.optStringSafe(snapshot, "remainingDebtFormatted", "0 ₺");
        int overdue = snapshot.optInt("overdueDebtCount", 0);
        int upcoming = snapshot.optInt("upcomingDebtCount", 0);

        for (int widgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_upcoming_debts);
            views.setTextViewText(R.id.widget_debts_month, month);
            views.setTextViewText(R.id.widget_debts_amount, remaining);

            if (overdue > 0) {
                views.setViewVisibility(R.id.widget_debts_overdue, View.VISIBLE);
                views.setTextViewText(R.id.widget_debts_overdue, overdue + " gecikmiş");
            } else {
                views.setViewVisibility(R.id.widget_debts_overdue, View.GONE);
            }
            views.setTextViewText(R.id.widget_debts_upcoming, upcoming + " yaklaşan");

            views.setOnClickPendingIntent(
                    R.id.widget_debts_root,
                    AndroidWidgetBridge.createLaunchIntent(context, "debts", 6100 + widgetId)
            );

            appWidgetManager.updateAppWidget(widgetId, views);
        }
    }
}
