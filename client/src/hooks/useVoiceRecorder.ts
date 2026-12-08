import { useState, useRef, useCallback, useEffect } from 'react';

export interface RecordedAudioResult {
  blob: Blob;
  base64: string;
  mimeType: string;
  durationMs: number;
}

export interface UseVoiceRecorderOptions {
  /** Invoked when silence detection or the 30s cap stops recording automatically. */
  onAutoStop?: (result: RecordedAudioResult | null) => void;
}

export interface UseVoiceRecorderReturn {
  isRecording: boolean;
  audioLevel: number; // 0 to 1 for visualizer
  startRecording: () => Promise<boolean>;
  stopRecording: () => Promise<RecordedAudioResult | null>;
  isSupported: boolean;
  isBlocked: boolean;
  error: string | null;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : '');
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(blob);
  });
}

export function useVoiceRecorder(options: UseVoiceRecorderOptions = {}): UseVoiceRecorderReturn {
  const [isRecording, setIsRecording] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [isBlocked, setIsBlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onAutoStopRef = useRef(options.onAutoStop);
  onAutoStopRef.current = options.onAutoStop;

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const maxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordStartTimestampRef = useRef<number>(0);

  const isStartingRef = useRef<boolean>(false);
  const cancelStartRef = useRef<boolean>(false);
  const manualStopRequestedRef = useRef<boolean>(false);
  const stopPromiseRef = useRef<Promise<RecordedAudioResult | null> | null>(null);
  const stopResolverRef = useRef<((value: RecordedAudioResult | null) => void) | null>(null);

  const isSupported =
    typeof window !== 'undefined' &&
    Boolean(navigator?.mediaDevices?.getUserMedia) &&
    Boolean(window.MediaRecorder);

  const cleanupAudio = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (maxTimerRef.current) {
      clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    analyserRef.current = null;
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      if (typeof audioCtxRef.current.close === 'function') {
        audioCtxRef.current.close().catch(() => {});
      }
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const triggerRecorderStop = useCallback((recorder: MediaRecorder) => {
    if (recorder.state === 'inactive') return;
    try {
      if (typeof recorder.requestData === 'function') {
        recorder.requestData();
      }
    } catch {
      // Some implementations throw if requestData is called immediately before stop
    }
    try {
      recorder.stop();
    } catch {
      cleanupAudio();
      setIsRecording(false);
    }
  }, [cleanupAudio]);

  const startRecording = useCallback(async (): Promise<boolean> => {
    if (isStartingRef.current || mediaRecorderRef.current?.state === 'recording') {
      return true;
    }

    setError(null);
    setIsBlocked(false);
    audioChunksRef.current = [];
    cancelStartRef.current = false;
    manualStopRequestedRef.current = false;

    if (!isSupported) {
      setError('Voice recording is not supported on this browser.');
      return false;
    }

    isStartingRef.current = true;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      // If caller cancelled or released before getUserMedia resolved, tear down immediately
      if (cancelStartRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        isStartingRef.current = false;
        setIsRecording(false);
        return false;
      }

      streamRef.current = stream;

      const mimeCandidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      let selectedMime = '';
      if (typeof MediaRecorder.isTypeSupported === 'function') {
        selectedMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
      }

      const recorder = selectedMime
        ? new MediaRecorder(stream, { mimeType: selectedMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      // Attach onstop upfront so both manual stops and silence/max-duration auto-stops finalize cleanly
      stopPromiseRef.current = new Promise<RecordedAudioResult | null>((resolve) => {
        stopResolverRef.current = resolve;
      });

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || selectedMime || 'audio/webm';
        const durationMs =
          recordStartTimestampRef.current > 0
            ? Date.now() - recordStartTimestampRef.current
            : 0;
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        const wasManualStop = manualStopRequestedRef.current;

        mediaRecorderRef.current = null;
        cleanupAudio();
        setIsRecording(false);

        let result: RecordedAudioResult | null = null;
        if (audioBlob.size > 0) {
          const base64Data = await blobToBase64(audioBlob);
          if (base64Data) {
            result = { blob: audioBlob, base64: base64Data, mimeType, durationMs };
          }
        }

        const resolver = stopResolverRef.current;
        stopResolverRef.current = null;
        stopPromiseRef.current = null;
        if (resolver) {
          resolver(result);
        }

        if (!wasManualStop && onAutoStopRef.current) {
          onAutoStopRef.current(result);
        }
      };

      // Stop gracefully if mic track is revoked externally
      stream.getTracks().forEach((track) => {
        track.onended = () => {
          if (mediaRecorderRef.current?.state === 'recording') {
            triggerRecorderStop(mediaRecorderRef.current);
          }
        };
      });

      // Set up AudioContext Analyser for real-time waveform & silence detection
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        try {
          const audioCtx = new AudioCtx();
          if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
          }
          audioCtxRef.current = audioCtx;
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          analyserRef.current = analyser;

          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          let speechDetected = false;

          const checkAudioLevels = () => {
            if (!analyserRef.current) return;
            analyserRef.current.getByteFrequencyData(dataArray);

            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) {
              sum += dataArray[i] * dataArray[i];
            }
            const rms = Math.sqrt(sum / dataArray.length) / 255;
            setAudioLevel(Math.min(1, rms * 2.5));

            // Voice activity & silence detection
            if (rms > 0.045) {
              speechDetected = true;
              if (silenceTimerRef.current) {
                clearTimeout(silenceTimerRef.current);
                silenceTimerRef.current = null;
              }
            } else if (speechDetected && !silenceTimerRef.current) {
              silenceTimerRef.current = setTimeout(() => {
                if (mediaRecorderRef.current?.state === 'recording') {
                  triggerRecorderStop(mediaRecorderRef.current);
                }
              }, 2200);
            }

            animFrameRef.current = requestAnimationFrame(checkAudioLevels);
          };

          checkAudioLevels();
        } catch {
          // Waveform/silence detection is progressive enhancement; continue recording
        }
      }

      // Hard safety cap: auto-stop after 30 seconds maximum
      maxTimerRef.current = setTimeout(() => {
        if (mediaRecorderRef.current?.state === 'recording') {
          triggerRecorderStop(mediaRecorderRef.current);
        }
      }, 30000);

      recordStartTimestampRef.current = Date.now();
      recorder.start(250);
      isStartingRef.current = false;
      setIsRecording(true);
      return true;
    } catch (err: any) {
      isStartingRef.current = false;
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setIsBlocked(true);
        setError('Microphone permission was denied. You can still use buttons or type below.');
      } else {
        setError('Could not access microphone.');
      }
      cleanupAudio();
      setIsRecording(false);
      return false;
    }
  }, [cleanupAudio, isSupported, triggerRecorderStop]);

  const stopRecording = useCallback(async (): Promise<RecordedAudioResult | null> => {
    manualStopRequestedRef.current = true;

    if (isStartingRef.current) {
      cancelStartRef.current = true;
      return null;
    }

    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      // Wait for an already-triggered auto-stop finalization if one is in flight
      if (stopPromiseRef.current) {
        return stopPromiseRef.current;
      }
      cleanupAudio();
      setIsRecording(false);
      return null;
    }

    const pendingPromise = stopPromiseRef.current;
    triggerRecorderStop(recorder);
    return pendingPromise ? pendingPromise : null;
  }, [cleanupAudio, triggerRecorderStop]);

  useEffect(() => {
    return () => {
      cancelStartRef.current = true;
      if (mediaRecorderRef.current?.state === 'recording') {
        manualStopRequestedRef.current = true;
        try {
          mediaRecorderRef.current.stop();
        } catch {}
      }
      cleanupAudio();
    };
  }, [cleanupAudio]);

  return {
    isRecording,
    audioLevel,
    startRecording,
    stopRecording,
    isSupported,
    isBlocked,
    error,
  };
}
