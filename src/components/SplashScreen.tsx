/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import appLogo from "../assets/logo.png";

interface SplashScreenProps {
  onFinish: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  const prefersReducedMotion = useReducedMotion();
  const [isLogoReady, setIsLogoReady] = useState(false);
  const finishedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    if (!isLogoReady) return;

    let cancelled = false;
    let raf1 = 0;
    let raf2 = 0;
    let holdTimer: ReturnType<typeof setTimeout> | null = null;

    // Wait for two painted animation frames after the logo image is ready
    // so the hold duration begins only after the splash is visibly on screen.
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        if (cancelled) return;
        const durationMs = prefersReducedMotion ? 1800 : 3000;
        holdTimer = setTimeout(() => {
          if (!cancelled && !finishedRef.current) {
            finishedRef.current = true;
            onFinishRef.current();
          }
        }, durationMs);
      });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      if (holdTimer) clearTimeout(holdTimer);
    };
  }, [isLogoReady, prefersReducedMotion]);

  // Play melodic startup sound effect (guaranteed playback in both Web preview and APK Android WebView)
  useEffect(() => {
    let audioCtx: AudioContext | null = null;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        audioCtx = new AudioCtx();
        if (audioCtx.state === "suspended") {
          audioCtx.resume().catch(() => {});
        }
        const now = audioCtx.currentTime;
        const chords = [329.63, 415.30, 523.25, 659.25]; // E4, G#4, B4, E5 chime chord
        chords.forEach((freq, idx) => {
          if (!audioCtx) return;
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = idx === chords.length - 1 ? "triangle" : "sine";
          const startTime = now + 0.15 + idx * 0.12;
          osc.frequency.setValueAtTime(freq, startTime);
          gain.gain.setValueAtTime(0.001, startTime);
          gain.gain.linearRampToValueAtTime(0.09, startTime + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.75);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(startTime);
          osc.stop(startTime + 0.8);
        });
      }
    } catch {
      // Audio autoplay restrictions or headless environment
    }
    return () => {
      if (audioCtx) {
        try {
          audioCtx.close().catch(() => {});
        } catch {}
      }
    };
  }, []);

  // Safety fallback in case image onLoad does not fire promptly
  useEffect(() => {
    const fallbackReady = setTimeout(() => {
      setIsLogoReady(true);
    }, 350);
    return () => clearTimeout(fallbackReady);
  }, []);

  return (
    <motion.div
      key="butcem-pro-splash"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: prefersReducedMotion ? 1 : 1.03 }}
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      style={{
        paddingTop: "max(1.5rem, env(safe-area-inset-top, 0px))",
        paddingBottom: "max(1.5rem, env(safe-area-inset-bottom, 0px))",
      }}
      className="fixed inset-0 z-[200000] flex flex-col items-center justify-center overflow-hidden select-none bg-[#040E24] px-4"
      aria-label="Bütçem Pro"
    >
      {/* Ambient radial lighting matching logo palette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 42%, rgba(21, 56, 128, 0.55) 0%, rgba(7, 26, 64, 0.92) 48%, rgba(4, 14, 36, 1) 100%)",
        }}
      />

      {!prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0.25, scale: 0.85 }}
          animate={{ opacity: [0.25, 0.55, 0.35], scale: [0.85, 1.1, 1] }}
          transition={{ duration: 2.6, ease: "easeOut" }}
          className="pointer-events-none absolute w-72 h-72 sm:w-96 sm:h-96 rounded-full blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgba(245, 158, 11, 0.22) 0%, rgba(56, 189, 248, 0.12) 55%, transparent 75%)",
          }}
        />
      )}

      {/* Centerpiece: Strictly Bütçem Pro Logo + Wordmark */}
      <div className="relative z-10 flex flex-col items-center justify-center px-6">
        <div className="relative flex items-center justify-center">
          {/* Subtle rotating metallic gold halo ring */}
          {!prefersReducedMotion && (
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.82, rotate: -18 }}
              animate={{ opacity: 1, scale: 1, rotate: 18 }}
              transition={{ duration: 2.4, ease: [0.16, 1, 0.3, 1] }}
              className="absolute -inset-3 rounded-[2rem] border border-amber-400/25 shadow-[0_0_40px_rgba(245,158,11,0.18)]"
            />
          )}

          {/* Brand Logo Frame */}
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.76, y: 14 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0.3 : 0.75,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-3xl overflow-hidden bg-[#071A40] border border-amber-300/35 shadow-[0_24px_60px_rgba(0,0,0,0.55)] flex items-center justify-center"
          >
            <img
              src={appLogo}
              alt="Bütçem Pro"
              onLoad={() => setIsLogoReady(true)}
              onError={() => setIsLogoReady(true)}
              className="w-full h-full object-contain"
            />
          </motion.div>
        </div>

        {/* Hairline Metallic Divider */}
        <motion.div
          aria-hidden="true"
          initial={prefersReducedMotion ? { opacity: 1 } : { scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{
            delay: prefersReducedMotion ? 0 : 0.35,
            duration: 0.65,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="mt-6 h-[1.5px] w-28 bg-gradient-to-r from-transparent via-amber-400/80 to-transparent origin-center"
        />

        {/* Brand Typography: BÜTÇEM PRO */}
        <motion.div
          initial={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: 12 }
          }
          animate={{ opacity: 1, y: 0 }}
          transition={{
            delay: prefersReducedMotion ? 0.08 : 0.45,
            duration: prefersReducedMotion ? 0.3 : 0.65,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="mt-4 flex flex-col items-center text-center"
        >
          <h1 className="text-2xl sm:text-3xl font-black tracking-[0.22em] text-white pl-[0.22em]">
            BÜTÇEM
          </h1>
          <div className="mt-1.5 flex items-center gap-3">
            <span className="h-[1.5px] w-6 bg-gradient-to-r from-transparent to-amber-400/90" />
            <span className="text-xs sm:text-sm font-black tracking-[0.38em] pl-[0.38em] bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500 bg-clip-text text-transparent">
              PRO
            </span>
            <span className="h-[1.5px] w-6 bg-gradient-to-l from-transparent to-amber-400/90" />
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default SplashScreen;
