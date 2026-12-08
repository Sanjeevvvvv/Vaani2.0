import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { useAudio } from '../context/AudioContext';

export const Header: React.FC<{ onLogoClick?: () => void }> = ({ onLogoClick }) => {
  const { langInfo, setShowLanguageGrid } = useLanguage();
  const { isPlaying, replayLast } = useAudio();

  return (
    <header className="sticky top-0 z-40 bg-[#FFF9E9]/95 backdrop-blur-md border-b border-[#E9E2D2] px-4 py-3 transition-all">
      <div className="max-w-xl mx-auto flex items-center justify-between">
        {/* Logo and Brand */}
        <button
          type="button"
          onClick={onLogoClick}
          className="flex items-center gap-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg p-0.5 active:scale-98 transition-transform"
          aria-label="Vaani Home"
        >
          <span className="font-serif font-bold text-[34px] tracking-tight leading-none text-[#0F625C]">Vaani</span>
        </button>

        {/* Audio Status & Language Switcher */}
        <div className="flex items-center gap-2">
          {/* Sound Indicator Pill */}
          <button
            type="button"
            onClick={replayLast}
            className={`hidden sm:flex items-center justify-center w-11 h-11 rounded-xl transition-all ${isPlaying ? 'bg-[#E6B453] text-[#174E49]' : 'bg-[#0F625C] text-white hover:bg-[#0A514C]'}`}
            title="Hear the last audio again"
            aria-label={isPlaying ? 'Audio playing. Tap to hear again.' : 'Hear the last audio again'}
          >
            <span className={`material-symbols-outlined text-[22px] ${isPlaying ? 'animate-pulse' : ''}`}>volume_up</span>
          </button>

          {/* Regional Language Trigger Button */}
          <button
            type="button"
            onClick={() => setShowLanguageGrid(true)}
            className="flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0F625C] text-white hover:bg-[#0A514C] active:scale-95 transition-all text-sm font-bold shadow-sm"
            aria-label={`Change language. Current language: ${langInfo.name}`}
          >
            <span className="material-symbols-outlined text-[17px]">translate</span>
            <span>{langInfo.nativeName}</span>
            <span className="material-symbols-outlined text-[17px]">expand_more</span>
          </button>
        </div>
      </div>
    </header>
  );
};
