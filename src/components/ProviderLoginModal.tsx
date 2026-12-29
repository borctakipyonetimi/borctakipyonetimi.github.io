/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Shield as ShieldIcon,
  Eye as EyeIcon,
  EyeOff as EyeOffIcon,
  AlertCircle as AlertIcon,
  X as XIcon,
  CheckCircle2 as CheckIcon,
  Lock as LockIcon,
  ArrowRight as ArrowRightIcon,
  Server as ServerIcon,
  User as UserIcon,
  Mail as MailIcon,
  UserPlus as UserPlusIcon,
  LogIn as LogInIcon,
  KeyRound as KeyRoundIcon,
  Sparkles as SparklesIcon,
  Crown as CrownIcon,
  Smartphone as SmartphoneIcon,
  Info as InfoIcon
} from "lucide-react";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut
} from "firebase/auth";
import { auth, firestore, doc, getDoc, withTimeout } from "../utils/firebase";
import { 
  getDeviceUuid, 
  saveUserSessionToFirestore, 
  checkIsPremiumEmailInFirestore,
  checkUserTrialUsedInFirestore
} from "../utils/deviceSessionService";
import { sendWelcomeEmail } from "../utils/newsletterService";
import { useLanguage } from "../context/LanguageContext";

export type LoginPortalTab = "premium" | "guest_trial";

export interface LoginSuccessMeta {
  isPremium?: boolean;
  isGuest?: boolean;
  isPendingPayment?: boolean;
  isTrialActive?: boolean;
  isTrialExpired?: boolean;
  requiresTrialVideo?: boolean;
  trialMessage?: string;
  createdAt?: string;
  trialStartDate?: string;
  trialEndDate?: string;
  daysRemaining?: number;
  hasUsedTrial?: boolean;
}

interface ProviderLoginModalProps {
  isOpen: boolean;
  provider?: string | null;
  onClose: () => void;
  onLoginSuccess: (email: string, meta?: LoginSuccessMeta) => void;
  isPremium?: boolean;
  currentUser?: string | null;
  onOpenUpgradeModal?: (featureName?: string) => void;
  onContinueGuest?: () => void;
  initialTab?: LoginPortalTab;
  initialSubMode?: "login" | "register";
}

