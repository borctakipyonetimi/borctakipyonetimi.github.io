package com.butcetakip.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

public class UpcomingDebtsWidgetProvider extends AppWidgetProvider {

    private static final int[] ROW_IDS = {
        R.id.widget_debt_row_1,
        R.id.widget_debt_row_2,
        R.id.widget_debt_row_3
    };
    private static final int[] DOT_IDS = {
        R.id.widget_debt_dot_1,
        R.id.widget_debt_dot_2,
        R.id.widget_debt_dot_3
    };
    private static final int[] TITLE_IDS = {
        R.id.widget_debt_title_1,
        R.id.widget_debt_title_2,
        R.id.widget_debt_title_3
    };
    private static final int[] DUE_IDS = {
        R.id.widget_debt_due_1,
        R.id.widget_debt_due_2,
        R.id.widget_debt_due_3
    };
    private static final int[] AMT_IDS = {
        R.id.widget_debt_amt_1,
        R.id.widget_debt_amt_2,
        R.id.widget_debt_amt_3
    };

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
        String fallbackRemaining = AndroidWidgetBridge.optStringSafe(snapshot, "remainingDebtFormatted", "0 ₺");
        String headlineLabel = AndroidWidgetBridge.optStringSafe(snapshot, "debtsHeadlineLabel", "Kalan toplam borç");
        String headlineAmount = AndroidWidgetBridge.optStringSafe(snapshot, "debtsHeadlineAmount", fallbackRemaining);
        int overdue = snapshot.optInt("overdueDebtCount", 0);
        int upcoming = snapshot.optInt("upcomingDebtCount", 0);
        JSONArray debtItems = snapshot.optJSONArray("upcomingDebts");
        int itemCount = debtItems != null ? debtItems.length() : 0;

        Bitmap logoBitmap = AndroidWidgetBridge.loadAppLogoBitmap(context, 72);

        for (int widgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_upcoming_debts);
            if (logoBitmap != null) {
                views.setImageViewBitmap(R.id.widget_debts_logo, logoBitmap);
            } else {
                views.setImageViewResource(R.id.widget_debts_logo, R.mipmap.ic_launcher_round);
            }

            views.setTextViewText(R.id.widget_debts_month, month);
            views.setTextViewText(R.id.widget_debts_label, headlineLabel);
            views.setTextViewText(R.id.widget_debts_amount, headlineAmount);

            if (itemCount <= 0) {
                views.setViewVisibility(R.id.widget_debts_empty, View.VISIBLE);
                views.setTextViewText(R.id.widget_debts_empty, month + " ayında yaklaşan borç yok");
                views.setViewVisibility(R.id.widget_debts_more, View.GONE);
                for (int i = 0; i < 3; i++) {
                    views.setViewVisibility(ROW_IDS[i], View.GONE);
                }
            } else {
                views.setViewVisibility(R.id.widget_debts_empty, View.GONE);
                for (int i = 0; i < 3; i++) {
                    if (i < itemCount && debtItems != null) {
                        JSONObject row = debtItems.optJSONObject(i);
                        if (row != null) {
                            String title = AndroidWidgetBridge.optStringSafe(row, "title", "Borç");
                            String dueLabel = AndroidWidgetBridge.optStringSafe(row, "dueLabel", "");
                            String amount = AndroidWidgetBridge.optStringSafe(row, "amountFormatted", "0 ₺");
                            boolean isOverdue = row.optBoolean("isOverdue", false);
                            boolean isSoon = row.optBoolean("isSoon", false);

                            views.setViewVisibility(ROW_IDS[i], View.VISIBLE);
                            views.setTextViewText(TITLE_IDS[i], title);
                            views.setTextViewText(DUE_IDS[i], dueLabel);
                            views.setTextViewText(AMT_IDS[i], amount);

                            if (isOverdue) {
                                views.setTextColor(DOT_IDS[i], Color.parseColor("#FB7185"));
                                views.setTextColor(DUE_IDS[i], Color.parseColor("#FECACA"));
                            } else if (isSoon) {
                                views.setTextColor(DOT_IDS[i], Color.parseColor("#FCD34D"));
                                views.setTextColor(DUE_IDS[i], Color.parseColor("#FDE68A"));
                            } else {
                                views.setTextColor(DOT_IDS[i], Color.parseColor("#6EE7B7"));
                                views.setTextColor(DUE_IDS[i], Color.parseColor("#C7D2FE"));
                            }
                            continue;
                        }
                    }
                    views.setViewVisibility(ROW_IDS[i], View.GONE);
                }

                if (itemCount > 3) {
                    views.setViewVisibility(R.id.widget_debts_more, View.VISIBLE);
                    views.setTextViewText(R.id.widget_debts_more, "+" + (itemCount - 3) + " borç daha");
                } else {
                    views.setViewVisibility(R.id.widget_debts_more, View.GONE);
                }
            }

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
            views.setOnClickPendingIntent(
                    R.id.widget_debts_prev,
                    AndroidWidgetBridge.createBroadcastIntent(
                            context,
                            UpcomingDebtsWidgetProvider.class,
                            AndroidWidgetBridge.ACTION_PREV_MONTH,
                            6500 + widgetId
                    )
            );
            views.setOnClickPendingIntent(
                    R.id.widget_debts_next,
                    AndroidWidgetBridge.createBroadcastIntent(
                            context,
                            UpcomingDebtsWidgetProvider.class,
                            AndroidWidgetBridge.ACTION_NEXT_MONTH,
                            6600 + widgetId
                    )
            );

            appWidgetManager.updateAppWidget(widgetId, views);
        }
    }
}
