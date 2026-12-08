import React, { useState, useEffect } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { useAudio } from '../context/AudioContext';
import { ELIGIBILITY_QUESTIONS } from '../utils/translations';
import { CivicTrustBanner } from '../components/CivicTrustBanner';

interface EligibilityScreenProps {
  onBack: () => void;
  onOpenSteps: () => void;
}

export const EligibilityScreen: React.FC<EligibilityScreenProps> = ({
  onBack,
  onOpenSteps,
}) => {
  const { currentLanguage, t } = useLanguage();
  const activeLang = currentLanguage === 'none' ? 'en' : currentLanguage;
  const { speak, isUnlocked, unlockAudio } = useAudio();

  const questions = ELIGIBILITY_QUESTIONS[activeLang] || ELIGIBILITY_QUESTIONS.en;
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, 'yes' | 'no' | 'unsure'>>({});
  const [isCompleted, setIsCompleted] = useState(false);

  const currentQ = questions[currentIdx];

  useEffect(() => {
    if (!isCompleted && currentQ) {
      if (!isUnlocked) unlockAudio();
      speak(currentQ.voiceText, activeLang);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIdx, isCompleted]);

  const handleAnswer = (val: 'yes' | 'no' | 'unsure') => {
    const updated = { ...answers, [currentQ.id]: val };
    setAnswers(updated);

    if (currentIdx < questions.length - 1) {
      setCurrentIdx((prev) => prev + 1);
    } else {
      setIsCompleted(true);
      // Determine result message
      const isAdult = updated[1] === 'yes';
      const noPriorLPG = updated[2] === 'no';
      const hasRation = updated[3] === 'yes';
      const hasBankAndAadhaar = updated[4] === 'yes';

      let resultSpeech = '';
      if (isAdult && noPriorLPG && hasRation && hasBankAndAadhaar) {
        resultSpeech = t('eligibility_likely');
      } else if (!isAdult || !noPriorLPG) {
        resultSpeech = t('eligibility_unlikely');
      } else {
        resultSpeech = t('eligibility_unsure');
      }
      speak(resultSpeech, activeLang);
    }
  };

  const calculateResult = () => {
    const isAdult = answers[1] === 'yes';
    const noPriorLPG = answers[2] === 'no';
    const hasRation = answers[3] === 'yes';
    const hasBankAndAadhaar = answers[4] === 'yes';

    if (isAdult && noPriorLPG && hasRation && hasBankAndAadhaar) {
      return {
        status: 'likely',
        badge: t('likely_eligible'),
        text: t('eligibility_likely'),
        color: 'bg-primary text-on-primary',
      };
    } else if (!isAdult || !noPriorLPG) {
      return {
        status: 'unlikely',
        badge: t('may_not_qualify'),
        text: t('eligibility_unlikely'),
        color: 'bg-secondary text-on-secondary',
      };
    } else {
      return {
        status: 'unsure',
        badge: t('needs_verification'),
        text: t('eligibility_unsure'),
        color: 'bg-tertiary-fixed text-on-tertiary-fixed',
      };
    }
  };

  return (
    <div className="flex flex-col w-full max-w-md mx-auto px-4 py-2 pb-24">
      {/* Top Header Row with Back button */}
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 text-xs font-bold text-primary hover:underline"
        >
          <span className="material-symbols-outlined text-[18px]">arrow_back</span>
          <span>{t('back')}</span>
        </button>
        <span className="text-xs font-bold text-secondary bg-secondary-fixed/50 px-2.5 py-1 rounded-full">
          {isCompleted ? t('result') : `${t('question')} ${currentIdx + 1} / ${questions.length}`}
        </span>
      </div>

      {!isCompleted ? (
        <div className="bg-[#FFF8EC] rounded-[28px] p-5 shadow-sm border border-[#F4DCB3] flex flex-col gap-4">
          {/* Question Icon & Spoken Title */}
          <div className="flex flex-col items-center text-center gap-2">
            <div className="w-20 h-20 rounded-[26px] bg-[#F8C96B] text-[#684216] flex items-center justify-center shadow-sm">
              <span
                className="material-symbols-outlined text-[42px]"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                {currentQ.icon}
              </span>
            </div>

            <h2 className="text-lg font-bold text-ink leading-snug max-w-xs">
              {currentQ.question}
            </h2>
            <p className="text-xs text-muted font-medium">{currentQ.subtext}</p>

            <button
              type="button"
              onClick={() => speak(currentQ.voiceText, activeLang)}
              className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-high text-primary text-xs font-bold active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined text-[16px]">volume_up</span>
              <span>{t('hear_question')}</span>
            </button>
          </div>

          {/* 3 Large Tactile Choice Buttons (Yes, No, Not sure) */}
          <div className="grid grid-cols-2 gap-3 mt-2">
            {/* YES Button */}
            <button
              type="button"
              onClick={() => handleAnswer('yes')}
              aria-label="Yes, that is correct"
              className="w-full min-h-[112px] rounded-[24px] bg-[#DDF4EB] hover:bg-[#CDEBDD] text-[#155D4C] font-extrabold text-lg flex flex-col items-center justify-center gap-2 shadow-sm border border-[#77C9A7]/40 active:scale-[0.98] transition-all"
            >
              <div className="w-11 h-11 rounded-full bg-white/80 flex items-center justify-center">
                <span className="material-symbols-outlined text-[26px] font-bold">check</span>
              </div>
              <span>{t('yes')}</span>
            </button>

            {/* NO Button */}
            <button
              type="button"
              onClick={() => handleAnswer('no')}
              aria-label="No, that is not correct"
              className="w-full min-h-[112px] rounded-[24px] bg-[#FFE2E5] hover:bg-[#FBD1D7] text-[#853B4E] font-extrabold text-lg flex flex-col items-center justify-center gap-2 shadow-sm border border-[#EF9AA9]/40 active:scale-[0.98] transition-all"
            >
              <div className="w-11 h-11 rounded-full bg-white/80 flex items-center justify-center">
                <span className="material-symbols-outlined text-[26px] font-bold">close</span>
              </div>
              <span>{t('no')}</span>
            </button>

            {/* NOT SURE Button */}
            <button
              type="button"
              onClick={() => handleAnswer('unsure')}
              className="col-span-2 w-full min-h-[74px] rounded-[22px] bg-[#EAE6FF] hover:bg-[#DDD7FF] text-[#51418A] font-bold text-base flex items-center justify-center gap-2 border border-[#B5A7F2]/45 active:scale-[0.99] transition-all"
            >
              <span className="material-symbols-outlined text-[24px]">
                help_outline
              </span>
              <span>{t('not_sure')}</span>
            </button>
          </div>
        </div>
      ) : (
        /* Results View */
        <div className="bg-surface-container-lowest rounded-20 p-5 shadow-sm border border-surface-container-high flex flex-col gap-4 animate-pulse-subtle">
          {(() => {
            const res = calculateResult();
            return (
              <>
                <div className="flex flex-col items-center text-center gap-2">
                  <div
                    className={`w-16 h-16 rounded-full flex items-center justify-center shadow-xs ${res.color}`}
                  >
                    <span
                      className="material-symbols-outlined text-[36px]"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      {res.status === 'likely'
                        ? 'verified'
                        : res.status === 'unlikely'
                        ? 'cancel'
                        : 'help'}
                    </span>
                  </div>

                  <span className="text-sm font-bold px-3 py-1 rounded-full bg-surface-container text-primary">
                    {res.badge}
                  </span>

                  <p className="text-sm text-ink font-semibold leading-relaxed mt-1">
                    {res.text}
                  </p>

                  <div className="p-3 bg-tertiary-fixed/30 rounded-xl text-left border border-tertiary/20 mt-1">
                    <p className="text-xs text-tertiary leading-snug">
                      <strong>{t('note')}:</strong> {t('eligibility_note')}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={onOpenSteps}
                    className="w-full min-h-btn rounded-full bg-primary hover:bg-primary-hover text-on-primary font-bold text-sm flex items-center justify-center gap-2 shadow-xs active:scale-98 transition-all"
                  >
                    <span>{t('view_steps')}</span>
                    <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAnswers({});
                      setCurrentIdx(0);
                      setIsCompleted(false);
                    }}
                    className="w-full min-h-[46px] rounded-full bg-surface-container-high hover:bg-surface-container-highest text-ink font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[16px]">replay</span>
                    <span>{t('start_over')}</span>
                  </button>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* Civic Trust Notice */}
      <CivicTrustBanner />
    </div>
  );
};
