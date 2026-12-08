import React, { useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { useAudio } from '../context/AudioContext';
import { LANGUAGES } from '../utils/translations';
import { LanguageCode } from '../types';

export const LanguageModal: React.FC = () => {
  const { currentLanguage, changeLanguage, showLanguageGrid, setShowLanguageGrid } =
    useLanguage();
  const { speak } = useAudio();
  const [selectedLang, setSelectedLang] = useState<LanguageCode>(
    currentLanguage === 'none' ? 'en' : currentLanguage
  );

  if (!showLanguageGrid) return null;

  const handleTileClick = (langCode: LanguageCode) => {
    setSelectedLang(langCode);
    const greeting = LANGUAGES[langCode]?.greetingSnippet || LANGUAGES[langCode]?.greeting;
    speak(greeting, langCode);
  };

  const handleConfirm = () => {
    changeLanguage(selectedLang, true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lang-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-xs"
    >
      <div className="w-full max-w-md bg-surface rounded-20 shadow-2xl p-5 border border-outline-variant/30 flex flex-col max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-surface-container-high">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-primary-container text-on-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">translate</span>
            </div>
            <div>
              <h2 id="lang-modal-title" className="font-bold text-lg text-primary leading-tight">
                భాషను ఎంచుకోండి • Choose Language
              </h2>
              <p className="text-xs text-muted">
                Tap speaker to hear greeting aloud
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowLanguageGrid(false)}
            className="w-9 h-9 rounded-full bg-surface-container-high hover:bg-surface-container-highest flex items-center justify-center text-ink active:scale-95"
            aria-label="Close language selector"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* 8 Regional Language Tiles Grid */}
        <div className="grid grid-cols-2 gap-3 my-4">
          {(Object.keys(LANGUAGES) as LanguageCode[]).map((code, index) => {
            const info = LANGUAGES[code];
            const isSelected = selectedLang === code;
            const tileColors = [
              'bg-[#FFF0D7]',
              'bg-[#DDF4EB]',
              'bg-[#EAE6FF]',
              'bg-[#FFE2E5]',
              'bg-[#DFF1FC]',
              'bg-[#FBE7D9]',
              'bg-[#E5F2D8]',
              'bg-[#FCE8F3]',
            ];

            return (
              <button
                key={code}
                type="button"
                onClick={() => handleTileClick(code)}
                aria-pressed={isSelected}
                aria-label={`Choose ${info.name}. Tap to hear a greeting.`}
                className={`relative flex flex-col justify-between p-4 rounded-[24px] min-h-[142px] border-2 text-left transition-all active:scale-[0.98] ${
                  isSelected
                    ? `${tileColors[index % tileColors.length]} border-primary shadow-md ring-2 ring-primary/15`
                    : `${tileColors[index % tileColors.length]} border-white/80 hover:border-primary/40 shadow-sm`
                }`}
              >
                {/* Selection & Speaker Row */}
                <div className="flex items-center justify-between w-full mb-2">
                  {isSelected ? (
                    <span className="flex items-center gap-1 bg-primary text-on-primary text-[11px] font-bold px-2 py-0.5 rounded-full shadow-xs">
                      <span className="material-symbols-outlined text-[13px]">check_circle</span>
                      <span>ఎంపికైంది</span>
                    </span>
                  ) : (
                    <span />
                  )}

                  <span
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                      isSelected ? 'bg-primary text-on-primary shadow-sm' : 'bg-white/80 text-primary'
                    }`}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined text-[20px]">volume_up</span>
                  </span>
                </div>

                {/* Language Name */}
                <div className="mt-auto">
                  <span
                    className={`font-bold text-xl block leading-tight ${
                      isSelected ? 'text-primary' : 'text-ink'
                    }`}
                  >
                    {info.nativeName}
                  </span>
                  <span className="text-xs text-muted font-medium">{info.name}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Tactile Confirm Button */}
        <button
          type="button"
          onClick={handleConfirm}
          className="w-full min-h-btn rounded-full bg-primary hover:bg-primary-hover text-on-primary font-bold text-base flex items-center justify-center gap-2 shadow-md active:scale-98 transition-all"
        >
          <span className="material-symbols-outlined text-[22px]">check</span>
          <span>పూర్తయింది • Confirm Selection</span>
        </button>
      </div>
    </div>
  );
};
