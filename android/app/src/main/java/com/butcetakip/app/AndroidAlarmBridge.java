package com.butcetakip.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import android.os.PowerManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.core.app.NotificationCompat;
import java.io.InputStream;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Bütçem Pro - Android Native Donanım Köprüsü (AlarmManager & Notification)
 *
 * Bu sınıf, WebView içindeki React web uygulamasından gönderilen borç ve alarmları
 * Android işletim sisteminin yerel AlarmManager sistemine kaydeder.
 * Ödenen veya silinen borç/taksitlere ait eski alarmları deterministik olarak iptal eder
 * ve AlarmReceiver seviyesinde de ödenmiş kayıtların bildirim üretmesini engeller.
 */
public class AndroidAlarmBridge {

    private Context context;
    private WebView webView;
    public static final String CHANNEL_ID = "butcem_pro_alarms";
    public static final String SILENT_CHANNEL_ID = "butcem_pro_silent_alarms";
    private static final String PREFS_NAME = "butcem_pro_prefs";
    private static final String KEY_FREQUENCY = "notification_frequency";
    private static final String KEY_NOTIFICATION_DAYS = "notification_days";
    private static final String KEY_LAST_NOTIF = "last_notification_time";
    private static final String KEY_SCHEDULED_AUTO_IDS = "scheduled_auto_alarm_ids";
    private static final String KEY_UNPAID_DEBT_IDS = "unpaid_debt_ids";
    private static final String KEY_UNPAID_INST_IDS = "unpaid_inst_ids";
    private static final String KEY_HAS_SYNCED_DATA = "has_synced_alarm_data";
    private static final String KEY_LANGUAGE = "app_language";