export const ProviderLoginModal: React.FC<ProviderLoginModalProps> = ({
  isOpen,
  provider,
  onClose,
  onLoginSuccess,
  isPremium = false,
  currentUser = null,
  onOpenUpgradeModal,
  onContinueGuest,
  initialTab = "premium",
  initialSubMode
}) => {
  const { language } = useLanguage();
  const isEn = language === "en";
  // Ana Sekme: "premium" (Premium Üye Girişi / Kaydı) veya "guest_trial" (7 Günlük Ücretsiz Deneme / Misafir)
  const [activeTab, setActiveTab] = useState<LoginPortalTab>(initialTab);

  // Premium sekmesindeki alt mod: "login" (Mevcut Üye Girişi) | "register" (Yeni Premium Hesap Oluştur & Ödemeye Geç)
  const [premiumSubMode, setPremiumSubMode] = useState<"login" | "register">("login");

  // Misafir / Deneme sekmesindeki alt mod: "login" | "register"
  const [guestSubMode, setGuestSubMode] = useState<"login" | "register">("register");

  useEffect(() => {
    if (isOpen) {
      if (initialTab) setActiveTab(initialTab);
      if (initialSubMode) {
        if (initialTab === "guest_trial") setGuestSubMode(initialSubMode);
        if (initialTab === "premium") setPremiumSubMode(initialSubMode);
      }
    }
  }, [isOpen, initialTab, initialSubMode]);

  // Şifre sıfırlama modu
  const [isForgotMode, setIsForgotMode] = useState(false);

  // Form alanları
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Durumlar
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [syncLogs, setSyncLogs] = useState<string[]>([]);

  const resetForm = () => {
    setEmail("");
    setPassword("");
    setConfirmPassword("");
    setError("");
    setSuccessMsg("");
    setIsLoading(false);
    setIsForgotMode(false);
    setSyncLogs([]);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  if (!isOpen) return null;

  const formatAuthError = (errCode: string, defaultMsg: string): string => {
    if (isEn) {
      switch (errCode) {
        case "auth/invalid-email":
          return "Invalid email address format. Please check and try again.";
        case "auth/user-not-found":
          return "No account found with this email. Please use 'Create New Account' to sign up.";
        case "auth/wrong-password":
        case "auth/invalid-credential":
          return "Incorrect email or password. Please check your password or use 'Forgot Password'.";
        case "auth/email-already-in-use":
          return "An account with this email already exists. Please use 'Sign In' with your password.";
        case "auth/weak-password":
          return "Password is too weak. Please choose at least 6 characters for security.";
        case "auth/too-many-requests":
          return "Too many failed attempts. Please wait a few minutes and try again.";
        case "auth/network-request-failed":
          return "No internet connection. Please check your network.";
        default:
          return defaultMsg || "An error occurred. Please try again.";
      }
    }
    switch (errCode) {
      case "auth/invalid-email":
        return "Geçersiz e-posta adresi formatı. Lütfen kontrol edin.";
      case "auth/user-not-found":
        return "Bu e-posta adresi ile kayıtlı bir hesap bulunamadı. Lütfen 'Yeni Premium Hesap Oluştur' seçeneği ile kaydolun.";
      case "auth/wrong-password":
      case "auth/invalid-credential":
        return "E-posta veya şifre hatalı. Lütfen şifrenizi kontrol edin veya 'Şifremi Unuttum' bağlantısını kullanın.";
      case "auth/email-already-in-use":
        return "Bu e-posta adresiyle zaten kayıtlı bir hesap var. Lütfen 'Giriş Yap' seçeneğini kullanarak şifrenizle giriş yapın.";
      case "auth/weak-password":
        return "Şifreniz çok zayıf. Güvenliğiniz için en az 6 karakterli bir şifre belirleyin.";
      case "auth/too-many-requests":
        return "Çok fazla başarısız deneme yapıldı. Güvenliğiniz nedeniyle lütfen birkaç dakika bekleyip tekrar deneyin.";
      case "auth/network-request-failed":
        return "İnternet bağlantısı kurulamadı. Lütfen ağ bağlantınızı kontrol edin.";
      default:
        return defaultMsg || "İşlem sırasında bir hata oluştu. Lütfen tekrar deneyin.";
    }
  };

  // Form Gönderimi (Giriş / Kayıt / Şifre Sıfırlama)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    const targetEmail = email.trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes("@")) {
      setError(
        isEn
          ? "Please enter a valid email address (e.g. name@gmail.com)."
          : "Lütfen geçerli bir e-posta adresi girin (örn: ornek@gmail.com)."
      );
      return;
    }

    // 1. Şifre Sıfırlama (Hem Premium hem Misafir hesapları için güvenli Firebase şifre sıfırlama)
    if (isForgotMode) {
      setIsLoading(true);
      setError("");
      setSuccessMsg("");
      setSyncLogs(
        isEn
          ? ["Connecting to Firebase Secure Authentication...", "Generating password reset link..."]
          : ["Firebase Güvenli Kimlik Doğrulama Servisine Bağlanılıyor...", "Şifre sıfırlama bağlantısı oluşturuluyor..."]
      );

      try {
        await sendPasswordResetEmail(auth, targetEmail);
        setSuccessMsg(
          isEn
            ? `Password reset link sent to (${targetEmail})! Please check your inbox and spam folder.`
            : `Şifre sıfırlama bağlantısı (${targetEmail}) adresine başarıyla gönderildi! Lütfen gelen kutunuzu ve spam/gereksiz klasörünü kontrol edin.`
        );
        setSyncLogs(prev => [
          ...prev,
          isEn ? "✅ Reset email sent successfully." : "✅ Sıfırlama e-postası başarıyla gönderildi."
        ]);
        setIsLoading(false);
      } catch (err: any) {
        setIsLoading(false);
        setError(formatAuthError(err.code, err.message));
      }
      return;
    }

    // Şifre uzunluk kontrolü
    if (!password || password.length < 6) {
      setError(
        isEn
          ? "Your password must be at least 6 characters long."
          : "Şifreniz en az 6 karakter uzunluğunda olmalıdır."
      );
      return;
    }

    // Kayıt modlarında şifre eşleşme kontrolü (Premium Kayıt & Misafir Kayıt)
    const isRegistering = (activeTab === "premium" && premiumSubMode === "register") || (activeTab === "guest_trial" && guestSubMode === "register");
    if (isRegistering && password !== confirmPassword) {
      setError(
        isEn
          ? "Passwords do not match. Please enter the same password in both fields."
          : "Girdiğiniz şifreler birbiriyle eşleşmiyor. Lütfen her iki alana da aynı şifreyi yazın."
      );
      return;
    }

    setIsLoading(true);
    setSyncLogs(
      isEn
        ? ["Connecting to Firebase Secure Authentication...", "Processing user credentials..."]
        : ["Firebase Güvenli Kimlik Doğrulama Bağlantısı Kuruluyor...", "Kullanıcı kimliği işleniyor..."]
    );

    try {
      // -------------------------------------------------------------
      // AKIŞ 1: PREMIUM KAYIT (ÖNCE HESAP OLUŞTURMA -> SATIN ALMAYA YÖNLENDİRME)
      // -------------------------------------------------------------
      if (activeTab === "premium" && premiumSubMode === "register") {
        setSyncLogs(prev => [
          ...prev,
          isEn ? "Creating new user account with Firebase Auth..." : "Firebase Auth ile yeni kullanıcı hesabı oluşturuluyor...",
          isEn ? "Preparing Firestore user profile..." : "Firestore kullanıcı dokümanı (isPremium: false) hazırlanıyor..."
        ]);

        // 1. Firebase Auth ile yeni kullanıcı oluştur
        const credential = await createUserWithEmailAndPassword(auth, targetEmail, password);
        const user = credential.user;
        const cleanUserEmail = (user.email || targetEmail).trim().toLowerCase();
        const nowIso = new Date().toISOString();

        // 2. Cihaz donanım kimliği al
        const deviceUuid = await Promise.race([
          getDeviceUuid(),
          new Promise<string>(res => setTimeout(() => res("uuid_" + Math.random().toString(36).substring(2, 10)), 800))
        ]);

        // 3. Firestore'daki (users/{userId}) dokümanına isPremium: false, isGuest: false olarak kaydet
        try {
          await Promise.race([
            saveUserSessionToFirestore({
              userId: user.uid,
              email: cleanUserEmail,
              isPremium: false,
              isGuest: false,
              deviceId: deviceUuid,
              createdAt: nowIso
            }),
            new Promise(res => setTimeout(res, 1200))
          ]);
        } catch (sessErr) {
          console.warn("[Premium Signup] Firestore kullanıcı kaydı uyarısı:", sessErr);
        }

        // 4. LocalStorage oturumunu güncelle
        localStorage.setItem("currentUser", cleanUserEmail);
        localStorage.setItem("is_premium", "false");
        localStorage.setItem("is_guest", "false");
        localStorage.setItem("user_created_at", nowIso);
        localStorage.removeItem("premium_source");
        localStorage.removeItem("trial_end_date");
        if (deviceUuid) {
          localStorage.setItem("active_device_id", deviceUuid);
        }

        // Yeni üye Hoş Geldiniz e-postası (Fail-Safe: E-posta servisi hata verse bile kayıt aksamaz)
        try {
          sendWelcomeEmail(cleanUserEmail).catch(mailErr => {
            console.warn("[Premium Register] Hoş Geldiniz e-postası arka plan uyarısı:", mailErr);
          });
        } catch (err) {
          console.warn("[Premium Register] Hoş Geldiniz e-postası fail-safe:", err);
        }

        setSyncLogs(prev => [
          ...prev,
          isEn ? "✅ Account created successfully!" : "✅ Hesap başarıyla oluşturuldu!",
          isEn ? "🚀 Redirecting to Plans & Checkout..." : "🚀 Satın Alma ve Abonelik Planlarına Yönlendiriliyorsunuz..."
        ]);

        setIsLoading(false);
        handleClose();

        // 5. Otomatik Satın Alma Sayfasına Yönlendir
        onLoginSuccess(cleanUserEmail, {
          isPremium: false,
          isGuest: false,
          isPendingPayment: true,
          trialMessage: isEn
            ? "Account created! Please select a plan to complete your subscription."
            : "Hesabınız oluşturuldu! Aboneliğinizi tamamlamak için lütfen bir plan seçin.",
          createdAt: nowIso
        });

        if (onOpenUpgradeModal) {
          onOpenUpgradeModal("premium_signup");
        }
        return;
      }

      // -------------------------------------------------------------
      // AKIŞ 2: PREMIUM ÜYE GİRİŞİ (E-Posta & Şifre ile Giriş)
      // -------------------------------------------------------------
      if (activeTab === "premium" && premiumSubMode === "login") {
        setSyncLogs(prev => [...prev, isEn ? "Scanning device hardware ID..." : "Cihaz donanım kimliği taranıyor..."]);
        
        // 1. Firebase Auth ile giriş yap
        const credential = await signInWithEmailAndPassword(auth, targetEmail, password);
        const user = credential.user;

        const cleanUserEmail = (user.email || targetEmail).trim().toLowerCase();
        const isSuperTestEmail = cleanUserEmail === "info.borcodemetakip@gmail.com";
        let isUserPremium = isSuperTestEmail;
        let determinedCreatedAt: string | null = null;
        let userHasUsedTrial = false;
        let storedTrialStart: string | null = null;
        let storedTrialEnd: string | null = null;

        if (!isSuperTestEmail) {
          try {
            // Anlık Yetki ve Rol Kontrolü (Giriş Anında):
            // Kullanıcı giriş yaptığı milisaniyede veritabanından kullanıcının gerçek durumunu (isPremium / activeSubscription) sorgula.
            const uSnap = await withTimeout(
              getDoc(doc(firestore, "users", user.uid)),
              3500,
              "Firestore kullanıcı sorgusu zaman aşımı"
            ).catch(() => null);

            if (uSnap && uSnap.exists()) {
              const uData = uSnap.data();
              if (uData?.createdAt) {
                determinedCreatedAt = uData.createdAt;
              }
              if (uData?.hasUsedTrial === true) {
                userHasUsedTrial = true;
              }
              if (uData?.trialStartDate) {
                storedTrialStart = uData.trialStartDate;
                userHasUsedTrial = true;
              }
              if (uData?.trialEndDate) {
                storedTrialEnd = uData.trialEndDate;
                userHasUsedTrial = true;
              }
              // Kesin kural: isGuest !== true VE (isPremium === true veya activeSubscription === true) olmalı
              if (uData?.isGuest !== true && (uData?.isPremium === true || uData?.activeSubscription === true)) {
                if (uData?.subscriptionExpiry) {
                  const expMs = new Date(uData.subscriptionExpiry).getTime();
                  if (expMs > Date.now()) {
                    isUserPremium = true;
                  } else {
                    isUserPremium = false;
                  }
                } else {
                  isUserPremium = true;
                }
              } else {
                isUserPremium = false;
              }
            } else {
              // Alternatif lisans koleksiyonu doğrudan kontrolü
              const checkRes = await checkIsPremiumEmailInFirestore(cleanUserEmail);
              if (checkRes.isPremium) {
                isUserPremium = true;
              } else {
                isUserPremium = false;
              }
            }

            if (!isUserPremium && !userHasUsedTrial) {
              const trialCheck = await checkUserTrialUsedInFirestore(cleanUserEmail).catch(() => ({ hasUsedTrial: false, trialStartDate: undefined }));
              if (trialCheck.hasUsedTrial && trialCheck.trialStartDate) {
                userHasUsedTrial = true;
                storedTrialStart = trialCheck.trialStartDate;
                storedTrialEnd = new Date(new Date(trialCheck.trialStartDate).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
              }
            }
          } catch (err) {
            console.warn("[Login] Gerçek zamanlı lisans sorgulama uyarısı:", err);
            isUserPremium = false;
          }
        }

        // 2. @capacitor/device ile cihaz UUID'sini al
        const deviceUuid = await Promise.race([
          getDeviceUuid(),
          new Promise<string>(res => setTimeout(() => res("uuid_" + Math.random().toString(36).substring(2, 10)), 800))
        ]);

        if (!determinedCreatedAt && user.metadata?.creationTime) {
          determinedCreatedAt = new Date(user.metadata.creationTime).toISOString();
        }

        // MİSAFİR / ÜCRETSİZ KULLANICI PREMIUM GİRİŞİ YAPARSA:
        // Aktif bir aboneliği olmayan kullanıcı "Premium Giriş" yapmaya çalıştığında Satın Alma ekranına yönlendir;
        // ancak kayıtlı kullanıcının mevcut 7 günlük denemesini veya oturumunu bozma.
        if (!isUserPremium) {
          if (!storedTrialEnd && userHasUsedTrial && storedTrialStart) {
            storedTrialEnd = new Date(new Date(storedTrialStart).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
          }
          const endMs = storedTrialEnd ? new Date(storedTrialEnd).getTime() : 0;
          const isTrialActiveNow = userHasUsedTrial && !isNaN(endMs) && endMs > 0 && Date.now() < endMs;
          const isTrialExpiredNow = userHasUsedTrial && !isNaN(endMs) && endMs > 0 && Date.now() >= endMs;
          const daysLeft = isTrialActiveNow
            ? Math.max(1, Math.min(7, Math.ceil((endMs - Date.now()) / (1000 * 60 * 60 * 24))))
            : 0;

          setSyncLogs(prev => [
            ...prev,
            isEn ? `Login Verified: ${cleanUserEmail}` : `Giriş Doğrulandı: ${cleanUserEmail}`,
            isEn ? "⚠️ No Active Premium License Found" : "⚠️ Aktif Premium Lisans Bulunamadı",
            isEn ? "🚀 Redirecting to Plans & Checkout..." : "🚀 Satın Alma ve Abonelik Planlarına Yönlendiriliyorsunuz..."
          ]);

          localStorage.setItem("currentUser", cleanUserEmail);
          localStorage.setItem("is_premium", "false");
          localStorage.setItem("is_guest", "false");
          localStorage.setItem("has_used_trial", userHasUsedTrial ? "true" : "false");
          localStorage.setItem("is_trial_active", isTrialActiveNow ? "true" : "false");
          if (storedTrialStart && userHasUsedTrial) {
            localStorage.setItem("trial_start_date", storedTrialStart);
          } else {
            localStorage.removeItem("trial_start_date");
          }
          if (storedTrialEnd && userHasUsedTrial) {
            localStorage.setItem("trial_end_date", storedTrialEnd);
          } else {
            localStorage.removeItem("trial_end_date");
          }
          if (isTrialActiveNow) {
            localStorage.setItem("premium_source", "trial");
          } else {
            localStorage.removeItem("premium_source");
          }
          if (deviceUuid) {
            localStorage.setItem("active_device_id", deviceUuid);
          }
          if (determinedCreatedAt) {
            localStorage.setItem("user_created_at", determinedCreatedAt);
          }

          setIsLoading(false);
          handleClose();

          onLoginSuccess(cleanUserEmail, {
            isPremium: false,
            isGuest: false,
            isPendingPayment: true,
            isTrialActive: isTrialActiveNow,
            isTrialExpired: isTrialExpiredNow,
            hasUsedTrial: userHasUsedTrial,
            trialStartDate: storedTrialStart || undefined,
            trialEndDate: storedTrialEnd || undefined,
            daysRemaining: daysLeft,
            trialMessage: isTrialActiveNow
              ? (isEn
                  ? `🎁 Your 7-Day Free Trial is Active (${daysLeft} day(s) left). You can upgrade anytime.`
                  : `🎁 7 Günlük Ücretsiz Denemeniz Aktif (${daysLeft} gün kaldı). Dilerseniz avantajlı paket seçebilirsiniz.`)
              : (isEn
                  ? "⚠️ No active Premium subscription found for this account. Please choose a plan to continue."
                  : "⚠️ Bu hesap için aktif bir Premium abonelik bulunmamaktadır. Devam etmek için lütfen bir paket seçin."),
            createdAt: determinedCreatedAt || undefined
          });

          if (onOpenUpgradeModal) {
            onOpenUpgradeModal("unpaid_premium_login");
          }
          return;
        }

        // LİSANSLI GERÇEK PREMİUM KULLANICI -> Ana Sayfaya Aç
        setSyncLogs(prev => [
          ...prev,
          isEn ? `Login Verified: ${cleanUserEmail}` : `Giriş Doğrulandı: ${cleanUserEmail}`,
          isEn ? "👑 Licensed Premium Membership Verified" : "👑 Lisanslı Premium Üyelik Doğrulandı",
          isEn ? "Saving security and session record..." : "Güvenlik ve oturum kaydı işleniyor..."
        ]);

        try {
          await Promise.race([
            saveUserSessionToFirestore({
              userId: user.uid,
              email: cleanUserEmail,
              isPremium: true,
              isGuest: false,
              deviceId: deviceUuid,
              createdAt: determinedCreatedAt || undefined
            }),
            new Promise(res => setTimeout(res, 1200))
          ]);
        } catch (sessErr) {
          console.warn("[Login] Firestore oturum kaydı uyarısı:", sessErr);
        }

        localStorage.setItem("currentUser", cleanUserEmail);
        localStorage.setItem("is_premium", "true");
        localStorage.setItem("is_guest", "false");
        localStorage.setItem("premium_source", "login");
        if (determinedCreatedAt) {
          localStorage.setItem("user_created_at", determinedCreatedAt);
        }
        if (deviceUuid) {
          localStorage.setItem("active_device_id", deviceUuid);
        }

        setIsLoading(false);
        handleClose();

        onLoginSuccess(cleanUserEmail, {
          isPremium: true,
          isGuest: false,
          createdAt: determinedCreatedAt || undefined
        });
        return;
      } 
      // -------------------------------------------------------------
      // DURUM 2: "E-posta ile Kayıt / Giriş (1 Video -> 7 Gün Reklamsız)"
      // -------------------------------------------------------------
      else {
        const now = new Date();
        let determinedCreatedAt = now.toISOString();

        if (guestSubMode === "register") {
          const checkTrial = await checkUserTrialUsedInFirestore(targetEmail);
          if (checkTrial.hasUsedTrial) {
            setIsLoading(false);
            setError(
              isEn
                ? "The 7-day free trial has already been used for this email address. Please sign in with your password or choose a Premium plan."
                : "Bu e-posta adresi için 7 günlük ücretsiz deneme hakkı daha önce kullanılmıştır. Lütfen mevcut şifrenizle giriş yapın veya bir Premium plan seçin."
            );
            return;
          }
          setSyncLogs(prev => [...prev, isEn ? "Creating your email account..." : "E-posta hesabınız oluşturuluyor..."]);
          const credential = await createUserWithEmailAndPassword(auth, targetEmail, password);
          const user = credential.user;
          if (user.metadata?.creationTime) {
            determinedCreatedAt = new Date(user.metadata.creationTime).toISOString();
          }
          const cleanUserEmail = (user.email || targetEmail).trim().toLowerCase();

          try {
            await Promise.race([
              saveUserSessionToFirestore({
                userId: user.uid,
                email: cleanUserEmail,
                isPremium: false,
                isGuest: false,
                hasUsedTrial: false,
                isTrialActive: false,
                createdAt: determinedCreatedAt
              }),
              new Promise(res => setTimeout(res, 1200))
            ]);
          } catch (gErr) {
            console.warn("[Login] Kullanıcı oturum kaydı uyarısı:", gErr);
          }

          localStorage.setItem("currentUser", cleanUserEmail);
          localStorage.setItem("is_premium", "false");
          localStorage.setItem("is_guest", "false");
          localStorage.setItem("is_guest_trial", "false");
          localStorage.setItem("has_used_trial", "false");
          localStorage.setItem("is_trial_active", "false");
          localStorage.setItem("user_created_at", determinedCreatedAt);
          localStorage.removeItem("trial_start_date");
          localStorage.removeItem("trial_end_date");
          localStorage.removeItem("premium_source");

          try {
            sendWelcomeEmail(cleanUserEmail).catch(mailErr => {
              console.warn("[Register] Hoş Geldiniz e-postası arka plan uyarısı:", mailErr);
            });
          } catch {}

          setIsLoading(false);
          handleClose();

          onLoginSuccess(cleanUserEmail, {
            isPremium: false,
            isGuest: false,
            isTrialActive: false,
            isTrialExpired: false,
            hasUsedTrial: false,
            requiresTrialVideo: true,
            createdAt: determinedCreatedAt,
            trialMessage: isEn
              ? "🎬 Account created! Watch 1 rewarded video now for 7 days of ad-free & unlimited access."
              : "🎬 Hesabınız oluşturuldu! 7 gün reklamsız & sınırsız kullanım için şimdi 1 ödüllü video izleyin."
          });
        } else {
          setSyncLogs(prev => [...prev, isEn ? "Verifying your account..." : "Hesabınız doğrulanıyor..."]);
          const credential = await signInWithEmailAndPassword(auth, targetEmail, password);
          const user = credential.user;
          const cleanUserEmail = (user.email || targetEmail).trim().toLowerCase();
          let userHasUsedTrial = false;
          let storedTrialStart: string | null = null;
          let storedTrialEnd: string | null = null;

          try {
            const userDocSnap = await getDoc(doc(firestore, "users", user.uid));
            if (userDocSnap.exists()) {
              const uData = userDocSnap.data();
              if (uData.createdAt) {
                determinedCreatedAt = uData.createdAt;
              }
              if (uData.hasUsedTrial === true) userHasUsedTrial = true;
              if (uData.trialStartDate) {
                storedTrialStart = uData.trialStartDate;
                userHasUsedTrial = true;
              }
              if (uData.trialEndDate) {
                storedTrialEnd = uData.trialEndDate;
                userHasUsedTrial = true;
              }
            }
          } catch {}

          if (!userHasUsedTrial) {
            const checkTrial = await checkUserTrialUsedInFirestore(cleanUserEmail).catch(() => ({ hasUsedTrial: false, trialStartDate: undefined }));
            if (checkTrial.hasUsedTrial && checkTrial.trialStartDate) {
              userHasUsedTrial = true;
              storedTrialStart = checkTrial.trialStartDate;
              storedTrialEnd = new Date(new Date(checkTrial.trialStartDate).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
            }
          }

          if (!determinedCreatedAt && user.metadata?.creationTime) {
            determinedCreatedAt = new Date(user.metadata.creationTime).toISOString();
          }

          if (!storedTrialEnd && userHasUsedTrial && storedTrialStart) {
            storedTrialEnd = new Date(new Date(storedTrialStart).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
          }

          const endMs = storedTrialEnd ? new Date(storedTrialEnd).getTime() : 0;
          const isTrialActive = userHasUsedTrial && !isNaN(endMs) && endMs > 0 && Date.now() < endMs;
          const isTrialExpired = userHasUsedTrial && !isNaN(endMs) && endMs > 0 && Date.now() >= endMs;
          const requiresTrialVideo = !userHasUsedTrial;

          localStorage.setItem("currentUser", cleanUserEmail);
          localStorage.setItem("is_premium", "false");
          localStorage.setItem("is_guest", "false");
          localStorage.setItem("is_guest_trial", "false");
          localStorage.setItem("has_used_trial", userHasUsedTrial ? "true" : "false");
          localStorage.setItem("user_created_at", determinedCreatedAt);

          if (storedTrialStart && userHasUsedTrial) {
            localStorage.setItem("trial_start_date", storedTrialStart);
          } else {
            localStorage.removeItem("trial_start_date");
          }

          if (isTrialActive && storedTrialEnd) {
            localStorage.setItem("trial_end_date", storedTrialEnd);
            localStorage.setItem("premium_source", "trial");
            localStorage.setItem("is_trial_active", "true");
          } else if (isTrialExpired && storedTrialEnd) {
            localStorage.setItem("trial_end_date", storedTrialEnd);
            localStorage.removeItem("premium_source");
            localStorage.setItem("is_trial_active", "false");
          } else {
            localStorage.removeItem("trial_end_date");
            localStorage.removeItem("premium_source");
            localStorage.setItem("is_trial_active", "false");
          }

          setIsLoading(false);
          handleClose();

          if (requiresTrialVideo) {
            onLoginSuccess(cleanUserEmail, {
              isPremium: false,
              isGuest: false,
              isTrialActive: false,
              isTrialExpired: false,
              hasUsedTrial: false,
              requiresTrialVideo: true,
              createdAt: determinedCreatedAt,
              trialMessage: isEn
                ? "🎬 Watch 1 rewarded video for 7 days of ad-free & unlimited access."
                : "🎬 7 gün boyunca reklamsız & sınırsız kullanım için 1 ödüllü video izleyin."
            });
          } else if (isTrialExpired) {
            onLoginSuccess(cleanUserEmail, {
              isPremium: false,
              isGuest: false,
              isTrialExpired: true,
              hasUsedTrial: true,
              trialStartDate: storedTrialStart || undefined,
              trialEndDate: storedTrialEnd || undefined,
              createdAt: determinedCreatedAt,
              trialMessage: isEn
                ? "⚠️ Your 7-day free trial has ended. You can continue with ads/rewards or pick a plan."
                : "⚠️ 7 günlük ücretsiz deneme süreniz bitmiştir. Reklamlı/ödüllü modda veya paket seçerek devam edebilirsiniz."
            });
          } else {
            const daysLeft = Math.max(1, Math.min(7, Math.ceil((endMs - Date.now()) / (1000 * 60 * 60 * 24))));
            onLoginSuccess(cleanUserEmail, {
              isPremium: false,
              isGuest: false,
              isTrialActive: true,
              hasUsedTrial: true,
              trialStartDate: storedTrialStart || undefined,
              trialEndDate: storedTrialEnd || undefined,
              daysRemaining: daysLeft,
              trialMessage: isEn
                ? `🎁 Your 7-Day Free Trial is Active! (${daysLeft} day(s) left - All PRO features unlocked & ad-free)`
                : `🎁 7 Günlük Ücretsiz Denemeniz Aktif! (${daysLeft} gün kaldı - Tüm PRO özellikler açık ve reklamsız)`,
              createdAt: determinedCreatedAt
            });
          }
        }
      }
    } catch (err: any) {
      setIsLoading(false);
      setError(formatAuthError(err.code, err.message));
    }
  };

  return (
    <AnimatePresence>
      <div 
        id="provider-login-modal-backdrop"
        style={{
          paddingTop: "max(2.5rem, calc(1.5rem + env(safe-area-inset-top, 0px)))",
          paddingBottom: "max(7rem, calc(6rem + env(safe-area-inset-bottom, 0px)))"
        }}
        className="fixed inset-0 h-[100dvh] w-full bg-slate-950/85 backdrop-blur-md z-[999999] flex items-start justify-center px-3 sm:px-4 overflow-y-auto overscroll-contain"
      >
        <motion.div
          id="provider-login-modal-card"
          initial={{ opacity: 0, scale: 0.94, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 15 }}
          className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden relative shrink-0 my-auto text-left"
        >
          {/* Üst Renkli Çizgi Vurgusu */}
          <div 
            className={`h-2 w-full transition-colors duration-300 ${
              activeTab === "premium"
                ? "bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500"
                : "bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500"
            }`} 
          />

          {/* Modal Başlık Kısmı */}
          <div className="p-5 sm:p-6 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30">
            <div className="flex items-center gap-3">
              <div 
                className={`w-11 h-11 rounded-2xl flex items-center justify-center border shadow-xs transition-colors ${
                  activeTab === "premium"
                    ? "bg-amber-500/15 border-amber-500/30 text-amber-500"
                    : "bg-emerald-500/15 border-emerald-500/30 text-emerald-500"
                }`}
              >
                {activeTab === "premium" ? (
                  <CrownIcon className="w-5 h-5" />
                ) : (
                  <SparklesIcon className="w-5 h-5" />
                )}
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400 block">
                  {isEn ? "Budget Pro • Account & Login Center" : "Bütçem Pro • Hesap & Oturum Merkezi"}
                </span>
                <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100">
                  {isForgotMode
                    ? (isEn ? "Reset Password" : "Şifre Sıfırlama")
                    : activeTab === "premium"
                    ? (premiumSubMode === "register"
                        ? (isEn ? "Create New Premium Account" : "Yeni Premium Hesap Oluştur")
                        : (isEn ? "Premium Member Login" : "Premium Üye Girişi"))
                    : (guestSubMode === "register"
                        ? (isEn ? "Guest Sign Up (7-Day Trial)" : "Misafir Kaydı (7 Gün Deneme)")
                        : (isEn ? "Guest Sign In" : "Misafir Girişi"))}
                </h2>
              </div>
            </div>

            <button
              id="provider-login-modal-close-button"
              type="button"
              onClick={handleClose}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition active:scale-90 cursor-pointer"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 sm:p-6 pb-6 space-y-4">
            {/* Uygulama Tanıtım ve Karşılama Bilgisi */}
            {!isForgotMode && (
              <div className="p-3 bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-cyan-500/10 border border-indigo-500/20 rounded-2xl text-left space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-black text-indigo-600 dark:text-indigo-400">
                  <SparklesIcon className="w-3.5 h-3.5" />
                  <span>{isEn ? "Financial Freedom with Budget Pro" : "Bütçem Pro ile Finansal Özgürlük"}</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                  {isEn
                    ? "Pay off debts faster with avalanche & snowball strategies, generate monthly PDF reports, and manage all your assets in one secure cloud app."
                    : "Borçlarınızı çığ ve kartopu stratejileriyle eritin, aylık otomatik PDF raporları alın ve tüm varlıklarınızı güvenli bulut altyapısıyla tek ekranda yönetin."}
                </p>
              </div>
            )}

            {/* Şifre Sıfırlama Güvenlik Bilgilendirmesi */}
            {isForgotMode && (
              <div className="p-3.5 bg-indigo-500/10 border border-indigo-500/30 rounded-2xl flex items-start gap-2.5">
                <ShieldIcon className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                <div className="text-left space-y-0.5">
                  <div className="text-xs font-black text-indigo-750 dark:text-indigo-300">
                    {isEn ? "Password Reset Link" : "Şifre Sıfırlama Bağlantısı"}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                    {isEn
                      ? "Enter your registered email address. We will send a secure password reset link to your inbox."
                      : "Kayıtlı e-posta adresinizi girin. E-postanıza güvenli bir şifre sıfırlama bağlantısı gönderilecektir."}
                  </p>
                </div>
              </div>
            )}
            {/* ----------------------------------------------------------------- */}
            {/* 1. İKİ SEÇENEĞİ NET OLARAK SUNAN ANA SEÇİM PANELİ (TAB SWITCHER) */}
            {/* ----------------------------------------------------------------- */}
            {!isForgotMode && (
              <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800">
                {/* 1. SEÇENEK: Premium Üye Girişi */}
                <button
                  id="tab-premium-member-login"
                  type="button"
                  onClick={() => {
                    setActiveTab("premium");
                    setError("");
                    setSuccessMsg("");
                  }}
                  className={`p-2.5 sm:p-3 rounded-xl font-black text-xs transition-all flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95 ${
                    activeTab === "premium"
                      ? "bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 shadow-md shadow-amber-500/20 font-black"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <CrownIcon className="w-4 h-4" />
                    <span>{isEn ? "👑 Premium" : "👑 Premium Üyelik"}</span>
                  </div>
                  <span className={`text-[10px] font-bold ${activeTab === "premium" ? "text-slate-950/80" : "text-slate-400 dark:text-slate-500"}`}>
                    {isEn ? "Sign Up & Login (PRO)" : "Kayıt & Giriş (PRO)"}
                  </span>
                </button>

                {/* 2. SEÇENEK: 7 Günlük Ücretsiz Deneme (Misafir) Girişi / Kaydı */}
                <button
                  id="tab-guest-trial-login"
                  type="button"
                  onClick={() => {
                    setActiveTab("guest_trial");
                    setError("");
                    setSuccessMsg("");
                  }}
                  className={`p-2.5 sm:p-3 rounded-xl font-black text-xs transition-all flex flex-col items-center justify-center gap-1 cursor-pointer active:scale-95 ${
                    activeTab === "guest_trial"
                      ? "bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/20 font-black"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <SparklesIcon className="w-4 h-4" />
                    <span>{isEn ? "🎁 Guest (7-Day Trial)" : "🎁 Misafir (7 Gün Deneme)"}</span>
                  </div>
                  <span className={`text-[10px] font-bold ${activeTab === "guest_trial" ? "text-white/90" : "text-slate-400 dark:text-slate-500"}`}>
                    {isEn ? "Free Trial Sign Up & Login" : "Ücretsiz Deneme Kayıt & Giriş"}
                  </span>
                </button>
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* BİLGİLENDİRME ROZETLERİ (SEÇİLEN SEKMEYE ÖZGÜ MİMARİ AÇIKLAMASI) */}
            {/* ------------------------------------------------------------- */}
            {!isForgotMode && activeTab === "premium" && (
              <div className="space-y-2">
                {/* Premium sekmesi için Giriş Yap / Yeni Kayıt alt seçicisi */}
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setPremiumSubMode("login");
                      setError("");
                      setSuccessMsg("");
                    }}
                    className={`py-2 text-xs font-black rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                      premiumSubMode === "login"
                        ? "bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 shadow-xs"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
                    }`}
                  >
                    <LogInIcon className="w-3.5 h-3.5" />
                    <span>{isEn ? "Sign In" : "Giriş Yap"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPremiumSubMode("register");
                      setError("");
                      setSuccessMsg("");
                    }}
                    className={`py-2 text-xs font-black rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                      premiumSubMode === "register"
                        ? "bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 shadow-xs"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
                    }`}
                  >
                    <UserPlusIcon className="w-3.5 h-3.5" />
                    <span>{isEn ? "Create Account" : "Yeni Hesap Aç"}</span>
                  </button>
                </div>

                <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-start gap-2.5">
                  <SmartphoneIcon className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-left space-y-0.5">
                    <div className="text-xs font-black text-amber-700 dark:text-amber-300">
                      {premiumSubMode === "register"
                        ? (isEn ? "Step 1: Create Account, Step 2: Choose Plan" : "1. Adım: Hesap Oluşturma, 2. Adım: Plan Seçimi")
                        : (isEn ? "Single-Device Protected Premium Login" : "Tek Cihaz Korumalı Premium Giriş")}
                    </div>
                    <p className="text-[11px] text-amber-900/80 dark:text-amber-200/80 font-medium leading-relaxed">
                      {premiumSubMode === "register"
                        ? (isEn
                            ? "Create your account first so you can sign in on any device later, then you will be taken straight to subscription checkout."
                            : "Başka bir cihaza geçtiğinizde şifrenizle girebilmeniz için önce hesabınızı oluşturun, ardından doğrudan abonelik ve ödeme sayfasına yönlendirileceksiniz.")
                        : (isEn
                            ? "Your Premium account binds to this device. You can switch devices anytime by signing in with your password."
                            : "Premium hesabınız bu cihaza bağlanır. Başka bir cihaza geçtiğinizde şifrenizle giriş yaparak lisansınızı kullanmaya devam edebilirsiniz.")}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {!isForgotMode && activeTab === "guest_trial" && (
              <div className="space-y-2">
                {/* Misafir sekmesi için Giriş Yap / Kayıt Ol alt seçicisi */}
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setGuestSubMode("register");
                      setError("");
                      setSuccessMsg("");
                    }}
                    className={`py-2 text-xs font-black rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                      guestSubMode === "register"
                        ? "bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
                    }`}
                  >
                    <UserPlusIcon className="w-3.5 h-3.5" />
                    <span>{isEn ? "Sign Up" : "Yeni Kayıt Ol"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGuestSubMode("login");
                      setError("");
                      setSuccessMsg("");
                    }}
                    className={`py-2 text-xs font-black rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 ${
                      guestSubMode === "login"
                        ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
                    }`}
                  >
                    <LogInIcon className="w-3.5 h-3.5" />
                    <span>{isEn ? "Sign In" : "Giriş Yap"}</span>
                  </button>
                </div>

                <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-start gap-2.5">
                  <SparklesIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="text-left space-y-0.5">
                    <div className="text-xs font-black text-emerald-700 dark:text-emerald-300">
                      {isEn ? "Email Sign Up + 1 Video → 7 Days Ad-Free" : "E-Posta Kaydı + 1 Video → 7 Gün Reklamsız Deneme"}
                    </div>
                    <p className="text-[11px] text-emerald-900/80 dark:text-emerald-200/80 font-medium leading-relaxed">
                      {isEn
                        ? "After signing up with your email and password, watch 1 rewarded video to remove all ads and unlock all PRO features for 7 days."
                        : "E-posta ve şifrenizle kayıt olup giriş yaptıktan sonra 1 ödüllü video izleyerek 7 gün boyunca tüm reklamları kapatabilir ve PRO özellikleri sınırsız kullanabilirsiniz."}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* YÜKLENİYOR / EŞİTLEME SÜRECİ EKRANI */}
            {/* ------------------------------------------------------------- */}
            {isLoading && syncLogs.length > 0 ? (
              <div className="py-6 space-y-4 text-center flex flex-col items-center">
                <div className="relative inline-block">
                  <span className="w-12 h-12 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin inline-block" />
                  <ServerIcon className="w-5 h-5 text-indigo-500 absolute top-[14px] left-[14px] animate-pulse" />
                </div>
                <div className="p-3.5 bg-slate-950 text-slate-300 rounded-2xl border border-slate-800 font-mono text-[10px] space-y-1.5 max-h-40 overflow-y-auto text-left shadow-inner w-full">
                  {syncLogs.map((log, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="text-emerald-400">➜</span>
                      <span>{log}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              /* ------------------------------------------------------------- */
              /* GİRİŞ & KAYIT FORMU */
              /* ------------------------------------------------------------- */
              <form onSubmit={handleSubmit} className="space-y-3.5 text-left">
                {/* E-Posta Alanı */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                    {isEn ? "Email Address" : "E-Posta Adresi"}
                  </label>
                  <div className="relative">
                    <input
                      id="auth-input-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={isEn ? "you@gmail.com" : "ornek@gmail.com"}
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium"
                    />
                    <div className="absolute left-3.5 top-3 text-slate-400">
                      <MailIcon className="w-4 h-4" />
                    </div>
                  </div>
                </div>

                {/* Şifre Alanı */}
                {!isForgotMode && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                        {isEn ? "Password" : "Şifre"}
                      </label>
                      {((activeTab === "premium" && premiumSubMode === "login") ||
                        (activeTab === "guest_trial" && guestSubMode === "login")) && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsForgotMode(true);
                            setError("");
                            setSuccessMsg("");
                          }}
                          className={`text-[11px] font-bold hover:underline cursor-pointer ${
                            activeTab === "premium" 
                              ? "text-amber-600 dark:text-amber-400" 
                              : "text-indigo-600 dark:text-indigo-400"
                          }`}
                        >
                          {isEn ? "Forgot Password?" : "Şifremi Unuttum?"}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-input-password"
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={isEn ? "At least 6 characters" : "En az 6 karakter"}
                        className="w-full pl-10 pr-10 py-2.5 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium"
                      />
                      <div className="absolute left-3.5 top-3 text-slate-400">
                        <LockIcon className="w-4 h-4" />
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {showPassword ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {/* Kayıt Modlarında Şifre Onayı (Hem Premium Kayıt hem Misafir Kayıt için) */}
                {!isForgotMode && (
                  (activeTab === "premium" && premiumSubMode === "register") ||
                  (activeTab === "guest_trial" && guestSubMode === "register")
                ) && (
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                      {isEn ? "Confirm Password" : "Şifre Tekrarı"}
                    </label>
                    <div className="relative">
                      <input
                        id="auth-input-confirm-password"
                        type={showPassword ? "text" : "password"}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder={isEn ? "Re-enter your password" : "Şifrenizi tekrar girin"}
                        className={`w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 text-sm font-medium ${
                          activeTab === "premium" ? "focus:ring-amber-500" : "focus:ring-emerald-500"
                        }`}
                      />
                      <div className="absolute left-3.5 top-3 text-slate-400">
                        <LockIcon className="w-4 h-4" />
                      </div>
                    </div>
                  </div>
                )}

                {/* Hata Bildirimi */}
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-start gap-2 text-rose-600 dark:text-rose-400 text-xs text-left"
                  >
                    <AlertIcon className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </motion.div>
                )}

                {/* Başarı Bildirimi */}
                {successMsg && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-start gap-2 text-emerald-600 dark:text-emerald-400 text-xs text-left"
                  >
                    <CheckIcon className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{successMsg}</span>
                  </motion.div>
                )}

                {/* Ana Gönderim Butonu */}
                <div className="pt-2">
                  <button
                    id="auth-submit-button"
                    type="submit"
                    disabled={isLoading}
                    className={`w-full py-3.5 px-4 font-black text-xs uppercase tracking-wider rounded-xl transition-all duration-200 flex items-center justify-center gap-2 shadow-lg cursor-pointer active:scale-[0.98] disabled:opacity-50 ${
                      isForgotMode
                        ? "bg-slate-900 hover:bg-slate-800 text-white shadow-slate-900/20"
                        : activeTab === "premium"
                        ? "bg-gradient-to-r from-amber-500 via-amber-600 to-amber-500 hover:from-amber-600 hover:to-amber-700 text-slate-950 shadow-amber-500/25"
                        : guestSubMode === "register"
                        ? "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-500/20"
                        : "bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-indigo-500/20"
                    }`}
                  >
                    {isForgotMode ? (
                      <>
                        <MailIcon className="w-4 h-4" />
                        <span>{isEn ? "Send Reset Link" : "Sıfırlama Bağlantısı Gönder"}</span>
                      </>
                    ) : activeTab === "premium" ? (
                      premiumSubMode === "register" ? (
                        <>
                          <CrownIcon className="w-4 h-4 text-slate-950" />
                          <span>{isEn ? "✨ Sign Up & Go to Checkout" : "✨ Kaydol ve Ödemeye Geç"}</span>
                          <ArrowRightIcon className="w-4 h-4 text-slate-950" />
                        </>
                      ) : (
                        <>
                          <CrownIcon className="w-4 h-4 text-slate-950" />
                          <span>{isEn ? "👑 Premium Member Sign In" : "👑 Premium Üye Girişi Yap"}</span>
                          <ArrowRightIcon className="w-4 h-4 text-slate-950" />
                        </>
                      )
                    ) : guestSubMode === "register" ? (
                      <>
                        <SparklesIcon className="w-4 h-4" />
                        <span>{isEn ? "🚀 Sign Up & Unlock 7 Days" : "🚀 Kaydol & 1 Video ile 7 Gün Aç"}</span>
                      </>
                    ) : (
                      <>
                        <LogInIcon className="w-4 h-4" />
                        <span>{isEn ? "🚀 Sign In to Account" : "🚀 Hesaba Giriş Yap"}</span>
                      </>
                    )}
                  </button>
                </div>

                {/* 2. PREMIUM ALT YÖNLENDİRMELERİ */}
                {!isForgotMode && activeTab === "premium" && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    {premiumSubMode === "login" ? (
                      <>
                        <div className="text-center">
                          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                            {isEn ? "Don't have a Premium membership yet?" : "Henüz bir Premium üyeliğiniz yok mu?"}
                          </span>
                        </div>
                        <button
                          id="btn-switch-to-premium-register"
                          type="button"
                          onClick={() => {
                            setPremiumSubMode("register");
                            setError("");
                            setSuccessMsg("");
                          }}
                          className="w-full py-3 px-4 bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-amber-500/20 hover:from-amber-500/30 hover:to-amber-500/30 border border-amber-500/40 text-amber-900 dark:text-amber-200 rounded-xl text-xs font-black transition flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-[0.98]"
                        >
                          <UserPlusIcon className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                          <span>{isEn ? "✨ Create New Premium Account" : "✨ Yeni Premium Hesap Oluştur (Kayıt Ol)"}</span>
                          <ArrowRightIcon className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        </button>
                        <p className="text-[10.5px] text-center text-slate-500 dark:text-slate-400 leading-snug">
                          {isEn
                            ? "🔒 After creating your account with email & password, you will go straight to Checkout."
                            : "🔒 Hesabınızı e-posta ve şifrenizle oluşturduktan sonra doğrudan Satın Alma Sayfasına yönlendirileceksiniz."}
                        </p>
                      </>
                    ) : (
                      <div className="text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setPremiumSubMode("login");
                            setError("");
                            setSuccessMsg("");
                          }}
                          className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer flex items-center justify-center gap-1.5 mx-auto"
                        >
                          <LogInIcon className="w-3.5 h-3.5" />
                          <span>{isEn ? "Already have an account? Sign In" : "Zaten bir hesabınız var mı? Giriş Yapın"}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {isForgotMode && (
                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotMode(false);
                        setError("");
                        setSuccessMsg("");
                      }}
                      className="text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      {isEn ? "← Back to Sign In" : "← Giriş Ekranına Dön"}
                    </button>
                  </div>
                )}
              </form>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
