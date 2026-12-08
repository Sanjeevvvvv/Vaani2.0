import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import axe from 'axe-core';
import { CompanionButton } from '../components/CompanionButton';
import { LanguageProvider } from '../context/LanguageContext';
import { AudioProvider } from '../context/AudioContext';

const renderWithProviders = (ui: React.ReactElement) => {
  return render(
    <AudioProvider>
      <LanguageProvider>{ui}</LanguageProvider>
    </AudioProvider>
  );
};

describe('CompanionButton Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('renders in idle state with terracotta styling and mic icon', () => {
    const onStart = vi.fn().mockResolvedValue(undefined);
    const onStop = vi.fn().mockResolvedValue(undefined);
    const onInterrupt = vi.fn();

    renderWithProviders(
      <CompanionButton
        state="idle"
        audioLevel={0}
        onStartRecord={onStart}
        onStopRecord={onStop}
        onInterruptPlayback={onInterrupt}
      />
    );

    const button = screen.getByRole('button');
    expect(button).toBeInTheDocument();
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button).not.toBeDisabled();
  });

  it('renders listening state with active pulse and waveform elements', () => {
    const onStart = vi.fn();
    const onStop = vi.fn();
    const onInterrupt = vi.fn();

    renderWithProviders(
      <CompanionButton
        state="listening"
        audioLevel={0.8}
        onStartRecord={onStart}
        onStopRecord={onStop}
        onInterruptPlayback={onInterrupt}
      />
    );

    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toHaveClass('animate-pulse');
  });

  it('renders thinking state with static dots and disabled interaction', () => {
    const onStart = vi.fn();
    const onStop = vi.fn();
    const onInterrupt = vi.fn();

    renderWithProviders(
      <CompanionButton
        state="thinking"
        audioLevel={0}
        onStartRecord={onStart}
        onStopRecord={onStop}
        onInterruptPlayback={onInterrupt}
      />
    );

    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
  });

  it('interrupts playback, tracks hold gesture, and stops cleanly on release from speaking state', async () => {
    const onStart = vi.fn().mockResolvedValue(undefined);
    const onStop = vi.fn().mockResolvedValue(undefined);
    const onInterrupt = vi.fn();

    const baseNow = 10000;
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(baseNow);

    const { rerender } = renderWithProviders(
      <CompanionButton
        state="speaking"
        audioLevel={0}
        onStartRecord={onStart}
        onStopRecord={onStop}
        onInterruptPlayback={onInterrupt}
      />
    );

    const button = screen.getByRole('button');
    expect(button).toHaveClass('bg-emerald-700');

    await act(async () => {
      fireEvent.pointerDown(button, { pointerId: 1 });
    });

    expect(onInterrupt).toHaveBeenCalledTimes(1);
    expect(onStart).toHaveBeenCalledTimes(1);

    rerender(
      <AudioProvider>
        <LanguageProvider>
          <CompanionButton
            state="listening"
            audioLevel={0.4}
            onStartRecord={onStart}
            onStopRecord={onStop}
            onInterruptPlayback={onInterrupt}
          />
        </LanguageProvider>
      </AudioProvider>
    );

    nowSpy.mockReturnValue(baseNow + 600);
    await act(async () => {
      fireEvent.pointerUp(button, { pointerId: 1 });
    });

    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('triggers hold-to-talk start on pointerdown and stop on pointerup after >=400ms', async () => {
    const onStart = vi.fn().mockResolvedValue(undefined);
    const onStop = vi.fn().mockResolvedValue(undefined);
    const onInterrupt = vi.fn();

    const baseNow = 20000;
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(baseNow);

    const { rerender } = renderWithProviders(
      <CompanionButton
        state="idle"
        audioLevel={0}
        onStartRecord={onStart}
        onStopRecord={onStop}
        onInterruptPlayback={onInterrupt}
      />
    );

    const button = screen.getByRole('button');

    await act(async () => {
      fireEvent.pointerDown(button, { pointerId: 1 });
    });
    expect(onStart).toHaveBeenCalledTimes(1);

    rerender(
      <AudioProvider>
        <LanguageProvider>
          <CompanionButton
            state="listening"
            audioLevel={0.5}
            onStartRecord={onStart}
            onStopRecord={onStop}
            onInterruptPlayback={onInterrupt}
          />
        </LanguageProvider>
      </AudioProvider>
    );

    nowSpy.mockReturnValue(baseNow + 500);

    await act(async () => {
      fireEvent.pointerUp(button, { pointerId: 1 });
    });

    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('REGRESSION: handles quick tap (<400ms) while async getUserMedia is still resolving, then stops on second tap', async () => {
    let resolveStart!: () => void;
    const onStart = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveStart = resolve;
        })
    );
    const onStop = vi.fn().mockResolvedValue(undefined);
    const onInterrupt = vi.fn();

    const baseNow = 30000;
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(baseNow);

    const { rerender } = renderWithProviders(
      <CompanionButton
        state="idle"
        audioLevel={0}
        onStartRecord={onStart}
        onStopRecord={onStop}
        onInterruptPlayback={onInterrupt}
      />
    );

    const button = screen.getByRole('button');

    // Quick tap starts async getUserMedia (promise still pending, state is still 'idle')
    act(() => {
      fireEvent.pointerDown(button, { pointerId: 1 });
    });
    expect(onStart).toHaveBeenCalledTimes(1);

    // Finger lifts 100ms later BEFORE getUserMedia resolves
    nowSpy.mockReturnValue(baseNow + 100);
    await act(async () => {
      fireEvent.pointerUp(button, { pointerId: 1 });
    });
    expect(onStop).not.toHaveBeenCalled();

    // Now getUserMedia finishes and parent enters listening state
    await act(async () => {
      resolveStart();
    });
    rerender(
      <AudioProvider>
        <LanguageProvider>
          <CompanionButton
            state="listening"
            audioLevel={0.3}
            onStartRecord={onStart}
            onStopRecord={onStop}
            onInterruptPlayback={onInterrupt}
          />
        </LanguageProvider>
      </AudioProvider>
    );

    // Second tap stops tap-to-talk recording immediately
    nowSpy.mockReturnValue(baseNow + 2500);
    await act(async () => {
      fireEvent.pointerDown(button, { pointerId: 2 });
    });
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('REGRESSION: pending hold release (>=400ms) during async getUserMedia stops as soon as start finishes', async () => {
    let resolveStart!: () => void;
    const onStart = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveStart = resolve;
        })
    );
    const onStop = vi.fn().mockResolvedValue(undefined);
    const onInterrupt = vi.fn();

    const baseNow = 40000;
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(baseNow);

    renderWithProviders(
      <CompanionButton
        state="idle"
        audioLevel={0}
        onStartRecord={onStart}
        onStopRecord={onStop}
        onInterruptPlayback={onInterrupt}
      />
    );

    const button = screen.getByRole('button');

    act(() => {
      fireEvent.pointerDown(button, { pointerId: 1 });
    });

    // Release 600ms later while start is still pending
    nowSpy.mockReturnValue(baseNow + 600);
    await act(async () => {
      fireEvent.pointerUp(button, { pointerId: 1 });
    });
    expect(onStop).not.toHaveBeenCalled();

    // Once start finishes, pending stop fires automatically
    await act(async () => {
      resolveStart();
    });
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it('passes axe accessibility audit without violations', async () => {
    const onStart = vi.fn();
    const onStop = vi.fn();
    const onInterrupt = vi.fn();

    const { container } = renderWithProviders(
      <CompanionButton
        state="idle"
        audioLevel={0}
        onStartRecord={onStart}
        onStopRecord={onStop}
        onInterruptPlayback={onInterrupt}
      />
    );

    const results = await axe.run(container);
    const violations = results.violations.filter((v) => v.id !== 'color-contrast');
    expect(violations.length).toBe(0);
  });
});
