import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder';

describe('useVoiceRecorder Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('records audio and resolves base64 payload on manual stopRecording', async () => {
    class WorkingRecorder {
      state = 'inactive';
      mimeType = 'audio/webm;codecs=opus';
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      start = vi.fn(() => {
        this.state = 'recording';
      });
      requestData = vi.fn(() => {
        if (this.ondataavailable) {
          this.ondataavailable({ data: new Blob(['hello-audio'], { type: this.mimeType }) });
        }
      });
      stop = vi.fn(() => {
        this.state = 'inactive';
        if (this.onstop) this.onstop();
      });
      static isTypeSupported = vi.fn().mockReturnValue(true);
    }
    (window as any).MediaRecorder = WorkingRecorder;
    navigator.mediaDevices.getUserMedia = vi.fn().mockResolvedValue({
      getTracks: () => [{ stop: vi.fn(), onended: null }],
    });

    const onAutoStop = vi.fn();
    const { result } = renderHook(() => useVoiceRecorder({ onAutoStop }));

    await act(async () => {
      const started = await result.current.startRecording();
      expect(started).toBe(true);
    });
    expect(result.current.isRecording).toBe(true);

    let recorded: Awaited<ReturnType<typeof result.current.stopRecording>> = null;
    await act(async () => {
      recorded = await result.current.stopRecording();
    });

    expect(result.current.isRecording).toBe(false);
    expect(recorded).not.toBeNull();
    expect(recorded!.base64.length).toBeGreaterThan(0);
    expect(recorded!.mimeType).toContain('audio/webm');
    // Manual stop should not double-fire onAutoStop
    expect(onAutoStop).not.toHaveBeenCalled();
  });

  it('REGRESSION: auto-stop finalizes audio upfront and notifies onAutoStop', async () => {
    let instance!: any;
    class AutoStopRecorder {
      state = 'inactive';
      mimeType = 'audio/webm';
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      constructor() {
        instance = this;
      }
      start = vi.fn(() => {
        this.state = 'recording';
      });
      stop = vi.fn(() => {
        this.state = 'inactive';
        if (this.ondataavailable) {
          this.ondataavailable({ data: new Blob(['auto-stopped-chunk'], { type: this.mimeType }) });
        }
        if (this.onstop) this.onstop();
      });
      static isTypeSupported = vi.fn().mockReturnValue(true);
    }
    (window as any).MediaRecorder = AutoStopRecorder;
    navigator.mediaDevices.getUserMedia = vi.fn().mockResolvedValue({
      getTracks: () => [{ stop: vi.fn(), onended: null }],
    });

    const onAutoStop = vi.fn();
    const { result } = renderHook(() => useVoiceRecorder({ onAutoStop }));

    await act(async () => {
      await result.current.startRecording();
    });

    // Simulate OS track end / silence timer triggering recorder.stop() directly
    await act(async () => {
      instance.stop();
    });

    await vi.waitFor(() => {
      expect(onAutoStop).toHaveBeenCalledTimes(1);
    });
    expect(result.current.isRecording).toBe(false);
    expect(onAutoStop.mock.calls[0][0]?.base64.length).toBeGreaterThan(0);
  });

  it('sets isBlocked when microphone permission is denied', async () => {
    const deniedErr = new Error('Permission denied');
    deniedErr.name = 'NotAllowedError';
    navigator.mediaDevices.getUserMedia = vi.fn().mockRejectedValue(deniedErr);

    const { result } = renderHook(() => useVoiceRecorder());

    await act(async () => {
      const started = await result.current.startRecording();
      expect(started).toBe(false);
    });

    expect(result.current.isBlocked).toBe(true);
    expect(result.current.isRecording).toBe(false);
  });

  it('aborts cleanly when stopRecording is called before getUserMedia resolves', async () => {
    const trackStop = vi.fn();
    let resolveMedia!: (stream: MediaStream) => void;
    navigator.mediaDevices.getUserMedia = vi.fn().mockImplementation(
      () =>
        new Promise<MediaStream>((resolve) => {
          resolveMedia = resolve;
        })
    );

    const { result } = renderHook(() => useVoiceRecorder());

    let startPromise!: Promise<boolean>;
    act(() => {
      startPromise = result.current.startRecording();
    });

    // Cancel before permission/stream resolves
    await act(async () => {
      const res = await result.current.stopRecording();
      expect(res).toBeNull();
    });

    // Stream resolves later -> track must be stopped immediately
    let started = true;
    await act(async () => {
      resolveMedia({ getTracks: () => [{ stop: trackStop, onended: null }] } as unknown as MediaStream);
      started = await startPromise;
    });

    expect(started).toBe(false);
    expect(trackStop).toHaveBeenCalledTimes(1);
    expect(result.current.isRecording).toBe(false);
  });
});
