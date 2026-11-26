import React, { useLayoutEffect, useRef } from 'react';
import type { SessionMode, TimerStatus } from '../types';
import { Flame, Coffee, Eye } from 'lucide-react';
import {
  getRemainingRatio,
  getRingStartRotation,
  getRingStrokeState,
} from '../utils/timerRing';

// Defer 3D Three.js particle orb so initial SVG timer ring paints instantly without WebGL overhead
const Focus3DOrb = React.lazy(() => import('./Focus3DOrb').then(m => ({ default: m.Focus3DOrb })));

interface TimerDisplayProps {
  mode: SessionMode;
  status: TimerStatus;
  cycleCount?: number;
  progress: number;
  timeLeft?: number;
  totalSeconds?: number;
  formattedTime: string;
  isAwake: boolean;
  accentColor?: string;
  t: (key: any) => string;
}

export const TimerDisplay: React.FC<TimerDisplayProps> = ({
  mode,
  status,
  cycleCount = 0,
  progress,
  timeLeft,
  totalSeconds,
  formattedTime,
  isAwake,
  accentColor = '#6366F1',
  t,
}) => {
  // SVG Ring geometry
  const size = 300;
  const strokeWidth = 9;
  const center = size / 2;
  const radius = center - 20;
  const circumference = 2 * Math.PI * radius;
  const ringStartRotation = getRingStartRotation(circumference, strokeWidth);

  const effectiveTotal = totalSeconds !== undefined ? totalSeconds : 1;
  const effectiveRemaining =
    timeLeft !== undefined && totalSeconds !== undefined
      ? timeLeft
      : Math.max(0, Math.min(1, 1 - progress));
  const discreteRemainingRatio = getRemainingRatio(effectiveRemaining, effectiveTotal);

  const progressCircleRef = useRef<SVGCircleElement | null>(null);
  const displayedRemainingRef = useRef<number>(effectiveRemaining);
  const prevMetaRef = useRef({
    mode,
    status,
    timeLeft: effectiveRemaining,
    totalSeconds: effectiveTotal,
  });

  // Drive circular progress smoothly from 100% -> 0% via requestAnimationFrame while running,
  // freeze immediately on pause, and reset to 100% on idle / reset / session switch.
  useLayoutEffect(() => {
    const applyRatio = (ratio: number) => {
      const el = progressCircleRef.current;
      if (!el) return;
      const { strokeDashoffset, strokeOpacity } = getRingStrokeState(
        ratio,
        circumference,
        strokeWidth
      );
      el.style.strokeDashoffset = `${strokeDashoffset}`;
      el.style.strokeOpacity = `${strokeOpacity}`;
    };

    const prev = prevMetaRef.current;
    const isNewSessionOrReset =
      status === 'idle' ||
      mode !== prev.mode ||
      effectiveTotal !== prev.totalSeconds ||
      effectiveRemaining > prev.timeLeft;

    prevMetaRef.current = {
      mode,
      status,
      timeLeft: effectiveRemaining,
      totalSeconds: effectiveTotal,
    };

    if (status === 'idle') {
      displayedRemainingRef.current = effectiveRemaining;
      applyRatio(getRemainingRatio(effectiveRemaining, effectiveTotal));
      return;
    }

    if (status === 'paused') {
      if (isNewSessionOrReset) {
        displayedRemainingRef.current = effectiveRemaining;
      } else {
        const minAllowed = Math.max(0, effectiveRemaining - 1);
        displayedRemainingRef.current = Math.min(
          effectiveRemaining,
          Math.max(minAllowed, displayedRemainingRef.current)
        );
      }
      applyRatio(getRemainingRatio(displayedRemainingRef.current, effectiveTotal));
      return;
    }

    // status === 'running'
    const minTickFloor = Math.max(0, effectiveRemaining - 1);
    const drifted = Math.abs(displayedRemainingRef.current - effectiveRemaining) > 1.25;
    const fromRemaining =
      isNewSessionOrReset || drifted
        ? effectiveRemaining
        : Math.min(effectiveRemaining, Math.max(minTickFloor, displayedRemainingRef.current));
    const toRemaining = minTickFloor;

    displayedRemainingRef.current = fromRemaining;
    applyRatio(getRemainingRatio(fromRemaining, effectiveTotal));

    if (fromRemaining <= toRemaining) {
      return;
    }

    const tickStart = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const elapsedFrac = Math.min(1, Math.max(0, (now - tickStart) / 1000));
      const currentRemaining = fromRemaining + (toRemaining - fromRemaining) * elapsedFrac;
      displayedRemainingRef.current = currentRemaining;
      applyRatio(getRemainingRatio(currentRemaining, effectiveTotal));

      if (elapsedFrac < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [status, effectiveRemaining, effectiveTotal, mode, circumference, strokeWidth]);

  const isFocus = mode === 'focus';
  const isLongBreak = mode === 'longBreak';

  return (
    <div className={`timer-display-container ${isFocus ? 'mode-focus' : isLongBreak ? 'mode-long-break' : 'mode-break'} status-${status}`}>
      {/* 3D Ambient Orb layer with dynamic accent color (async lazy loaded) */}
      <div className="orb-backdrop">
        <React.Suspense fallback={null}>
          <Focus3DOrb
            mode={mode}
            status={status}
            progress={progress}
            accentColor={isLongBreak ? '#F59E0B' : accentColor}
          />
        </React.Suspense>
      </div>

      {/* SVG Circular Progress Ring (drains 100% -> 0% based on remaining / total) */}
      <svg
        className="timer-svg-ring"
        viewBox={`0 0 ${size} ${size}`}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(discreteRemainingRatio * 100)}
      >
        {/* Subtle contrast backing ring for clarity over bright/dark wallpapers */}
        <circle
          className="timer-ring-halo"
          cx={center}
          cy={center}
          r={radius}
          strokeWidth={strokeWidth + 4}
          fill="none"
        />

        {/* Outer track background */}
        <circle
          className="timer-ring-track"
          cx={center}
          cy={center}
          r={radius}
          strokeWidth={strokeWidth}
          fill="none"
        />

        {/* Smooth Draining Progress Ring (follows selected accentColor) */}
        <circle
          ref={progressCircleRef}
          className="timer-ring-progress"
          cx={center}
          cy={center}
          r={radius}
          strokeWidth={strokeWidth}
          stroke={accentColor}
          strokeDasharray={circumference}
          strokeLinecap="round"
          fill="none"
          transform={`rotate(${ringStartRotation} ${center} ${center})`}
        />
      </svg>

      {/* Center Digital Readout & State Badges */}
      <div className="timer-center-content">
        {/* Status Pill with Cycle Fraction */}
        <div className={`session-pill ${isFocus ? 'pill-focus' : isLongBreak ? 'pill-long-break' : 'pill-break'}`}>
          {isFocus ? (
            <>
              <Flame size={15} className="pill-icon animate-pulse" />
              <span>{t('focusSession')}</span>
            </>
          ) : isLongBreak ? (
            <>
              <Coffee size={15} className="pill-icon text-amber-500" />
              <span>{t('longBreakSession')}</span>
            </>
          ) : (
            <>
              <Coffee size={15} className="pill-icon" />
              <span>{t('shortBreakSession')}</span>
            </>
          )}
        </div>

        {/* Pomodoro 4-session Cycle Dots */}
        <div className="cycle-progress-badge" title={`${t('cycleLabel')}: ${cycleCount}/4`}>
          <div className="cycle-dots-row">
            {[1, 2, 3, 4].map((step) => {
              const isFilled = step <= cycleCount;
              const isNext = step === cycleCount + 1 && isFocus;
              return (
                <span
                  key={step}
                  className={`cycle-dot ${isFilled ? 'filled' : ''} ${isNext ? 'current' : ''}`}
                />
              );
            })}
          </div>
          <span className="cycle-number">{cycleCount}/4</span>
        </div>

        {/* Giant Countdown Digits */}
        <div className="time-digits" aria-live="polite">
          {formattedTime}
        </div>



        {/* Keep Awake micro-indicator */}
        {isAwake && status === 'running' && (
          <div className="keep-awake-badge" title={t('keepAwakeActive')}>
            <Eye size={12} />
            <span>{t('keepAwakeActive')}</span>
          </div>
        )}
      </div>
    </div>
  );
};
