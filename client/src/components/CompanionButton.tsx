import React, { useRef, useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../context/LanguageContext';

export type CompanionButtonState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface CompanionButtonProps {
  state: CompanionButtonState;
  audioLevel: number; // 0 to 1
  onStartRecord: () => Promise<void>;
  onStopRecord: () => Promise<void>;
  onInterruptPlayback: () => void;
  disabled?: boolean;
}

let sharedChimeCtx: AudioContext | null = null;

function getChimeContext(): AudioContext | null {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedChimeCtx || sharedChimeCtx.state === 'closed') {
      sharedChimeCtx = new AudioCtx();
    }
    if (sharedChimeCtx.state === 'suspended') {
      sharedChimeCtx.resume().catch(() => {});
    }
    return sharedChimeCtx;
  } catch {
    return null;
  }
}

// Pleasant Web Audio tone generation using a single reused AudioContext
function playChime(type: 'start' | 'stop') {
  try {
    const ctx = getChimeContext();
    if (!ctx || typeof ctx.createOscillator !== 'function') return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    if (type === 'start') {
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
    } else {
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.12);
    }

    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch {
    // AudioContext may be unavailable in test or restricted environments
  }
}

function triggerHaptic() {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(40);
    }
  } catch {
    // Ignore unsupported vibration API errors
  }
}