    public static boolean isEnglish(Context ctx) {
        if (ctx == null) return false;
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String lang = prefs.getString(KEY_LANGUAGE, "tr");
            return "en".equalsIgnoreCase(lang);
        } catch (Exception ignored) {
            return false;
        }
    }

    public static String localizeAlarmTitle(String rawTitle, boolean isEn) {
        if (rawTitle == null) return "";
        String res = rawTitle;
        if (isEn) {
            res = res.replaceAll("(?i)^Borç Son Ödeme Tarihi:\\s*", "Debt Due Date: ");
            res = res.replaceAll("(?i)^Taksit Son Ödeme:\\s*", "Installment Due: ");
            res = res.replaceAll("(?i)^Borç Ödemesi:\\s*", "Debt Payment: ");
            res = res.replaceAll("(?i)\\((\\d+)/(\\d+)\\.\\s*Taksit\\)", "(Installment $1/$2)");
            res = res.replaceAll("(?i)\\(Taksit\\s+(\\d+)/(\\d+)\\)", "(Installment $1/$2)");
        } else {
            res = res.replaceAll("(?i)^Debt Due Date:\\s*", "Borç Son Ödeme Tarihi: ");
            res = res.replaceAll("(?i)^Installment Due:\\s*", "Taksit Son Ödeme: ");
            res = res.replaceAll("(?i)^Debt Payment:\\s*", "Borç Ödemesi: ");
            res = res.replaceAll("(?i)\\(Installment\\s+(\\d+)/(\\d+)\\)", "($1/$2. Taksit)");
        }
        return res;
    }

    public AndroidAlarmBridge(Context context, WebView webView) {
        this.context = context;
        this.webView = webView;
        createNotificationChannels();
        scheduleSpecialDaysAlarms();
    }

    private void createNotificationChannels() {
        try {
            if (context == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationManager notificationManager = context.getSystemService(NotificationManager.class);
                if (notificationManager == null) return;

                boolean isEn = isEnglish(context);
                CharSequence name = isEn ? "Budget Pro Alarms" : "Bütçem Pro Alarmları";
                String description = isEn
                        ? "Audible alarms for upcoming debt and payment reminders"
                        : "Vadesi gelen borç ve ödeme hatırlatıcı sesli alarmlar";
                int importance = NotificationManager.IMPORTANCE_HIGH;
                NotificationChannel channel = new NotificationChannel(CHANNEL_ID, name, importance);
                channel.setDescription(description);
                channel.enableVibration(true);
                channel.enableLights(true);
                notificationManager.createNotificationChannel(channel);

                CharSequence silentName = isEn ? "Budget Pro Silent Reminders" : "Bütçem Pro Sessiz Hatırlatıcılar";
                String silentDescription = isEn
                        ? "Silent daytime reminders for overdue debts"
                        : "Vadesi geçmiş borçlar için sessiz gün içi bildirimler";
                NotificationChannel silentChannel = new NotificationChannel(
                        SILENT_CHANNEL_ID,
                        silentName,
                        NotificationManager.IMPORTANCE_DEFAULT
                );
                silentChannel.setDescription(silentDescription);
                silentChannel.enableVibration(false);
                silentChannel.setSound(null, null);
                notificationManager.createNotificationChannel(silentChannel);
            }
        } catch (Throwable t) {
            t.printStackTrace();
        }
    }

    @JavascriptInterface
    public boolean isAvailable() {
        return true;
    }

    @JavascriptInterface
    public void setNotificationFrequency(String frequency) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putString(KEY_FREQUENCY, frequency).apply();
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    @JavascriptInterface
    public void setNotificationDays(String daysJson) {
        try {
            if (context == null || daysJson == null || daysJson.trim().isEmpty()) return;
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putString(KEY_NOTIFICATION_DAYS, daysJson.trim()).apply();
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    @JavascriptInterface
    public void setAppLanguage(String language) {
        try {
            if (context == null || language == null) return;
            String normalized = "en".equalsIgnoreCase(language.trim()) ? "en" : "tr";
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String prev = prefs.getString(KEY_LANGUAGE, "");
            prefs.edit().putString(KEY_LANGUAGE, normalized).apply();
            if (!normalized.equalsIgnoreCase(prev)) {
                createNotificationChannels();
                scheduleSpecialDaysAlarms();
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    public static boolean isAllowedNotificationDay(Context ctx, Calendar cal) {
        if (ctx == null || cal == null) return true;
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String daysJson = prefs.getString(KEY_NOTIFICATION_DAYS, "[1,2,3,4,5,6,0]");
            JSONArray arr = new JSONArray(daysJson);
            if (arr.length() == 0) return true;
            int jsDow = cal.get(Calendar.DAY_OF_WEEK) - 1;
            for (int i = 0; i < arr.length(); i++) {
                if (arr.optInt(i, -1) == jsDow) {
                    return true;
                }
            }
            return false;
        } catch (Exception ignored) {
            return true;
        }
    }

    public static long getPeriodMillisByFrequency(String frequency) {
        if (frequency == null) return 12 * 60 * 60 * 1000L;
        String freq = frequency.trim().toLowerCase();
        if ("1".equals(freq)) {
            return 24 * 60 * 60 * 1000L;
        } else if ("2".equals(freq)) {
            return 12 * 60 * 60 * 1000L;
        } else if ("3".equals(freq)) {
            return 8 * 60 * 60 * 1000L;
        } else if ("4".equals(freq)) {
            return 6 * 60 * 60 * 1000L;
        } else if ("hourly".equals(freq)) {
            return 2 * 60 * 60 * 1000L;
        } else {
            try {
                double num = Double.parseDouble(freq);
                if (num > 0) {
                    if (num == 1) return 24 * 60 * 60 * 1000L;
                    if (num == 2) return 12 * 60 * 60 * 1000L;
                    if (num == 3) return 8 * 60 * 60 * 1000L;
                    if (num == 4) return 6 * 60 * 60 * 1000L;
                    return (long) ((24.0 / num) * 60 * 60 * 1000L);
                }
            } catch (Exception ignored) {}
            return 12 * 60 * 60 * 1000L;
        }
    }

    @JavascriptInterface
    public boolean isIgnoringBatteryOptimizations() {
        if (context == null) return true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                return pm.isIgnoringBatteryOptimizations(context.getPackageName());
            }
        }
        return true;
    }

    @JavascriptInterface
    public void requestIgnoreBatteryOptimizations() {
        try {
            if (context == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
                if (pm != null && !pm.isIgnoringBatteryOptimizations(context.getPackageName())) {
                    Intent intent = new Intent();
                    intent.setAction(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                    intent.setData(android.net.Uri.parse("package:" + context.getPackageName()));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    context.startActivity(intent);
                }
            }
        } catch (Throwable t) {
            try {
                Intent intent = new Intent(android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(intent);
            } catch (Throwable ignored) {}
        }
    }

    @JavascriptInterface
    public void scheduleWeekdayMorningReportAlarms(String debtsJson, String installmentDebtsJson) {
        scheduleWeekdayMorningReportAlarmsInternal(debtsJson, installmentDebtsJson, null, null);
    }

    private void scheduleWeekdayMorningReportAlarmsInternal(
            String debtsJson,
            String installmentDebtsJson,
            Set<Integer> newScheduledIds,
            Set<Integer> cancelledIds
    ) {
        try {
            if (context == null) return;
            Calendar nowCal = Calendar.getInstance();
            long now = nowCal.getTimeInMillis();

            int totalCount = 0;
            double totalRemaining = 0;
            if (debtsJson != null && !debtsJson.trim().isEmpty()) {
                try {
                    JSONArray debts = new JSONArray(debtsJson);
                    for (int i = 0; i < debts.length(); i++) {
                        JSONObject d = debts.getJSONObject(i);
                        boolean isPaid = d.optBoolean("isPaid", false) ||
                                "odendi".equalsIgnoreCase(d.optString("durum", "")) ||
                                "paid".equalsIgnoreCase(d.optString("status", "")) ||
                                d.optDouble("paid", 0) >= d.optDouble("amount", 0);
                        if (!isPaid) {
                            totalCount++;
                            totalRemaining += Math.max(0, d.optDouble("amount", 0) - d.optDouble("paid", 0));
                        }
                    }
                } catch (Exception ignored) {}
            }
            if (installmentDebtsJson != null && !installmentDebtsJson.trim().isEmpty()) {
                try {
                    JSONArray insts = new JSONArray(installmentDebtsJson);
                    for (int i = 0; i < insts.length(); i++) {
                        JSONObject inst = insts.getJSONObject(i);
                        int count = inst.optInt("installmentCount", 1);
                        int paid = inst.optInt("paidInstallmentCount", 0);
                        boolean isPaid = inst.optBoolean("isPaid", false) ||
                                "odendi".equalsIgnoreCase(inst.optString("durum", "")) ||
                                "paid".equalsIgnoreCase(inst.optString("status", "")) ||
                                paid >= count;
                        if (!isPaid) {
                            totalCount++;
                            double total = inst.optDouble("totalAmount", 0);
                            double perInst = count > 0 ? (total / count) : 0;
                            totalRemaining += perInst * Math.max(1, (count - paid));
                        }
                    }
                } catch (Exception ignored) {}
            }

            for (int dayOffset = 0; dayOffset <= 14; dayOffset++) {
                Calendar targetCal = Calendar.getInstance();
                targetCal.add(Calendar.DAY_OF_YEAR, dayOffset);
                int morningAlarmId = 888000 + (targetCal.get(Calendar.MONTH) * 32) + targetCal.get(Calendar.DAY_OF_MONTH);

                if (totalCount == 0 || !isAllowedNotificationDay(context, targetCal)) {
                    cancelDebtAlarm(morningAlarmId);
                    if (cancelledIds != null) cancelledIds.add(morningAlarmId);
                    continue;
                }

                targetCal.set(Calendar.HOUR_OF_DAY, 9);
                targetCal.set(Calendar.MINUTE, 0);
                targetCal.set(Calendar.SECOND, 0);
                targetCal.set(Calendar.MILLISECOND, 0);

                long triggerMs = targetCal.getTimeInMillis();
                if (triggerMs <= now) {
                    continue;
                }

                boolean isEnMorning = isEnglish(context);
                String title = isEnMorning
                        ? "📊 Budget Pro: Daily Morning Debt Report 🌅"
                        : "📊 Bütçem Pro: Günlük Sabah Borç Raporu 🌅";
                String msg = isEnMorning
                        ? ("📌 DEBT & INSTALLMENT OVERVIEW:\n"
                            + "• Total Active Debts/Installments: " + totalCount + "\n"
                            + "• Total Remaining Balance: " + (int) totalRemaining + " TRY\n\n"
                            + "💡 Wishing you a great day planning your finances early.")
                        : ("📌 GENEL BORÇ & TAKSİT DURUMU:\n"
                            + "• Toplam Aktif Borç/Taksit: " + totalCount + " adet\n"
                            + "• Toplam Kalan Borç: " + (int) totalRemaining + " TL\n\n"
                            + "💡 Mali durumunuzu erkenden planlamanız için iyi günler dileriz.");

                setDebtAlarmInternal(morningAlarmId, title, triggerMs, msg, false, "morning", 0);
                if (newScheduledIds != null) newScheduledIds.add(morningAlarmId);
            }
        } catch (Throwable t) {
            t.printStackTrace();
        }
    }

    @JavascriptInterface
    public void setDebtAlarm(int id, String title, long triggerAtMillis, String message) {
        setDebtAlarmInternal(id, title, triggerAtMillis, message, false, "manual", id);
    }

    public void setDebtAlarmInternal(int id, String title, long triggerAtMillis, String message, boolean isSilent) {
        setDebtAlarmInternal(id, title, triggerAtMillis, message, isSilent, "manual", id);
    }

    public void setDebtAlarmInternal(int id, String title, long triggerAtMillis, String message, boolean isSilent, String alarmKind, int itemId) {
        try {
            if (context == null) return;
            AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (alarmManager == null) return;

            Intent intent = new Intent(context, AlarmReceiver.class);
            intent.putExtra("id", id);
            intent.putExtra("title", title);
            intent.putExtra("message", message);
            intent.putExtra("silent", isSilent);
            intent.putExtra("alarmKind", alarmKind != null ? alarmKind : "manual");
            intent.putExtra("itemId", itemId);

            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                flags |= PendingIntent.FLAG_IMMUTABLE;
            }

            PendingIntent pendingIntent = PendingIntent.getBroadcast(context, id, intent, flags);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (alarmManager.canScheduleExactAlarms()) {
                    alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pendingIntent);
                } else {
                    alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pendingIntent);
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pendingIntent);
            } else {
                alarmManager.setExact(AlarmManager.RTC_WAKEUP, triggerAtMillis, pendingIntent);
            }
        } catch (Throwable se) {
            try {
                if (context != null) {
                    AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
                    if (alarmManager != null) {
                        Intent intent = new Intent(context, AlarmReceiver.class);
                        intent.putExtra("id", id);
                        intent.putExtra("title", title);
                        intent.putExtra("message", message);
                        intent.putExtra("silent", isSilent);
                        intent.putExtra("alarmKind", alarmKind != null ? alarmKind : "manual");
                        intent.putExtra("itemId", itemId);
                        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            flags |= PendingIntent.FLAG_IMMUTABLE;
                        }
                        PendingIntent pendingIntent = PendingIntent.getBroadcast(context, id, intent, flags);
                        alarmManager.set(AlarmManager.RTC_WAKEUP, triggerAtMillis, pendingIntent);
                    }
                }
            } catch (Throwable ignored) {}
        }
    }

    @JavascriptInterface
    public void cancelDebtAlarm(int id) {
        try {
            if (context == null) return;
            AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            Intent intent = new Intent(context, AlarmReceiver.class);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                flags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pendingIntent = PendingIntent.getBroadcast(context, id, intent, flags);
            if (alarmManager != null) {
                alarmManager.cancel(pendingIntent);
            }
            NotificationManager notificationManager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (notificationManager != null) {
                notificationManager.cancel(id);
            }
        } catch (Throwable e) {
            e.printStackTrace();
        }
    }

    @JavascriptInterface
    public void showNotification(String title, String message) {
        showNotificationInternal(title, message, false);
    }

    @JavascriptInterface
    public void showNotification(String title, String message, int id) {
        showNotificationInternal(title, message, false);
    }

    @JavascriptInterface
    public void showNotification(String title, String message, String id) {
        showNotificationInternal(title, message, false);
    }

    public static Bitmap getNotificationLargeIcon(Context context, String title, String message) {
        if (context == null) return null;
        try {
            String combined = ((title != null ? title : "") + " " + (message != null ? message : "")).toLowerCase(Locale.ROOT);
            String matchedBank = null;
            if (combined.contains("halkbank") || combined.contains("halk bank")) matchedBank = "halkbank";
            else if (combined.contains("ziraat")) matchedBank = "ziraat";
            else if (combined.contains("garanti")) matchedBank = "garanti";
            else if (combined.contains("iş bank") || combined.contains("isbank")) matchedBank = "isbank";
            else if (combined.contains("vakıfbank") || combined.contains("vakifbank")) matchedBank = "vakifbank";
            else if (combined.contains("yapı kredi") || combined.contains("yapikredi")) matchedBank = "yapikredi";
            else if (combined.contains("akbank")) matchedBank = "akbank";
            else if (combined.contains("enpara")) matchedBank = "enpara";
            else if (combined.contains("denizbank")) matchedBank = "denizbank";
            else if (combined.contains("qnb")) matchedBank = "qnb";
            else if (combined.contains("kuveyt")) matchedBank = "kuveytturk";

            if (matchedBank != null) {
                String[] candidatePaths = new String[]{
                        "public/logos/emblems/" + matchedBank + ".png",
                        "logos/emblems/" + matchedBank + ".png"
                };
                for (String path : candidatePaths) {
                    try (InputStream is = context.getAssets().open(path)) {
                        Bitmap bmp = BitmapFactory.decodeStream(is);
                        if (bmp != null) return bmp;
                    } catch (Exception ignored) {}
                }
            }
        } catch (Exception ignored) {}

        try {
            int largeIconRes = context.getResources().getIdentifier("ic_stat_notify_large", "drawable", context.getPackageName());
            if (largeIconRes == 0) {
                largeIconRes = context.getResources().getIdentifier("notification_icon", "drawable", context.getPackageName());
            }
            if (largeIconRes == 0) {
                largeIconRes = context.getApplicationInfo().icon;
            }
            if (largeIconRes != 0) {
                Bitmap bmp = BitmapFactory.decodeResource(context.getResources(), largeIconRes);
                if (bmp != null) return bmp;
            }
        } catch (Exception ignored) {}

        try (InputStream is = context.getAssets().open("public/notification-icon.png")) {
            return BitmapFactory.decodeStream(is);
        } catch (Exception ignored) {}

        return null;
    }

    private void showNotificationInternal(String title, String message, boolean isSilent) {
        try {
            if (context == null) return;
            NotificationManager notificationManager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (notificationManager == null) return;

            Intent intent = new Intent(context, MainActivity.class);
            intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                flags |= PendingIntent.FLAG_IMMUTABLE;
            }
            int notifId = (int) (System.currentTimeMillis() % 1000000);
            PendingIntent pendingIntent = PendingIntent.getActivity(context, notifId, intent, flags);

            String channelToUse = isSilent ? SILENT_CHANNEL_ID : CHANNEL_ID;

            int smallIconRes = 0;
            try {
                smallIconRes = context.getResources().getIdentifier("ic_stat_notify", "drawable", context.getPackageName());
            } catch (Exception ignored) {}
            if (smallIconRes == 0) {
                smallIconRes = context.getApplicationInfo().icon;
            }
            if (smallIconRes == 0) {
                smallIconRes = android.R.drawable.ic_dialog_info;
            }

            Bitmap largeIcon = getNotificationLargeIcon(context, title, message);

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelToUse)
                    .setSmallIcon(smallIconRes)
                    .setColor(0xFF10B981)
                    .setContentTitle(title)
                    .setContentText(message)
                    .setStyle(new NotificationCompat.BigTextStyle().bigText(message))
                    .setAutoCancel(true)
                    .setContentIntent(pendingIntent);

            if (largeIcon != null) {
                builder.setLargeIcon(largeIcon);
            }

            if (isSilent) {
                builder.setPriority(NotificationCompat.PRIORITY_DEFAULT)
                        .setSilent(true)
                        .setVibrate(null);
            } else {
                builder.setPriority(NotificationCompat.PRIORITY_HIGH)
                        .setDefaults(NotificationCompat.DEFAULT_ALL);
            }

            notificationManager.notify(notifId, builder.build());
        } catch (Throwable e) {
            e.printStackTrace();
        }
    }

    private long parseDateToMillis(String dateStr) {
        if (dateStr == null || dateStr.trim().isEmpty()) return 0;
        try {
            String clean = dateStr.trim();
            if (clean.matches("^\\d+$")) {
                return Long.parseLong(clean);
            }
            if (clean.contains("T")) {
                try {
                    SimpleDateFormat isoFormat = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.getDefault());
                    Date date = isoFormat.parse(clean);
                    if (date != null) return date.getTime();
                } catch (Exception ignored) {}
                try {
                    SimpleDateFormat isoShortFormat = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm", Locale.getDefault());
                    Date date = isoShortFormat.parse(clean.substring(0, Math.min(16, clean.length())));
                    if (date != null) return date.getTime();
                } catch (Exception ignored) {}
            }
            if (clean.contains("-")) {
                String[] parts = clean.split("-");
                if (parts.length >= 3) {
                    int y = Integer.parseInt(parts[0]);
                    int m = Integer.parseInt(parts[1]) - 1;
                    int d = Integer.parseInt(parts[2].split("[ T]")[0]);
                    Calendar cal = Calendar.getInstance();
                    cal.set(y, m, d, 9, 30, 0);
                    cal.set(Calendar.MILLISECOND, 0);
                    return cal.getTimeInMillis();
                }
            }
            if (clean.contains(".")) {
                String[] parts = clean.split("\\.");
                if (parts.length >= 3) {
                    int d = Integer.parseInt(parts[0]);
                    int m = Integer.parseInt(parts[1]) - 1;
                    int y = Integer.parseInt(parts[2].split("[ T]")[0]);
                    Calendar cal = Calendar.getInstance();
                    cal.set(y, m, d, 9, 30, 0);
                    cal.set(Calendar.MILLISECOND, 0);
                    return cal.getTimeInMillis();
                }
            }
        } catch (Exception ignored) {}
        return 0;
    }

    private static Set<Integer> readIntSetFromPrefs(SharedPreferences prefs, String key) {
        Set<Integer> result = new HashSet<>();
        try {
            String raw = prefs.getString(key, "[]");
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                result.add(arr.optInt(i));
            }
        } catch (Exception ignored) {}
        return result;
    }

    private static String intSetToJson(Set<Integer> set) {
        JSONArray arr = new JSONArray();
        for (Integer val : set) {
            if (val != null) arr.put(val);
        }
        return arr.toString();
    }

    /**
     * Tüm verileri donanıma kaydeder ve artık aktif/ödenmemiş olmayan tüm eski alarmları kesin olarak iptal eder.
     */
    @JavascriptInterface
    public void syncAllData(String alarmsJson, String debtsJson, String installmentDebtsJson) {
        try {
            if (context == null) return;
            long now = System.currentTimeMillis();
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String frequency = prefs.getString(KEY_FREQUENCY, "2");
            long periodMs = getPeriodMillisByFrequency(frequency);
            long lastNotifTime = prefs.getLong(KEY_LAST_NOTIF, 0);

            Calendar todayStartCal = Calendar.getInstance();
            todayStartCal.set(Calendar.HOUR_OF_DAY, 0);
            todayStartCal.set(Calendar.MINUTE, 0);
            todayStartCal.set(Calendar.SECOND, 0);
            todayStartCal.set(Calendar.MILLISECOND, 0);
            long todayStart = todayStartCal.getTimeInMillis();

            Set<Integer> previousScheduledIds = readIntSetFromPrefs(prefs, KEY_SCHEDULED_AUTO_IDS);
            Set<Integer> newScheduledIds = new HashSet<>();
            Set<Integer> cancelledIds = new HashSet<>();
            Set<Integer> unpaidDebtIds = new HashSet<>();
            Set<Integer> unpaidInstIds = new HashSet<>();

            boolean isEnSync = isEnglish(context);
            boolean triggeredOverdueThisCycle = false;

            // 1. Normal Borçları Tara
            if (debtsJson != null && !debtsJson.trim().isEmpty()) {
                try {
                    JSONArray debts = new JSONArray(debtsJson);
                    for (int i = 0; i < debts.length(); i++) {
                        JSONObject debt = debts.getJSONObject(i);
                        int debtId = debt.optInt("id", i + 100);
                        boolean isPaid = debt.optBoolean("isPaid", false) ||
                                "odendi".equalsIgnoreCase(debt.optString("durum", "")) ||
                                "paid".equalsIgnoreCase(debt.optString("status", "")) ||
                                debt.optDouble("paid", 0) >= debt.optDouble("amount", 0);

                        if (isPaid) {
                            for (int dOff = 0; dOff <= 3; dOff++) {
                                cancelledIds.add(100000 + (debtId * 10) + dOff);
                            }
                            cancelledIds.add(200000 + debtId);
                            cancelledIds.add(500000 + debtId);
                            continue;
                        }

                        unpaidDebtIds.add(debtId);
                        String debtName = debt.optString("name", isEnSync ? "Debt Payment" : "Borç Ödemesi");
                        double remainingAmt = Math.max(0, debt.optDouble("amount", 0) - debt.optDouble("paid", 0));
                        String dueDateStr = debt.optString("dueDate", "");
                        long dueTime = parseDateToMillis(dueDateStr);
                        if (dueTime == 0) continue;

                        if (dueTime >= todayStart) {
                            for (int dayOffset = 3; dayOffset >= 0; dayOffset--) {
                                Calendar cal = Calendar.getInstance();
                                cal.setTimeInMillis(dueTime);
                                cal.add(Calendar.DAY_OF_YEAR, -dayOffset);
                                if (!isAllowedNotificationDay(context, cal)) continue;
                                cal.set(Calendar.HOUR_OF_DAY, 9);
                                cal.set(Calendar.MINUTE, 30);
                                cal.set(Calendar.SECOND, 0);
                                cal.set(Calendar.MILLISECOND, 0);

                                long triggerTime = cal.getTimeInMillis();
                                if (triggerTime > now) {
                                    int autoAlarmId = 100000 + (debtId * 10) + dayOffset;
                                    String alarmTitle = isEnSync
                                            ? (dayOffset == 0
                                                ? "🚨 Due Date Is Today! (" + debtName + ")"
                                                : "⏰ " + dayOffset + (dayOffset == 1 ? " Day Left! (" : " Days Left! (") + debtName + ")")
                                            : (dayOffset == 0
                                                ? "🚨 Son Ödeme Günü Bugün! (" + debtName + ")"
                                                : "⏰ Son " + dayOffset + " Gün Kaldı! (" + debtName + ")");
                                    String alarmMsg = isEnSync
                                            ? ("Payment for " + debtName + " is due soon. Amount: " + (int) remainingAmt + " TRY")
                                            : (debtName + " borcunuz için ödeme zamanı yaklaşıyor. Tutar: " + (int) remainingAmt + " TL");
                                    setDebtAlarmInternal(autoAlarmId, alarmTitle, triggerTime, alarmMsg, false, "debt", debtId);
                                    newScheduledIds.add(autoAlarmId);
                                }
                            }
                        } else {
                            if (lastNotifTime == 0 || (now - lastNotifTime) >= periodMs) {
                                int overdueAlarmId = 500000 + debtId;
                                String overdueTitle = isEnSync
                                        ? "⚠️ Overdue Payment: " + debtName
                                        : "⚠️ Vadesi Geçmiş Ödeme: " + debtName;
                                String overdueMsg = isEnSync
                                        ? ("Your " + debtName + " payment is overdue. Please check to avoid late fees.")
                                        : (debtName + " borcunuzun vadesi geçmiştir. Faiz veya ceza oluşmaması için kontrol edin.");
                                setDebtAlarmInternal(overdueAlarmId, overdueTitle, now + 15000L, overdueMsg, true, "debt", debtId);
                                newScheduledIds.add(overdueAlarmId);
                                triggeredOverdueThisCycle = true;
                            }
                        }
                    }
                } catch (Exception e) {
                    e.printStackTrace();
                }
            }

            // 2. Taksitli Borçları Tara
            if (installmentDebtsJson != null && !installmentDebtsJson.trim().isEmpty()) {
                try {
                    JSONArray installments = new JSONArray(installmentDebtsJson);
                    for (int i = 0; i < installments.length(); i++) {
                        JSONObject inst = installments.getJSONObject(i);
                        int instId = inst.optInt("id", i + 500);
                        int count = inst.optInt("installmentCount", 1);
                        int paidCount = inst.optInt("paidInstallmentCount", 0);
                        boolean isPaid = inst.optBoolean("isPaid", false) ||
                                "odendi".equalsIgnoreCase(inst.optString("durum", "")) ||
                                "paid".equalsIgnoreCase(inst.optString("status", "")) ||
                                paidCount >= count;

                        if (isPaid) {
                            for (int dOff = 0; dOff <= 3; dOff++) {
                                cancelledIds.add(300000 + (instId * 10) + dOff);
                            }
                            cancelledIds.add(700000 + instId);
                            cancelledIds.add(800000 + instId);
                            continue;
                        }

                        unpaidInstIds.add(instId);
                        String title = inst.optString("title", inst.optString("name", isEnSync ? "Installment" : "Taksit"));
                        double total = inst.optDouble("totalAmount", 0);
                        double perInst = count > 0 ? (total / count) : 0;
                        String firstDue = inst.optString("firstDueDate", "");
                        long baseDue = parseDateToMillis(firstDue);
                        if (baseDue == 0) continue;

                        Calendar nextDueCal = Calendar.getInstance();
                        nextDueCal.setTimeInMillis(baseDue);
                        nextDueCal.add(Calendar.MONTH, paidCount);
                        long currentInstallmentDue = nextDueCal.getTimeInMillis();

                        String fullTitle = isEnSync
                                ? (title + " (Installment " + (paidCount + 1) + "/" + count + ")")
                                : (title + " (" + (paidCount + 1) + "/" + count + ". Taksit)");

                        if (currentInstallmentDue >= todayStart) {
                            for (int dayOffset = 3; dayOffset >= 0; dayOffset--) {
                                Calendar cal = Calendar.getInstance();
                                cal.setTimeInMillis(currentInstallmentDue);
                                cal.add(Calendar.DAY_OF_YEAR, -dayOffset);
                                if (!isAllowedNotificationDay(context, cal)) continue;
                                cal.set(Calendar.HOUR_OF_DAY, 9);
                                cal.set(Calendar.MINUTE, 30);
                                cal.set(Calendar.SECOND, 0);
                                cal.set(Calendar.MILLISECOND, 0);

                                long triggerTime = cal.getTimeInMillis();
                                if (triggerTime > now) {
                                    int autoInstId = 300000 + (instId * 10) + dayOffset;
                                    String alarmTitle = isEnSync
                                            ? (dayOffset == 0
                                                ? "🚨 Installment Due Today! (" + fullTitle + ")"
                                                : "⏰ " + dayOffset + (dayOffset == 1 ? " Day Left for Installment! (" : " Days Left for Installment! (") + fullTitle + ")")
                                            : (dayOffset == 0
                                                ? "🚨 Taksit Günü Bugün! (" + fullTitle + ")"
                                                : "⏰ Taksite Son " + dayOffset + " Gün! (" + fullTitle + ")");
                                    String alarmMsg = isEnSync
                                            ? (fullTitle + " due date is approaching. Amount: " + (int) perInst + " TRY")
                                            : (fullTitle + " ödemesi için son gün yaklaştı. Tutar: " + (int) perInst + " TL");
                                    setDebtAlarmInternal(autoInstId, alarmTitle, triggerTime, alarmMsg, false, "installment", instId);
                                    newScheduledIds.add(autoInstId);
                                }
                            }
                        } else {
                            if (lastNotifTime == 0 || (now - lastNotifTime) >= periodMs) {
                                int overdueInstId = 700000 + instId;
                                String overdueTitle = isEnSync
                                        ? "⚠️ Overdue Installment: " + fullTitle
                                        : "⚠️ Geciken Taksit: " + fullTitle;
                                String overdueMsg = isEnSync
                                        ? ("Your " + fullTitle + " payment is overdue. Please check.")
                                        : (fullTitle + " taksit ödemenizin vadesi geçmiştir. Lütfen kontrol ediniz.");
                                setDebtAlarmInternal(overdueInstId, overdueTitle, now + 20000L, overdueMsg, true, "installment", instId);
                                newScheduledIds.add(overdueInstId);
                                triggeredOverdueThisCycle = true;
                            }
                        }
                    }
                } catch (Exception e) {
                    e.printStackTrace();
                }
            }

            // 3. Manuel ve Bağlantılı Alarmları Kur (ödenmiş borç/taksitle ilişkiliyse kurma)
            if (alarmsJson != null && !alarmsJson.trim().isEmpty()) {
                try {
                    JSONArray alarms = new JSONArray(alarmsJson);
                    for (int i = 0; i < alarms.length(); i++) {
                        JSONObject alarm = alarms.getJSONObject(i);
                        int id = alarm.optInt("id", i + 1);
                        String title = localizeAlarmTitle(
                                alarm.optString("title", isEnSync ? "Payment Reminder ⏰" : "Ödeme Hatırlatması ⏰"),
                                isEnSync
                        );
                        int linkedId = alarm.optInt("debtId", 0);
                        String itemType = alarm.optString("itemType", "");
                        boolean isInstAlarm = "installment".equals(itemType)
                                || (id >= 800000 && id < 900000)
                                || title.startsWith("Taksit Son Ödeme:")
                                || title.startsWith("Installment Due:");

                        if (linkedId > 0) {
                            if (isInstAlarm && !unpaidInstIds.contains(linkedId)) {
                                cancelledIds.add(id);
                                continue;
                            }
                            if (!isInstAlarm && (id >= 200000 && id < 300000 || title.startsWith("Borç Son Ödeme") || title.startsWith("Debt Due Date")) && !unpaidDebtIds.contains(linkedId)) {
                                cancelledIds.add(id);
                                continue;
                            }
                        }

                        long timestamp = alarm.optLong("timestamp", 0);
                        if (timestamp == 0 && alarm.has("date")) {
                            timestamp = parseDateToMillis(alarm.getString("date"));
                        }

                        if (timestamp > now) {
                            String kind = linkedId > 0
                                    ? (isInstAlarm ? "installment" : "debt")
                                    : "manual";
                            String manualMsg = isEnSync
                                    ? ("Upcoming payment: " + title)
                                    : ("Vadesi gelen ödemeniz: " + title);
                            setDebtAlarmInternal(id, title, timestamp, manualMsg, false, kind, linkedId > 0 ? linkedId : id);
                            newScheduledIds.add(id);
                        }
                    }
                } catch (Exception e) {
                    e.printStackTrace();
                }
            }

            // 4. Önemli ve Resmi/Dini Günler Alarmlarını Donanıma Kur
            scheduleSpecialDaysAlarms();

            // 5. Sabah 09:00 Genel Borç Raporu Alarmlarını Donanıma Kur (veya aktif borç yoksa iptal et)
            scheduleWeekdayMorningReportAlarmsInternal(debtsJson, installmentDebtsJson, newScheduledIds, cancelledIds);

            // 6. Artık aktif olmayan TÜM eski alarmları iptal et
            for (Integer oldId : previousScheduledIds) {
                if (oldId != null && !newScheduledIds.contains(oldId)) {
                    cancelDebtAlarm(oldId);
                }
            }
            for (Integer cId : cancelledIds) {
                if (cId != null && !newScheduledIds.contains(cId)) {
                    cancelDebtAlarm(cId);
                }
            }

            SharedPreferences.Editor editor = prefs.edit();
            editor.putString(KEY_SCHEDULED_AUTO_IDS, intSetToJson(newScheduledIds));
            editor.putString(KEY_UNPAID_DEBT_IDS, intSetToJson(unpaidDebtIds));
            editor.putString(KEY_UNPAID_INST_IDS, intSetToJson(unpaidInstIds));
            editor.putBoolean(KEY_HAS_SYNCED_DATA, true);
            if (triggeredOverdueThisCycle) {
                editor.putLong(KEY_LAST_NOTIF, now);
            }
            editor.apply();

        } catch (Throwable e) {
            e.printStackTrace();
        }
    }

    public void scheduleSpecialDaysAlarms() {
        try {
            if (context == null) return;
            Calendar nowCal = Calendar.getInstance();
            int currentYear = nowCal.get(Calendar.YEAR);
            int[] years = { currentYear, currentYear + 1 };

            boolean isEnSpecial = isEnglish(context);
            Object[][] specialDays = isEnSpecial
                ? new Object[][] {
                    { 10, 29, 700029, "Happy Republic Day! 🇹🇷", "As the Budget Pro family, we honor Gazi Mustafa Kemal Atatürk and his comrades on Republic Day!" },
                    { 11, 10, 700010, "November 10: Remembered with Love & Respect 🇹🇷", "We remember Gazi Mustafa Kemal Atatürk, founder of the Republic, with respect, gratitude, and eternal longing." },
                    { 8, 30, 700030, "Happy August 30 Victory Day! 🇹🇷", "On the anniversary of the Great Victory, we remember Gazi Mustafa Kemal Atatürk and all heroes with gratitude." },
                    { 4, 23, 700023, "Happy April 23 Children's Day! 🇹🇷", "Celebrating all children, the promise of our future, on National Sovereignty and Children's Day." },
                    { 5, 19, 700019, "Happy May 19 Youth & Sports Day! 🇹🇷", "Celebrating all youth on May 19 Commemoration of Atatürk, Youth and Sports Day." },
                    { 7, 15, 700015, "July 15 Democracy & National Unity Day 🇹🇷", "We remember all martyrs with mercy and our veterans with gratitude." },
                    { 1, 1, 700001, "Happy New Year! Wishing You Health & Prosperity 🎊", "May the new year bring health, happiness, and financial success to you and your loved ones." },
                    { 5, 1, 700005, "Happy May 1 Labor & Solidarity Day! 🛠️", "Celebrating all workers on Labor and Solidarity Day." }
                }
                : new Object[][] {
                    { 10, 29, 700029, "29 Ekim Cumhuriyet Bayramınız Kutlu Olsun! 🇹🇷", "Bütçem Pro ailesi olarak Cumhuriyetimizin kurucusu Gazi Mustafa Kemal Atatürk'ü ve silah arkadaşlarını minnetle anıyoruz. Cumhuriyetimizin 103. yılı kutlu olsun!" },
                    { 11, 10, 700010, "10 Kasım: Sevgi, Saygı ve Özlemle Anıyoruz 🇹🇷", "Cumhuriyetimizin kurucusu Ulu Önder Gazi Mustafa Kemal Atatürk'ü saygı, minnet ve sonsuz özlemle anıyoruz." },
                    { 8, 30, 700030, "30 Ağustos Zafer Bayramınız Kutlu Olsun! 🇹🇷", "Büyük Zafer'in yıl dönümünde Gazi Mustafa Kemal Atatürk ve silah arkadaşlarını, aziz şehitlerimizi saygı ve rahmetle anıyoruz." },
                    { 4, 23, 700023, "23 Nisan Ulusal Egemenlik ve Çocuk Bayramı Kutlu Olsun! 🇹🇷", "Geleceğimizin teminatı tüm çocuklarımızın ve milletimizin bayramını kutluyor; Atatürk'ü minnetle anıyoruz." },
                    { 5, 19, 700019, "19 Mayıs Atatürk'ü Anma, Gençlik ve Spor Bayramı Kutlu Olsun! 🇹🇷", "Milli mücadelenin başladığı bu anlamlı günde tüm gençlerimizin bayramını kutluyoruz." },
                    { 7, 15, 700015, "15 Temmuz Demokrasi ve Milli Birlik Günü 🇹🇷", "Vatanımız uğruna can veren tüm aziz şehitlerimizi rahmet ve minnetle anıyoruz." },
                    { 1, 1, 700001, "Mutlu Yıllar! Sağlık, Huzur ve Bereket Dolu Bir Yıl Dileriz 🎊", "Yeni yılın size ve sevdiklerinize sağlık, mutluluk ve finansal başarılar getirmesini dileriz." },
                    { 5, 1, 700005, "1 Mayıs Emek ve Dayanışma Günü Kutlu Olsun! 🛠️", "Alın teriyle çalışan tüm emekçilerimizin 1 Mayıs Emek ve Dayanışma Günü kutlu olsun." }
                };

            for (int y : years) {
                for (Object[] sd : specialDays) {
                    int month = (Integer) sd[0];
                    int day = (Integer) sd[1];
                    int baseId = (Integer) sd[2];
                    String title = (String) sd[3];
                    String msg = (String) sd[4];

                    Calendar targetCal = Calendar.getInstance();
                    targetCal.set(y, month - 1, day, 9, 0, 0);
                    targetCal.set(Calendar.MILLISECOND, 0);

                    long targetMs = targetCal.getTimeInMillis();
                    if (targetMs > nowCal.getTimeInMillis()) {
                        int uniqueId = baseId + ((y % 100) * 1000);
                        setDebtAlarmInternal(uniqueId, title, targetMs, msg, false, "special", uniqueId);
                    }
                }
            }
        } catch (Throwable t) {
            t.printStackTrace();
        }
    }

    @JavascriptInterface
    public void showToast(String message) {
        Toast.makeText(context, message, Toast.LENGTH_SHORT).show();
    }

    public static class AlarmReceiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context context, Intent intent) {
            PowerManager powerManager = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
            PowerManager.WakeLock wakeLock = null;
            try {
                if (powerManager != null) {
                    wakeLock = powerManager.newWakeLock(
                            PowerManager.PARTIAL_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP,
                            "ButcemPro:AlarmWakeLock"
                    );
                    wakeLock.acquire(10 * 1000L);
                }

                int id = intent.getIntExtra("id", 1);
                String title = intent.getStringExtra("title");
                String message = intent.getStringExtra("message");
                boolean isSilent = intent.getBooleanExtra("silent", false);
                String alarmKind = intent.getStringExtra("alarmKind");
                int itemId = intent.getIntExtra("itemId", -1);

                SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                if (prefs.getBoolean(KEY_HAS_SYNCED_DATA, false)) {
                    Set<Integer> unpaidDebtIds = readIntSetFromPrefs(prefs, KEY_UNPAID_DEBT_IDS);
                    Set<Integer> unpaidInstIds = readIntSetFromPrefs(prefs, KEY_UNPAID_INST_IDS);

                    boolean isDebtAlarm = "debt".equals(alarmKind)
                            || (alarmKind == null && ((id >= 100000 && id < 200000) || (id >= 500000 && id < 600000)));
                    boolean isInstAlarm = "installment".equals(alarmKind)
                            || (alarmKind == null && (id >= 300000 && id < 400000));
                    boolean isMorningAlarm = "morning".equals(alarmKind)
                            || (id >= 888000 && id < 890000);

                    if (isDebtAlarm) {
                        int resolvedDebtId = itemId > 0
                                ? itemId
                                : (id >= 500000 ? id - 500000 : (id - 100000) / 10);
                        if (!unpaidDebtIds.contains(resolvedDebtId)) {
                            return;
                        }
                    } else if (isInstAlarm) {
                        int resolvedInstId = itemId > 0
                                ? itemId
                                : (id - 300000) / 10;
                        if (!unpaidInstIds.contains(resolvedInstId)) {
                            return;
                        }
                    } else if (isMorningAlarm && unpaidDebtIds.isEmpty() && unpaidInstIds.isEmpty()) {
                        return;
                    }
                }

                if ((id >= 888000 && id < 890000) || (id >= 100000 && id < 700000)) {
                    Calendar checkCal = Calendar.getInstance();
                    if (!isAllowedNotificationDay(context, checkCal)) {
                        return;
                    }
                }

                boolean isEnRx = isEnglish(context);
                if (title == null) {
                    title = isEnRx ? "Budget Pro Payment Reminder ⏰" : "Bütçem Pro Ödeme Hatırlatması ⏰";
                } else {
                    title = localizeAlarmTitle(title, isEnRx);
                }
                if (message == null) {
                    message = isEnRx
                            ? "You have an upcoming debt or scheduled alarm!"
                            : "Vadesi gelen borcunuz veya alarmınız bulunmaktadır!";
                }

                NotificationManager notificationManager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
                if (notificationManager == null) return;

                Intent mainIntent = new Intent(context, MainActivity.class);
                mainIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                int flags = PendingIntent.FLAG_UPDATE_CURRENT;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    flags |= PendingIntent.FLAG_IMMUTABLE;
                }
                PendingIntent pendingIntent = PendingIntent.getActivity(context, id, mainIntent, flags);

                String channelToUse = isSilent ? SILENT_CHANNEL_ID : CHANNEL_ID;

                int smallIconRes = 0;
                try {
                    smallIconRes = context.getResources().getIdentifier("ic_stat_notify", "drawable", context.getPackageName());
                } catch (Exception ignored) {}
                if (smallIconRes == 0) {
                    smallIconRes = context.getApplicationInfo().icon;
                }
                if (smallIconRes == 0) {
                    smallIconRes = android.R.drawable.ic_lock_idle_alarm;
                }

                Bitmap largeIcon = getNotificationLargeIcon(context, title, message);

                NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelToUse)
                        .setSmallIcon(smallIconRes)
                        .setColor(0xFF10B981)
                        .setContentTitle(title)
                        .setContentText(message)
                        .setStyle(new NotificationCompat.BigTextStyle().bigText(message))
                        .setAutoCancel(true)
                        .setContentIntent(pendingIntent);

                if (largeIcon != null) {
                    builder.setLargeIcon(largeIcon);
                }

                if (isSilent) {
                    builder.setPriority(NotificationCompat.PRIORITY_DEFAULT)
                            .setSilent(true)
                            .setVibrate(null);
                } else {
                    builder.setPriority(NotificationCompat.PRIORITY_MAX)
                            .setCategory(NotificationCompat.CATEGORY_ALARM)
                            .setDefaults(NotificationCompat.DEFAULT_ALL);
                }

                notificationManager.notify(id, builder.build());
            } catch (Exception e) {
                e.printStackTrace();
            } finally {
                if (wakeLock != null && wakeLock.isHeld()) {
                    try {
                        wakeLock.release();
                    } catch (Exception ignored) {}
                }
            }
        }
    }
}
