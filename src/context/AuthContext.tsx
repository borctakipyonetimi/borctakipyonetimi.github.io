/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Bütçem Pro - Centralized Auth, Role & AdMob Visibility Context (AuthContext / UserState)
 * 
 * Kurallar:
 * 1. Kayıt Olmadan Devam Edenler (Guest / Anonymous):
 *    - Pro özelliklerin tamamı kilitli / kapalıdır (hasProAccess = false).
 *    - Ücretsiz deneme hakkı KESİNLİKLE tanımlanmaz (isTrialActive = false, trialEndDate = null).
 *    - Banner ve geçiş (interstitial) reklamlarının tamamı bu kullanıcılara ZORUNLU olarak gösterilir (shouldShowAds = true).
 * 
 * 2. Kayıt Olup Giriş Yapanlar (Register / Login):
 *    - Yeni kayıt olan kullanıcıya 7 günlük ücretsiz Pro deneme süresi (trialEndDate = now + 7 days) otomatik tanımlanır.
 *    - 7 günlük deneme süresi aktif olduğu sürece Pro özellikler açık olmalı (hasProAccess = true) VE
 *      alt banner dahil hiç bir reklam gösterilmemelidir (shouldShowAds = false).
 *    - 7 günlük deneme süresi bittiğinde reklamlar tekrar aktif olur (shouldShowAds = true) ve Pro özellikler kilitlenir (hasProAccess = false).
 * 
 * 3. Premium Aboneler:
 *    - Pro özellikler tam açık olmalı (hasProAccess = true).
 *    - Hiçbir sayfada veya alt kısımda hiçbir reklam (Banner, Interstitial vb.) gösterilmemelidir:
 *      if (isPremium || isTrialActive) return null;
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { onAuthStateChanged, User, signOut } from "firebase/auth";
import { auth, firestore, doc, getDoc, setDoc } from "../utils/firebase";
import {
  showNativeInterstitialAd,
  hideNativeBannerAd
} from "../utils/rewardedAdService";
import {
  GEMINI_KEY_UPDATED_EVENT,
  purgeLegacyUnscopedGeminiKeys,
  syncGeminiApiKeyWithFirestore
} from "../utils/geminiKeyStorage";

export const TRIAL_DURATION_DAYS = 7;
export const TRIAL_DURATION_MS = TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000;

export interface AuthUserState {
  user: User | null;
  currentUser: string | null; // e-posta veya misafir etiketi
  isLoggedIn: boolean;        // Kayıtlı/oturum açmış kullanıcı
  isGuest: boolean;           // Misafir / anonim kullanıcı
  isPremium: boolean;         // Ücretli Premium abone veya süper yönetici
  isTrialActive: boolean;     // 7 günlük deneme süresi aktif mi?
  isTrialExpired: boolean;    // Deneme süresi doldu mu?
  trialDaysRemaining: number; // Kalan deneme gün sayısı (0-7)
  trialStartDate: string | null;
  trialEndDate: string | null;
  hasUsedTrial: boolean;

  // Master Access & Ad Controls
  hasProAccess: boolean;      // Pro özelliklerin kilidi açık mı? (isPremium || isTrialActive)
  shouldShowAds: boolean;     // Reklamlar gösterilmeli mi? (!isPremium && !isTrialActive)
  
  // Actions
  loginAsGuest: () => Promise<void>;
  registerWith7DayTrial: (email: string, uid?: string) => Promise<{ trialStartDate: string; trialEndDate: string }>;
  registerWith8DayTrial: (email: string, uid?: string) => Promise<{ trialStartDate: string; trialEndDate: string }>;
  loginUser: (email: string, meta?: { isPremium?: boolean; isGuest?: boolean; createdAt?: string; trialEndDate?: string }) => void;
  logout: () => Promise<void>;
  setPremium: (status: boolean) => void;
  refreshAuthState: () => void;
  triggerInterstitialAdIfRequired: () => Promise<boolean>;
}

const AuthContext = createContext<AuthUserState | undefined>(undefined);