export const CompanionButton: React.FC<CompanionButtonProps> = ({
  state,
  audioLevel,
  onStartRecord,
  onStopRecord,
  onInterruptPlayback,
  disabled = false,
}) => {
  const { t } = useLanguage();
  const pointerStartTimeRef = useRef<number>(0);
  const isTapModeActiveRef = useRef<boolean>(false);
  const pointerIdRef = useRef<number | null>(null);
  const activeGestureRef = useRef<boolean>(false);
  const isStartingRef = useRef<boolean>(false);
  const pendingStopRef = useRef<boolean>(false);
  const lastHandledInputTsRef = useRef<number>(0);
  const [isHeld, setIsHeld] = useState(false);

  const stopListening = useCallback(async () => {
    playChime('stop');
    triggerHaptic();
    await onStopRecord();
  }, [onStopRecord]);

  const startListening = useCallback(async () => {
    isStartingRef.current = true;
    playChime('start');
    triggerHaptic();
    try {
      await onStartRecord();
    } finally {
      isStartingRef.current = false;
    }

    if (pendingStopRef.current) {
      pendingStopRef.current = false;
      isTapModeActiveRef.current = false;
      await stopListening();
    }
  }, [onStartRecord, stopListening]);

  // Synchronize internal gesture flags when parent transitions back out of listening
  useEffect(() => {
    if ((state === 'idle' || state === 'thinking') && !isStartingRef.current && !activeGestureRef.current) {
      isTapModeActiveRef.current = false;
      pendingStopRef.current = false;
      setIsHeld(false);
    }
  }, [state]);

  // Pointer Down (Mouse, Touch, Pen)
  const handlePointerDown = async (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (disabled || state === 'thinking') return;
    e.preventDefault();
    lastHandledInputTsRef.current = Date.now();

    // If currently listening and no hold gesture is active (e.g. tap-to-talk mode), tap stops recording
    if (state === 'listening' && !activeGestureRef.current) {
      isTapModeActiveRef.current = false;
      pendingStopRef.current = false;
      setIsHeld(false);
      await stopListening();
      return;
    }

    if (state === 'idle' || state === 'speaking') {
      if (isStartingRef.current) return;
      if (state === 'speaking') {
        onInterruptPlayback();
      }

      pointerStartTimeRef.current = Date.now();
      pointerIdRef.current = e.pointerId;
      activeGestureRef.current = true;
      isTapModeActiveRef.current = false;
      pendingStopRef.current = false;

      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic test events may omit pointer capture support
      }

      setIsHeld(true);
      await startListening();
    }
  };

  // Pointer Up
  const handlePointerUp = async (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || state === 'thinking') return;
    e.preventDefault();
    lastHandledInputTsRef.current = Date.now();

    if (pointerIdRef.current !== null) {
      try {
        e.currentTarget.releasePointerCapture(pointerIdRef.current);
      } catch {
        // Ignore if capture was already released
      }
      pointerIdRef.current = null;
    }

    if (!activeGestureRef.current) return;

    const duration = Date.now() - pointerStartTimeRef.current;
    activeGestureRef.current = false;
    setIsHeld(false);

    if (duration < 400) {
      // Short tap (<400ms): switch to tap-to-talk mode even if getUserMedia is still initializing
      isTapModeActiveRef.current = true;
      pendingStopRef.current = false;
    } else {
      isTapModeActiveRef.current = false;
      if (isStartingRef.current) {
        // Wait for startListening to finish, then stop immediately
        pendingStopRef.current = true;
      } else {
        await stopListening();
      }
    }
  };

  const handlePointerCancel = async () => {
    pointerIdRef.current = null;
    if (!activeGestureRef.current && !isHeld) return;

    activeGestureRef.current = false;
    setIsHeld(false);
    isTapModeActiveRef.current = false;

    if (isStartingRef.current) {
      pendingStopRef.current = true;
    } else if (state === 'listening') {
      await stopListening();
    }
  };

  // Keyboard accessibility: Space / Enter hold vs tap
  const handleKeyDown = async (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    if (e.repeat || disabled || state === 'thinking') return;
    e.preventDefault();
    lastHandledInputTsRef.current = Date.now();

    if (state === 'listening' && !activeGestureRef.current) {
      isTapModeActiveRef.current = false;
      pendingStopRef.current = false;
      setIsHeld(false);
      await stopListening();
      return;
    }

    if ((state === 'idle' || state === 'speaking') && !activeGestureRef.current && !isStartingRef.current) {
      if (state === 'speaking') {
        onInterruptPlayback();
      }
      pointerStartTimeRef.current = Date.now();
      activeGestureRef.current = true;
      isTapModeActiveRef.current = false;
      pendingStopRef.current = false;
      setIsHeld(true);
      await startListening();
    }
  };

  const handleKeyUp = async (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    if (!activeGestureRef.current) return;
    e.preventDefault();
    lastHandledInputTsRef.current = Date.now();

    const duration = Date.now() - pointerStartTimeRef.current;
    activeGestureRef.current = false;
    setIsHeld(false);

    if (duration < 400) {
      isTapModeActiveRef.current = true;
      pendingStopRef.current = false;
    } else {
      isTapModeActiveRef.current = false;
      if (isStartingRef.current) {
        pendingStopRef.current = true;
      } else {
        await stopListening();
      }
    }
  };

  // Screen-reader / assistive-tech click fallback when no pointer/key gesture preceded it
  const handleClick = async () => {
    if (disabled || state === 'thinking') return;
    if (Date.now() - lastHandledInputTsRef.current < 500) return;

    if (state === 'listening') {
      isTapModeActiveRef.current = false;
      setIsHeld(false);
      await stopListening();
    } else if (state === 'idle' || state === 'speaking') {
      if (state === 'speaking') {
        onInterruptPlayback();
      }
      isTapModeActiveRef.current = true;
      await startListening();
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isTapModeActiveRef.current = false;
      activeGestureRef.current = false;
      pendingStopRef.current = false;
    };
  }, []);

  // UI state styling
  let bgClass = 'bg-[#F49A27] text-[#164A45] shadow-xl';
  let iconName = 'mic';
  let captionText = t('btn_idle');
  let ringClass = '';

  if (state === 'listening') {
    bgClass = 'bg-[#0F5C63] text-white shadow-xl';
    iconName = 'mic';
    captionText = t('btn_listening');
    ringClass = 'ring-8 ring-secondary ring-offset-4 ring-offset-background animate-pulse';
  } else if (state === 'thinking') {
    bgClass = 'bg-[#F4EEE0] text-ink shadow-md';
    iconName = 'hourglass_empty';
    captionText = t('btn_thinking');
  } else if (state === 'speaking') {
    bgClass = 'bg-[#26775B] text-white shadow-xl';
    iconName = 'volume_up';
    captionText = t('btn_speaking');
    ringClass = 'ring-6 ring-emerald-300 ring-offset-2';
  }

  return (
    <div className="flex flex-col items-center justify-center w-full my-4 px-4 select-none">
      {/* Screen Reader Live Region */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {captionText}
      </div>

      {/* Colorful voice orb with soft concentric rings */}
      <div className="relative w-72 h-72 max-w-full flex items-center justify-center">
        <div className="absolute inset-0 rounded-full border-[3px] border-[#EFBF76]/80" aria-hidden="true" />
        <div className="absolute inset-[14px] rounded-full border-[3px] border-[#8EC8C2]/75" aria-hidden="true" />
        <div className="absolute inset-[28px] rounded-full border-[2px] border-primary/35" aria-hidden="true" />

      {/* Dominant Master Button */}
      <button
        type="button"
        role="button"
        aria-pressed={state === 'listening'}
        aria-label={`Vaani voice assistant button. Current state: ${captionText}`}
        disabled={disabled || state === 'thinking'}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onClick={handleClick}
        onContextMenu={(e) => e.preventDefault()}
        style={{
          touchAction: 'none',
          userSelect: 'none',
          WebkitTouchCallout: 'none',
        }}
        className={`relative z-10 w-56 h-56 rounded-full flex flex-col items-center justify-center gap-2 transition-all duration-200 cursor-pointer active:scale-95 focus:outline-none focus:ring-4 focus:ring-primary/40 ${bgClass} ${ringClass}`}
      >
        {/* Waveform / Visual Bars in Listening State */}
        {state === 'listening' ? (
          <div className="flex items-center gap-1.5 h-12" aria-hidden="true">
            {[0.4, 0.8, 1.0, 0.7, 0.9, 0.5, 0.3].map((multiplier, idx) => {
              const height = Math.max(12, Math.min(44, audioLevel * 50 * multiplier + 10));
              return (
                <div
                  key={idx}
                  style={{ height: `${height}px` }}
                  className="w-2 rounded-full bg-white transition-all duration-75"
                />
              );
            })}
          </div>
        ) : state === 'thinking' ? (
          /* Static 3 dots (no flashing) */
          <div className="flex items-center gap-2 h-12" aria-hidden="true">
            <span className="w-3 h-3 rounded-full bg-primary" />
            <span className="w-3 h-3 rounded-full bg-primary" />
            <span className="w-3 h-3 rounded-full bg-primary" />
          </div>
        ) : (
          <div className="w-[92px] h-[92px] rounded-full bg-white/30 flex items-center justify-center shadow-inner">
            <span className="material-symbols-outlined text-[54px]" aria-hidden="true">{iconName}</span>
          </div>
        )}

        {/* Caption beneath icon */}
        <span className="text-sm font-extrabold text-center px-5 leading-tight max-w-[190px]">
          {captionText}
        </span>
      </button>
      </div>

      {/* Subtext info */}
      <p className="text-sm text-muted mt-1 text-center max-w-xs leading-relaxed">
        {state === 'speaking'
          ? 'Tap the circle to stop listening and ask a question.'
          : state === 'listening'
          ? 'Speak now. Release to send, or tap again when you are done.'
          : 'Hold while you speak, or tap once to start and tap again to send.'}
      </p>
    </div>
  );
};
