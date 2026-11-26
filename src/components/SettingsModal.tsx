import React, { useRef, useState } from 'react';
import {
  X,
  Check,
  Globe,
  RotateCcw,
  Volume2,
  VolumeX,
  Volume1,
  Plus,
  Minus,
  ChevronDown,
} from 'lucide-react';
import type { AppSettings, AppLanguage, NotificationSoundType, SessionMode, TimerStatus } from '../types';
import { soundManager } from '../utils/audioChime';
import { useLanguage } from '../i18n/LanguageContext';

export interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSetting: <K extends keyof AppSettings>(key: K, val: AppSettings[K]) => void;
  cycleCount: number;
  timerMode?: SessionMode;
  timerStatus?: TimerStatus;
  onResetCycle: () => void;
  onResetTimer?: () => void;
}

type DurationKey = 'focusDuration' | 'breakDuration' | 'longBreakDuration';

const MODE_TO_DURATION_KEY: Record<SessionMode, DurationKey> = {
  focus: 'focusDuration',
  break: 'breakDuration',
  shortBreak: 'breakDuration',
  longBreak: 'longBreakDuration',
};

export const parseDurationInput = (raw: string, min: number, max: number, fallback: number): number => {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return fallback;
  return Math.min(max, Math.max(min, parseInt(trimmed, 10)));
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSetting,
  cycleCount,
  timerMode,
  timerStatus = 'idle',
  onResetCycle,
  onResetTimer,
}) => {
  const { language, setLanguage } = useLanguage();
  const [resetSuccess, setResetSuccess] = useState(false);
  const [isLangDropdownOpen, setIsLangDropdownOpen] = useState(false);
  const [editingDuration, setEditingDuration] = useState<DurationKey | null>(null);
  const [durationDraft, setDurationDraft] = useState('');
  const cancelEditRef = useRef(false);

  if (!isOpen) return null;

  const lockedDurationKey: DurationKey | null =
    timerStatus !== 'idle' && timerMode ? MODE_TO_DURATION_KEY[timerMode] : null;

  const handleLanguageChange = (lang: AppLanguage) => {
    setLanguage(lang);
    onUpdateSetting('language', lang);
  };

  const getDurationValue = (key: DurationKey) =>
    key === 'longBreakDuration' ? settings.longBreakDuration || 15 : settings[key];

  const handleDurationChange = (
    key: DurationKey,
    delta: number,
    min: number,
    max: number
  ) => {
    if (key === lockedDurationKey) return;
    const nextVal = Math.min(max, Math.max(min, getDurationValue(key) + delta));
    onUpdateSetting(key, nextVal);
  };

  const startDurationEdit = (key: DurationKey) => {
    if (key === lockedDurationKey) return;
    cancelEditRef.current = false;
    setEditingDuration(key);
    setDurationDraft(String(getDurationValue(key)));
  };

  const commitDurationEdit = (key: DurationKey, min: number, max: number) => {
    if (cancelEditRef.current || key === lockedDurationKey) {
      cancelEditRef.current = false;
      setEditingDuration(null);
      return;
    }
    const currentVal = getDurationValue(key);
    const nextVal = parseDurationInput(durationDraft, min, max, currentVal);
    if (nextVal !== currentVal) {
      onUpdateSetting(key, nextVal);
    }
    setEditingDuration(null);
  };

  const sessionFields: {
    key: DurationKey;
    label: string;
    step: number;
    min: number;
    max: number;
    ariaName: string;
  }[] = [
    {
      key: 'focusDuration',
      label: language === 'vi' ? 'Tập trung' : 'Focus',
      step: 5,
      min: 1,
      max: 90,
      ariaName: 'focus',
    },
    {
      key: 'breakDuration',
      label: language === 'vi' ? 'Nghỉ ngắn' : 'Short break',
      step: 1,
      min: 1,
      max: 30,
      ariaName: 'short break',
    },
    {
      key: 'longBreakDuration',
      label: language === 'vi' ? 'Nghỉ dài' : 'Long break',
      step: 5,
      min: 1,
      max: 60,
      ariaName: 'long break',
    },
  ];

  const handleResetCounters = () => {
    onResetCycle();
    if (onResetTimer) onResetTimer();
    setResetSuccess(true);
    setTimeout(() => setResetSuccess(false), 2200);
  };

  const handleSoundSelect = (sound: NotificationSoundType) => {
    onUpdateSetting('notificationSound', sound);
    soundManager.playNotification(sound, (settings.alarmVolume ?? 80) / 100);
  };

  const currentVolume = settings.alarmVolume ?? 80;

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value, 10);
    onUpdateSetting('alarmVolume', val);
  };

  const soundOptions: { id: NotificationSoundType; label: string }[] = [
    { id: 'chime', label: 'Chime' },
    { id: 'bell', label: 'Bell' },
    { id: 'digital', label: 'Digital' },
    { id: 'soft', label: 'Soft' },
    { id: 'wood', label: 'Wood' },
    { id: 'digitalSoft', label: 'Digital Soft' },
  ];

  const activeSound: NotificationSoundType = settings.notificationSound || 'bell';

  return (
    <div className="theme-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="theme-modal-card settings-modal-card" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="theme-modal-header">
          <h2 className="theme-modal-title">{language === 'vi' ? 'Cài đặt' : 'Settings'}</h2>
          <button
            type="button"
            className="theme-modal-close-btn"
            onClick={onClose}
            aria-label={language === 'vi' ? 'Đóng' : 'Close'}
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="theme-modal-body">
          {/* 1. Language Row */}
          <div className="settings-lang-dropdown-wrapper">
            <button
              type="button"
              className={`settings-lang-row-trigger ${isLangDropdownOpen ? 'open' : ''}`}
              onClick={() => setIsLangDropdownOpen((prev) => !prev)}
              aria-expanded={isLangDropdownOpen}
            >
              <div className="lang-trigger-left">
                <Globe size={16} className="lang-globe-icon" />
                <span className="lang-trigger-label">
                  {language === 'vi' ? 'Ngôn ngữ' : 'Language'}
                </span>
              </div>
              <div className="lang-trigger-right">
                <span className="lang-trigger-value">
                  {language === 'vi' ? 'Tiếng Việt' : 'English'}
                </span>
                <ChevronDown
                  size={15}
                  className={`lang-chevron-icon ${isLangDropdownOpen ? 'open' : ''}`}
                />
              </div>
            </button>

            {isLangDropdownOpen && (
              <div className="settings-lang-dropdown-menu">
                <button
                  type="button"
                  className={`lang-dropdown-item ${language === 'en' ? 'active' : ''}`}
                  onClick={() => {
                    handleLanguageChange('en');
                    setIsLangDropdownOpen(false);
                  }}
                >
                  <div className="lang-item-content">
                    <span className="lang-flag">🇺🇸</span>
                    <span className="lang-item-name">English</span>
                  </div>
                  {language === 'en' && (
                    <span className="lang-item-check" style={{ color: settings.accentColor }}>
                      <Check size={16} strokeWidth={2.5} />
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  className={`lang-dropdown-item ${language === 'vi' ? 'active' : ''}`}
                  onClick={() => {
                    handleLanguageChange('vi');
                    setIsLangDropdownOpen(false);
                  }}
                >
                  <div className="lang-item-content">
                    <span className="lang-flag">🇻🇳</span>
                    <span className="lang-item-name">Tiếng Việt</span>
                  </div>
                  {language === 'vi' && (
                    <span className="lang-item-check" style={{ color: settings.accentColor }}>
                      <Check size={16} strokeWidth={2.5} />
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* 2. Session Lengths (3 horizontal columns) */}
          <div className="theme-section">
            <div className="theme-section-header">
              <h3 className="theme-section-title">
                {language === 'vi' ? 'Thời lượng phiên' : 'Session lengths'}
              </h3>
            </div>

            <div className="settings-session-lengths-grid">
              {sessionFields.map((field) => {
                const val = getDurationValue(field.key);
                const isLocked = field.key === lockedDurationKey;
                const isEditing = editingDuration === field.key && !isLocked;
                return (
                  <div
                    key={field.key}
                    className={`session-col ${isLocked ? 'session-col-locked' : ''}`}
                    title={
                      isLocked
                        ? language === 'vi'
                          ? 'Đang chạy phiên này — dừng (Reset) để chỉnh'
                          : 'Active session — stop/reset to edit'
                        : undefined
                    }
                  >
                    <span className="session-col-title">{field.label}</span>
                    <div className="session-stepper">
                      <button
                        type="button"
                        className="session-stepper-btn"
                        onClick={() => handleDurationChange(field.key, -field.step, field.min, field.max)}
                        disabled={isLocked || val <= field.min}
                        aria-label={`Decrease ${field.ariaName}`}
                      >
                        <Minus size={13} />
                      </button>

                      {isEditing ? (
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={3}
                          className="session-stepper-input"
                          value={durationDraft}
                          autoFocus
                          aria-label={field.label}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) => setDurationDraft(e.target.value.replace(/\D/g, ''))}
                          onBlur={() => commitDurationEdit(field.key, field.min, field.max)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitDurationEdit(field.key, field.min, field.max);
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              cancelEditRef.current = true;
                              setEditingDuration(null);
                            }
                          }}
                        />
                      ) : (
                        <button
                          type="button"
                          className="session-stepper-val"
                          onClick={() => startDurationEdit(field.key)}
                          disabled={isLocked}
                          title={
                            isLocked
                              ? language === 'vi'
                                ? 'Khóa khi phiên đang chạy'
                                : 'Locked while session is active'
                              : language === 'vi'
                              ? 'Bấm để nhập số phút'
                              : 'Click to type minutes'
                          }
                          aria-label={`${field.label}: ${val} ${language === 'vi' ? 'phút' : 'min'}`}
                        >
                          {val} {language === 'vi' ? 'phút' : 'min'}
                        </button>
                      )}

                      <button
                        type="button"
                        className="session-stepper-btn"
                        onClick={() => handleDurationChange(field.key, field.step, field.min, field.max)}
                        disabled={isLocked || val >= field.max}
                        aria-label={`Increase ${field.ariaName}`}
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. Reset Current Counters */}
          <div className="settings-reset-row">
            <button
              type="button"
              className={`settings-reset-chip-btn ${resetSuccess ? 'success' : ''}`}
              onClick={handleResetCounters}
            >
              <RotateCcw size={14} className={resetSuccess ? 'spin-anim' : ''} />
              <span>
                {resetSuccess
                  ? (language === 'vi' ? 'Đã đặt lại ✓' : 'Reset done ✓')
                  : (language === 'vi' ? 'Đặt lại bộ đếm' : 'Reset current counters')}
              </span>
            </button>
            {cycleCount > 0 && (
              <span className="settings-cycle-badge">
                {language === 'vi' ? `Chu kỳ: ${cycleCount}` : `Cycle: ${cycleCount}`}
              </span>
            )}
          </div>

          {/* 4. Auto-start */}
          <div className="theme-section">
            <div className="settings-toggle-card">
              <div className="toggle-row">
                <span className="toggle-title">
                  {language === 'vi' ? 'Tự bắt đầu nghỉ' : 'Auto-start breaks'}
                </span>
                <button
                  type="button"
                  className={`settings-switch ${settings.autoStartBreaks ? 'active' : ''}`}
                  style={{
                    backgroundColor: settings.autoStartBreaks ? settings.accentColor : undefined,
                  }}
                  onClick={() => onUpdateSetting('autoStartBreaks', !settings.autoStartBreaks)}
                  role="switch"
                  aria-checked={Boolean(settings.autoStartBreaks)}
                >
                  <span className="switch-thumb" />
                </button>
              </div>

              <div className="toggle-divider" />

              <div className="toggle-row">
                <span className="toggle-title">
                  {language === 'vi' ? 'Tự bắt đầu tập trung' : 'Auto-start focus'}
                </span>
                <button
                  type="button"
                  className={`settings-switch ${settings.autoStartFocus ? 'active' : ''}`}
                  style={{
                    backgroundColor: settings.autoStartFocus ? settings.accentColor : undefined,
                  }}
                  onClick={() => onUpdateSetting('autoStartFocus', !settings.autoStartFocus)}
                  role="switch"
                  aria-checked={Boolean(settings.autoStartFocus)}
                >
                  <span className="switch-thumb" />
                </button>
              </div>
            </div>
          </div>

          {/* 5. Alarm */}
          <div className="theme-section">
            <div className="settings-alarm-card">
              <div className="toggle-row">
                <span className="toggle-title">
                  {language === 'vi' ? 'Âm báo' : 'Alarm'}
                </span>
                <button
                  type="button"
                  className={`settings-switch ${settings.soundEnabled ? 'active' : ''}`}
                  style={{
                    backgroundColor: settings.soundEnabled ? settings.accentColor : undefined,
                  }}
                  onClick={() => onUpdateSetting('soundEnabled', !settings.soundEnabled)}
                  role="switch"
                  aria-checked={settings.soundEnabled}
                >
                  <span className="switch-thumb" />
                </button>
              </div>

              <div className="sound-chips-row">
                {soundOptions.map((opt) => {
                  const isSelected = activeSound === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`sound-chip-btn ${isSelected ? 'selected' : ''}`}
                      onClick={() => handleSoundSelect(opt.id)}
                      disabled={!settings.soundEnabled}
                      style={
                        isSelected && settings.soundEnabled && settings.accentColor
                          ? {
                              borderColor: settings.accentColor,
                              backgroundColor: `${settings.accentColor}24`,
                            }
                          : undefined
                      }
                    >
                      <span className="sound-chip-title">{opt.label}</span>
                      {isSelected && (
                        <span
                          className="sound-chip-check"
                          style={{ backgroundColor: settings.accentColor }}
                        >
                          <Check size={10} strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 6. Volume Control at Bottom */}
          <div className="settings-volume-footer">
            <div className="volume-label-row">
              <div className="volume-label-left">
                {currentVolume === 0 ? (
                  <VolumeX size={15} />
                ) : currentVolume < 50 ? (
                  <Volume1 size={15} />
                ) : (
                  <Volume2 size={15} />
                )}
                <span className="volume-title">
                  {language === 'vi' ? 'Âm lượng' : 'Volume'}
                </span>
              </div>
              <span className="volume-val-badge">{currentVolume}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={currentVolume}
              onChange={handleVolumeChange}
              disabled={!settings.soundEnabled}
              className="settings-volume-slider"
              style={{
                accentColor: settings.accentColor,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