const isRegisteredEmailAddress = (email?: string | null): boolean => {
  const clean = (email || "").trim().toLowerCase();
  return Boolean(clean && clean.includes("@") && clean !== "misafir@butcempro.app");
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [currentUser, setCurrentUser] = useState<string | null>(() => {
    return localStorage.getItem("currentUser") || null;
  });

  const [isGuest, setIsGuest] = useState<boolean>(() => {
    const storedEmail = localStorage.getItem("currentUser");
    const isRealEmail =
      isRegisteredEmailAddress(storedEmail) &&
      localStorage.getItem("userLoggedIn") === "true" &&
      !auth.currentUser?.isAnonymous;
    if (isRealEmail) {
      if (localStorage.getItem("is_guest") === "true") {
        try {
          localStorage.setItem("is_guest", "false");
        } catch {}
      }
      return false;
    }
    return localStorage.getItem("is_guest") === "true";
  });

  const [isPremium, setIsPremium] = useState<boolean>(() => {
    const storedEmail = localStorage.getItem("currentUser");
    const isSuper = (storedEmail || "").toLowerCase().trim() === "info.borcodemetakip@gmail.com";
    if (isSuper) return true;
    const isPrem = localStorage.getItem("is_premium") === "true";
    const pSource = localStorage.getItem("premium_source");
    const isRealEmail = isRegisteredEmailAddress(storedEmail) && localStorage.getItem("userLoggedIn") === "true";
    const isG = !isRealEmail && localStorage.getItem("is_guest") === "true";
    return isPrem && pSource !== "trial" && !isG;
  });

  const [trialStartDate, setTrialStartDate] = useState<string | null>(() => {
    const isRealEmail = isRegisteredEmailAddress(localStorage.getItem("currentUser")) && localStorage.getItem("userLoggedIn") === "true";
    if (!isRealEmail && localStorage.getItem("is_guest") === "true") return null;
    if (localStorage.getItem("has_used_trial") !== "true" && localStorage.getItem("premium_source") !== "trial") return null;
    return localStorage.getItem("trial_start_date") || null;
  });

  const [trialEndDate, setTrialEndDate] = useState<string | null>(() => {
    const isRealEmail = isRegisteredEmailAddress(localStorage.getItem("currentUser")) && localStorage.getItem("userLoggedIn") === "true";
    if (!isRealEmail && localStorage.getItem("is_guest") === "true") return null;
    if (localStorage.getItem("has_used_trial") !== "true" && localStorage.getItem("premium_source") !== "trial") return null;
    const storedEnd = localStorage.getItem("trial_end_date");
    if (storedEnd) return storedEnd;
    const startStr = localStorage.getItem("trial_start_date");
    if (startStr) {
      const startMs = new Date(startStr).getTime();
      if (!isNaN(startMs)) return new Date(startMs + TRIAL_DURATION_MS).toISOString();
    }
    return null;
  });

  const [hasUsedTrial, setHasUsedTrial] = useState<boolean>(() => {
    return localStorage.getItem("has_used_trial") === "true";
  });

  // Calculate dynamic trial state strictly according to the 7-day rule (persisted across reloads)
  const calculateTrialStatus = useCallback((endStr: string | null, guestFlag: boolean, premFlag: boolean, usedTrialFlag: boolean) => {
    // KURAL 3: Premium abonelerin denemeye ihtiyacı yoktur, zaten tam açıktır
    if (premFlag) {
      return { isTrialActive: false, isTrialExpired: false, daysRemaining: 0 };
    }

    if (guestFlag) {
      return { isTrialActive: false, isTrialExpired: false, daysRemaining: 0 };
    }

    const activated =
      usedTrialFlag ||
      localStorage.getItem("has_used_trial") === "true" ||
      localStorage.getItem("premium_source") === "trial";
    if (!activated) {
      return { isTrialActive: false, isTrialExpired: false, daysRemaining: 0 };
    }

    let resolvedEndStr = endStr || localStorage.getItem("trial_end_date");
    if (!resolvedEndStr) {
      const startStr = localStorage.getItem("trial_start_date");
      if (startStr) {
        const startMs = new Date(startStr).getTime();
        if (!isNaN(startMs)) {
          resolvedEndStr = new Date(startMs + TRIAL_DURATION_MS).toISOString();
        }
      }
    }

    if (!resolvedEndStr) {
      return { isTrialActive: false, isTrialExpired: false, daysRemaining: 0 };
    }

    const endMs = new Date(resolvedEndStr).getTime();
    if (isNaN(endMs)) {
      return { isTrialActive: false, isTrialExpired: false, daysRemaining: 0 };
    }

    const nowMs = Date.now();
    const diffMs = endMs - nowMs;

    if (diffMs > 0) {
      // 7 günlük deneme süresi aktif
      const daysLeft = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
      return { isTrialActive: true, isTrialExpired: false, daysRemaining: Math.min(TRIAL_DURATION_DAYS, daysLeft) };
    } else {
      // 7 günlük deneme süresi doldu!
      return { isTrialActive: false, isTrialExpired: true, daysRemaining: 0 };
    }
  }, []);

  const trialStatus = useMemo(() => {
    return calculateTrialStatus(trialEndDate, isGuest, isPremium, hasUsedTrial);
  }, [calculateTrialStatus, trialEndDate, isGuest, isPremium, hasUsedTrial]);

  const isTrialActive = trialStatus.isTrialActive;
  const isTrialExpired = trialStatus.isTrialExpired;
  const trialDaysRemaining = trialStatus.daysRemaining;

  // Master Access Check:
  // Pro özellikler SADECE Premium abonelere VEYA 7 günlük deneme süresi aktif olan kayıtlı kullanıcılara açıktır.
  // Misafirlere ve denemesi dolanlara kesinlikle KAPALIDIR.
  const hasProAccess = Boolean(isPremium || isTrialActive);

  // Master Ad Visibility Check:
  // KURAL 1: Misafirlere banner ve geçiş reklamlarının tamamı ZORUNLU olarak gösterilir.
  // KURAL 2: 7 günlük deneme aktif olduğu sürece HİÇBİR reklam gösterilmez. Süre dolunca tekrar zorunlu aktif olur.
  // KURAL 3: Premium abonelere HİÇBİR sayfada veya alt kısımda reklam gösterilmez: (if (isPremium || isTrialActive) return null;)
  const shouldShowAds = Boolean(!isPremium && !isTrialActive);

  // Sync state to LocalStorage and trigger system-wide events
  const syncToStorageAndDispatch = useCallback((updates: {
    isPremiumVal?: boolean;
    isGuestVal?: boolean;
    isTrialActiveVal?: boolean;
    trialEndDateVal?: string | null;
    trialStartDateVal?: string | null;
    hasUsedTrialVal?: boolean;
    currentUserVal?: string | null;
  }) => {
    try {
      if (updates.isPremiumVal !== undefined) {
        localStorage.setItem("is_premium", updates.isPremiumVal ? "true" : "false");
      }
      if (updates.isGuestVal !== undefined) {
        localStorage.setItem("is_guest", updates.isGuestVal ? "true" : "false");
      }
      if (updates.isTrialActiveVal !== undefined) {
        localStorage.setItem("is_trial_active", updates.isTrialActiveVal ? "true" : "false");
      }
      if (updates.trialEndDateVal !== undefined) {
        if (updates.trialEndDateVal) {
          localStorage.setItem("trial_end_date", updates.trialEndDateVal);
        } else {
          localStorage.removeItem("trial_end_date");
        }
      }
      if (updates.trialStartDateVal !== undefined) {
        if (updates.trialStartDateVal) {
          localStorage.setItem("trial_start_date", updates.trialStartDateVal);
        } else {
          localStorage.removeItem("trial_start_date");
        }
      }
      if (updates.hasUsedTrialVal !== undefined) {
        localStorage.setItem("has_used_trial", updates.hasUsedTrialVal ? "true" : "false");
      }
      if (updates.currentUserVal !== undefined) {
        if (updates.currentUserVal) {
          localStorage.setItem("currentUser", updates.currentUserVal);
        } else {
          localStorage.removeItem("currentUser");
        }
      }

      // Dispatch custom event for immediate reactive re-renders across all components
      window.dispatchEvent(new CustomEvent("premium_status_changed", {
        detail: {
          isPremium: updates.isPremiumVal ?? isPremium,
          isTrialActive: updates.isTrialActiveVal ?? isTrialActive,
          hasProAccess: (updates.isPremiumVal ?? isPremium) || (updates.isTrialActiveVal ?? isTrialActive),
          shouldShowAds: !((updates.isPremiumVal ?? isPremium) || (updates.isTrialActiveVal ?? isTrialActive))
        }
      }));
    } catch (e) {
      console.warn("[AuthContext] syncToStorage error:", e);
    }
  }, [isPremium, isTrialActive]);

  // Synchronize with Native AdMob Banner & Feeds: Destroy/Hide if hasProAccess, notify bottom-dock to show if shouldShowAds
  useEffect(() => {
    if (!shouldShowAds) {
      hideNativeBannerAd().catch(() => {});
    } else if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("admob_native_banner_sync", { detail: { action: "restore" } }));
    }
  }, [shouldShowAds]);

  // KURAL 1: Misafir Olarak Devam Et (Guest / Anonymous)
  const loginAsGuest = useCallback(async () => {
    purgeLegacyUnscopedGeminiKeys();
    setIsGuest(true);
    setCurrentUser(null);
    setIsPremium(false);
    setTrialEndDate(null);
    setTrialStartDate(null);

    syncToStorageAndDispatch({
      isPremiumVal: false,
      isGuestVal: true,
      isTrialActiveVal: false,
      trialEndDateVal: null,
      trialStartDateVal: null,
      currentUserVal: null
    });

    try {
      localStorage.setItem("userLoggedIn", "false");
      localStorage.setItem("hasCompletedOnboarding", "true");
      localStorage.removeItem("premium_source");
      localStorage.removeItem("user_profile_name");
      localStorage.removeItem("user_profile_avatar");
    } catch (_) {}

    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
    }
  }, [syncToStorageAndDispatch]);

  // KURAL 2: Kayıt Olan Yeni Kullanıcıya 7 Günlük Ücretsiz Pro Deneme Süresi Otomatik Tanımlanır
  const registerWith7DayTrial = useCallback(async (email: string, uid?: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const now = new Date();
    const nowMs = now.getTime();
    const startIso = now.toISOString();
    // trialEndDate = now + 7 days (KESİN 7 GÜN)
    const endIso = new Date(nowMs + TRIAL_DURATION_MS).toISOString();

    setCurrentUser(cleanEmail);
    setIsGuest(false);
    setIsPremium(false);
    setTrialStartDate(startIso);
    setTrialEndDate(endIso);
    setHasUsedTrial(true);

    syncToStorageAndDispatch({
      isPremiumVal: false,
      isGuestVal: false,
      isTrialActiveVal: true,
      trialEndDateVal: endIso,
      trialStartDateVal: startIso,
      hasUsedTrialVal: true,
      currentUserVal: cleanEmail
    });

    try {
      localStorage.setItem("userLoggedIn", "true");
      localStorage.setItem("hasCompletedOnboarding", "true");
      localStorage.setItem("premium_source", "trial");
      localStorage.setItem("user_created_at", startIso);
    } catch (_) {}

    // Cloud Firestore ve RTDB'ye 7 günlük denemeyi kaydet
    const targetUid = uid || auth.currentUser?.uid;
    if (targetUid) {
      const trialPayload = {
        uid: targetUid,
        email: cleanEmail,
        isGuest: false,
        isPremium: false,
        trialStartDate: startIso,
        trialEndDate: endIso,
        hasUsedTrial: true,
        isTrialActive: true,
        trialDaysRemaining: TRIAL_DURATION_DAYS,
        createdAt: startIso,
        updatedAt: startIso
      };

      try {
        await setDoc(doc(firestore, "users", targetUid), trialPayload, { merge: true });
        if (cleanEmail.includes("@")) {
          const emailDocId = "email_" + cleanEmail.replace(/[^a-zA-Z0-9_]/g, "_");
          await setDoc(doc(firestore, "users", emailDocId), trialPayload, { merge: true }).catch(() => {});
        }
      } catch (err) {
        console.warn("[AuthContext] Firestore trial provision uyarısı:", err);
      }
      syncGeminiApiKeyWithFirestore(targetUid, null, cleanEmail).catch(() => {});
    } else if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
    }

    return { trialStartDate: startIso, trialEndDate: endIso };
  }, [syncToStorageAndDispatch]);

  // Geriye dönük uyumluluk için alias
  const registerWith8DayTrial = registerWith7DayTrial;

  // Giriş Yapma (Login) Mantığı
  const loginUser = useCallback((
    email: string,
    meta?: {
      isPremium?: boolean;
      isGuest?: boolean;
      createdAt?: string;
      trialEndDate?: string;
    }
  ) => {
    purgeLegacyUnscopedGeminiKeys();
    const cleanEmail = email.trim().toLowerCase();
    const isSuper = cleanEmail === "info.borcodemetakip@gmail.com";
    const prem = isSuper || (meta?.isPremium === true);

    setCurrentUser(cleanEmail);
    setIsGuest(false);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
    }

    if (prem) {
      setIsPremium(true);
      setTrialEndDate(null);
      hideNativeBannerAd().catch(() => {});
      syncToStorageAndDispatch({
        isPremiumVal: true,
        isGuestVal: false,
        isTrialActiveVal: false,
        trialEndDateVal: null,
        currentUserVal: cleanEmail
      });
      try {
        localStorage.setItem("userLoggedIn", "true");
        localStorage.setItem("premium_source", "login");
      } catch (_) {}
      return;
    }

    // Normal kayıtlı kullanıcı girişi: Sadece 1 video izlenerek 7 gün başlatılmışsa deneme kontrolü yap
    const usedTrial = localStorage.getItem("has_used_trial") === "true";
    const nowMs = Date.now();
    const effectiveEndStr = meta?.trialEndDate || localStorage.getItem("trial_end_date");

    if (!effectiveEndStr || (!usedTrial && !meta?.trialEndDate)) {
      setTrialStartDate(null);
      setTrialEndDate(null);
      setIsPremium(false);
      setHasUsedTrial(false);
      syncToStorageAndDispatch({
        isPremiumVal: false,
        isGuestVal: false,
        isTrialActiveVal: false,
        trialEndDateVal: null,
        trialStartDateVal: null,
        hasUsedTrialVal: false,
        currentUserVal: cleanEmail
      });
      try {
        localStorage.setItem("userLoggedIn", "true");
        localStorage.removeItem("premium_source");
      } catch (_) {}
      return;
    }

    const endMs = new Date(effectiveEndStr).getTime();
    const isExpired = !isNaN(endMs) && nowMs >= endMs;

    setTrialEndDate(effectiveEndStr);
    setIsPremium(false);
    setHasUsedTrial(true);

    if (isExpired) {
      syncToStorageAndDispatch({
        isPremiumVal: false,
        isGuestVal: false,
        isTrialActiveVal: false,
        trialEndDateVal: effectiveEndStr,
        hasUsedTrialVal: true,
        currentUserVal: cleanEmail
      });
      try {
        localStorage.setItem("userLoggedIn", "true");
        localStorage.removeItem("premium_source");
      } catch (_) {}
    } else {
      syncToStorageAndDispatch({
        isPremiumVal: false,
        isGuestVal: false,
        isTrialActiveVal: true,
        trialEndDateVal: effectiveEndStr,
        hasUsedTrialVal: true,
        currentUserVal: cleanEmail
      });
      try {
        localStorage.setItem("userLoggedIn", "true");
        localStorage.setItem("premium_source", "trial");
      } catch (_) {}
    }
  }, [syncToStorageAndDispatch]);

  // Çıkış Yapma (Logout)
  const logout = useCallback(async () => {
    purgeLegacyUnscopedGeminiKeys();
    try {
      await signOut(auth);
    } catch (_) {}

    setCurrentUser(null);
    setUser(null);
    setIsGuest(true);
    setIsPremium(false);
    setTrialEndDate(null);
    setTrialStartDate(null);

    syncToStorageAndDispatch({
      isPremiumVal: false,
      isGuestVal: true,
      isTrialActiveVal: false,
      trialEndDateVal: null,
      trialStartDateVal: null,
      currentUserVal: null
    });

    try {
      localStorage.setItem("userLoggedIn", "false");
      localStorage.removeItem("premium_source");
      localStorage.removeItem("user_profile_name");
      localStorage.removeItem("user_profile_avatar");
    } catch (_) {}

    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
      window.dispatchEvent(new Event("auth_state_changed"));
    }
  }, [syncToStorageAndDispatch]);

  const setPremium = useCallback((status: boolean) => {
    setIsPremium(status);
    syncToStorageAndDispatch({
      isPremiumVal: status,
      isGuestVal: status ? false : undefined,
      isTrialActiveVal: status ? false : undefined
    });
  }, [syncToStorageAndDispatch]);

  // Geçiş Reklamı Tetikleme: Sadece Pro olmayan (Guest veya Denemesi bitmiş) kullanıcılara gösterilir
  const triggerInterstitialAdIfRequired = useCallback(async (): Promise<boolean> => {
    // KURAL 3: if (isPremium || isTrialActive) return null / don't show
    if (isPremium || isTrialActive || !shouldShowAds) {
      return false;
    }

    try {
      const res = await showNativeInterstitialAd();
      return Boolean(res.success);
    } catch (err) {
      console.warn("[AuthContext] Interstitial ad trigger error:", err);
      return false;
    }
  }, [isPremium, isTrialActive, shouldShowAds]);

  const refreshAuthState = useCallback(() => {
    const storedEmail = localStorage.getItem("currentUser");
    const isSuper = (storedEmail || "").toLowerCase().trim() === "info.borcodemetakip@gmail.com";
    if (isSuper) {
      setIsPremium(true);
      setIsGuest(false);
      return;
    }
    const isRealEmail =
      isRegisteredEmailAddress(storedEmail) &&
      localStorage.getItem("userLoggedIn") === "true" &&
      !auth.currentUser?.isAnonymous;
    if (isRealEmail && localStorage.getItem("is_guest") === "true") {
      try {
        localStorage.setItem("is_guest", "false");
      } catch {}
    }
    const prem = localStorage.getItem("is_premium") === "true";
    const pSource = localStorage.getItem("premium_source");
    const guest = isRealEmail ? false : localStorage.getItem("is_guest") === "true";
    setIsPremium(prem && pSource !== "trial" && !guest);
    setIsGuest(guest);
    setTrialEndDate(localStorage.getItem("trial_end_date"));
    setTrialStartDate(localStorage.getItem("trial_start_date") || localStorage.getItem("user_created_at"));
    setHasUsedTrial(localStorage.getItem("has_used_trial") === "true");
    setCurrentUser(storedEmail);
  }, []);

  // Listen to window custom events and storage changes
  useEffect(() => {
    window.addEventListener("premium_status_changed", refreshAuthState);
    window.addEventListener("trial_status_changed", refreshAuthState);
    window.addEventListener("auth_state_changed", refreshAuthState);
    window.addEventListener("storage", refreshAuthState);
    return () => {
      window.removeEventListener("premium_status_changed", refreshAuthState);
      window.removeEventListener("trial_status_changed", refreshAuthState);
      window.removeEventListener("auth_state_changed", refreshAuthState);
      window.removeEventListener("storage", refreshAuthState);
    };
  }, [refreshAuthState]);

  // Listen to Firebase Auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (fbUser && fbUser.email && !fbUser.isAnonymous) {
        const cleanEmail = fbUser.email.trim().toLowerCase();
        setCurrentUser(cleanEmail);
        setIsGuest(false);
        try {
          localStorage.setItem("is_guest", "false");
        } catch {}

        if (cleanEmail === "info.borcodemetakip@gmail.com") {
          setIsPremium(true);
          setIsGuest(false);
          syncGeminiApiKeyWithFirestore(fbUser.uid, null, cleanEmail).catch(() => {});
          return;
        }

        // Query Firestore for user status
        try {
          const snap = await getDoc(doc(firestore, "users", fbUser.uid));
          if (snap.exists()) {
            const data = snap.data();
            syncGeminiApiKeyWithFirestore(fbUser.uid, data, cleanEmail).catch(() => {});
            if (data?.isPremium === true && data?.isGuest !== true) {
              setIsPremium(true);
              setIsGuest(false);
              return;
            }

            // Check trial
            const resolvedStart = data?.trialStartDate || null;
            let resolvedEnd = data?.trialEndDate || null;
            if (!resolvedEnd && resolvedStart && data?.hasUsedTrial === true) {
              const sMs = new Date(resolvedStart).getTime();
              if (!isNaN(sMs)) {
                resolvedEnd = new Date(sMs + TRIAL_DURATION_MS).toISOString();
              }
            }
            if (data?.hasUsedTrial === true || resolvedEnd) {
              setHasUsedTrial(true);
              if (resolvedStart) {
                setTrialStartDate(resolvedStart);
                localStorage.setItem("trial_start_date", resolvedStart);
              }
              if (resolvedEnd) {
                setTrialEndDate(resolvedEnd);
                const endMs = new Date(resolvedEnd).getTime();
                const active = !isNaN(endMs) && Date.now() < endMs;
                localStorage.setItem("has_used_trial", "true");
                localStorage.setItem("is_trial_active", active ? "true" : "false");
                localStorage.setItem("trial_end_date", resolvedEnd);
                if (active) {
                  localStorage.setItem("premium_source", "trial");
                } else {
                  localStorage.removeItem("premium_source");
                }
                window.dispatchEvent(new CustomEvent("trial_status_changed"));
              }
            }
          } else {
            syncGeminiApiKeyWithFirestore(fbUser.uid, null, cleanEmail).catch(() => {});
          }
        } catch (e) {
          console.warn("[AuthContext] Firebase auth sync error:", e);
        }
      } else if (typeof window !== "undefined") {
        window.dispatchEvent(new Event(GEMINI_KEY_UPDATED_EVENT));
      }
    });

    return () => unsubscribe();
  }, []);

  const value: AuthUserState = {
    user,
    currentUser,
    isLoggedIn: Boolean(currentUser && !isGuest),
    isGuest,
    isPremium,
    isTrialActive,
    isTrialExpired,
    trialDaysRemaining,
    trialStartDate,
    trialEndDate,
    hasUsedTrial,
    hasProAccess,
    shouldShowAds,
    loginAsGuest,
    registerWith7DayTrial,
    registerWith8DayTrial,
    loginUser,
    logout,
    setPremium,
    refreshAuthState,
    triggerInterstitialAdIfRequired
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthUserState => {
  const context = useContext(AuthContext);
  if (!context) {
  // Fail-safe default object reading directly from localStorage if called outside AuthProvider
    const storedEmail = localStorage.getItem("currentUser");
    const isSuper = (storedEmail || "").toLowerCase().trim() === "info.borcodemetakip@gmail.com";
    const isRealEmail = Boolean(
      storedEmail &&
      storedEmail.includes("@") &&
      storedEmail.trim().toLowerCase() !== "misafir@butcempro.app" &&
      localStorage.getItem("userLoggedIn") === "true"
    );
    const isGuestFlag = !isRealEmail && localStorage.getItem("is_guest") === "true";
    const isPrem = isSuper || (!isGuestFlag && localStorage.getItem("is_premium") === "true" && localStorage.getItem("premium_source") !== "trial");
    const hasUsed = localStorage.getItem("has_used_trial") === "true";
    const trialEnd = (hasUsed || localStorage.getItem("premium_source") === "trial") ? localStorage.getItem("trial_end_date") : null;
    const endMs = trialEnd ? new Date(trialEnd).getTime() : 0;
    const isTrialActive = !isPrem && !isGuestFlag && hasUsed && !isNaN(endMs) && endMs > 0 && Date.now() < endMs;
    const hasProAccess = isPrem || isTrialActive;
    const shouldShowAds = !isPrem && !isTrialActive;

    return {
      user: null,
      currentUser: localStorage.getItem("currentUser") || null,
      isLoggedIn: !isGuestFlag && (localStorage.getItem("userLoggedIn") === "true" || Boolean(localStorage.getItem("currentUser"))),
      isGuest: isGuestFlag,
      isPremium: isPrem,
      isTrialActive,
      isTrialExpired: !isPrem && !isGuestFlag && hasUsed && !isNaN(endMs) && endMs > 0 && Date.now() >= endMs,
      trialDaysRemaining: isTrialActive ? Math.max(1, Math.min(TRIAL_DURATION_DAYS, Math.ceil((endMs - Date.now()) / (1000 * 60 * 60 * 24)))) : 0,
      trialStartDate: localStorage.getItem("trial_start_date"),
      trialEndDate: trialEnd,
      hasUsedTrial: localStorage.getItem("has_used_trial") === "true",
      hasProAccess,
      shouldShowAds,
      loginAsGuest: async () => {},
      registerWith7DayTrial: async () => ({ trialStartDate: "", trialEndDate: "" }),
      registerWith8DayTrial: async () => ({ trialStartDate: "", trialEndDate: "" }),
      loginUser: () => {},
      logout: async () => {},
      setPremium: () => {},
      refreshAuthState: () => {},
      triggerInterstitialAdIfRequired: async () => false
    };
  }
  return context;
};
