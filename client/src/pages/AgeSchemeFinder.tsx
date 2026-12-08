import React, { FormEvent, useState } from 'react';
import { CivicTrustBanner } from '../components/CivicTrustBanner';
import { useAudio } from '../context/AudioContext';
import { useLanguage } from '../context/LanguageContext';

interface AgeSchemeFinderProps {
  onBack: () => void;
}

interface AgeScheme {
  id: string;
  title: string;
  ageRule: string;
  otherRules: string;
  spokenSummary: string;
  icon: string;
  cardStyle: string;
  iconStyle: string;
  officialUrl: string;
}

const AGE_SCHEMES: AgeScheme[] = [
  {
    id: 'ssy',
    title: 'Sukanya Samriddhi Yojana',
    ageRule: 'Girl child: under 10 years old',
    otherRules: 'A guardian opens the account in an Indian girl child’s name. Family account limits and documents also apply.',
    spokenSummary: 'Sukanya Samriddhi Yojana: a guardian may open an account for a girl child who has not yet turned 10. Other rules apply.',
    icon: 'savings',
    cardStyle: 'bg-[#DFF1FC] border-[#83C8E8] text-[#205B78]',
    iconStyle: 'bg-[#70C9E2]',
    officialUrl: 'https://www.indiapost.gov.in/Financial/pages/content/ssy.aspx',
  },
  {
    id: 'ujjwala',
    title: 'Pradhan Mantri Ujjwala Yojana',
    ageRule: 'Woman applicant: 18 years or older',
    otherRules: 'The applicant must be a woman from an eligible poor household, and the household must not already have an LPG connection.',
    spokenSummary: 'Pradhan Mantri Ujjwala Yojana: women aged 18 or older may meet the age rule. Household and income category rules also apply.',
    icon: 'propane_tank',
    cardStyle: 'bg-[#DDF2C8] border-[#83B65C] text-[#285B32]',
    iconStyle: 'bg-[#A4D878]',
    officialUrl: 'https://www.pmuy.gov.in/Ujjwala2.html',
  },
  {
    id: 'pmmvvy',
    title: 'Pradhan Mantri Matru Vandana Yojana',
    ageRule: '18 years 7 months to under 55 at childbirth',
    otherRules: 'For pregnant or lactating women in eligible groups. The official age check is at childbirth; other scheme conditions apply.',
    spokenSummary: 'Pradhan Mantri Matru Vandana Yojana: the age condition is 18 years and 7 months to under 55 at childbirth. Pregnancy, lactation, and other conditions apply.',
    icon: 'pregnant_woman',
    cardStyle: 'bg-[#F0E3FF] border-[#B69AE7] text-[#503A80]',
    iconStyle: 'bg-[#C8AEF2]',
    officialUrl: 'https://www.wcd.gov.in/offerings/pradhan-mantri-matru-vandana-yojana',
  },
];

function getAgeMatches(ageInMonths: number): AgeScheme[] {
  return AGE_SCHEMES.filter((scheme) => {
    if (scheme.id === 'ssy') return ageInMonths < 10 * 12;
    if (scheme.id === 'ujjwala') return ageInMonths >= 18 * 12;
    if (scheme.id === 'pmmvvy') return ageInMonths >= 18 * 12 + 7 && ageInMonths < 55 * 12;
    return false;
  });
}

export const AgeSchemeFinder: React.FC<AgeSchemeFinderProps> = ({ onBack }) => {
  const { currentLanguage, t } = useLanguage();
  const activeLang = currentLanguage === 'none' ? 'en' : currentLanguage;
  const { speak, unlockAudio, isUnlocked } = useAudio();
  const [years, setYears] = useState('');
  const [months, setMonths] = useState('0');
  const [searchedAge, setSearchedAge] = useState<number | null>(null);

  const matches = searchedAge === null ? [] : getAgeMatches(searchedAge);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (years === '') return;

    const ageInMonths = Number(years) * 12 + Number(months);
    setSearchedAge(ageInMonths);
    if (!isUnlocked) unlockAudio();
    const summary = activeLang === 'te'
      ? `మీ వయస్సు ఆధారంగా ${getAgeMatches(ageInMonths).length} పథకాల వయస్సు నిబంధనలు సరిపోవచ్చు. ఇది తుది అర్హత నిర్ధారణ కాదు.`
      : `Based on age, ${getAgeMatches(ageInMonths).length} schemes may match their age rule. This is not a final eligibility decision.`;
    speak(summary, activeLang);
  };

  const handleHearCard = (scheme: AgeScheme) => {
    if (!isUnlocked) unlockAudio();
    speak(scheme.spokenSummary, activeLang);
  };

  return (
    <div className="flex flex-col w-full max-w-xl mx-auto px-4 py-3 pb-28">
      <div className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 min-h-11 px-3 rounded-full bg-[#E9E4D8] text-[#164E49] font-bold text-sm"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_back</span>
          {t('back')}
        </button>
        <span className="rounded-full bg-[#E5F1E5] text-[#285B32] px-3 py-1.5 text-xs font-bold">
          3 {t('schemes')}
        </span>
      </div>

      <header className="text-center mb-5">
        <div className="mx-auto mb-3 w-16 h-16 rounded-[22px] bg-[#F8C96B] text-[#684216] flex items-center justify-center shadow-sm">
          <span className="material-symbols-outlined text-[36px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">
            calendar_month
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F625C] leading-tight">
          {t('find_by_age')}
        </h1>
        <p className="text-sm text-muted mt-2 max-w-md mx-auto">
          {t('age_only_rule')}
        </p>
      </header>

      <form onSubmit={handleSubmit} className="rounded-[26px] border border-[#E9D8B6] bg-[#FFF8E8] p-4 sm:p-5 shadow-sm">
        <label htmlFor="age-years" className="block text-base font-extrabold text-ink mb-3">
          {t('what_age')}
        </label>
        <div className="grid grid-cols-[1fr_1fr] gap-3">
          <div>
            <label htmlFor="age-years" className="block text-xs font-bold text-muted mb-1.5">{t('years')}</label>
            <input
              id="age-years"
              type="number"
              inputMode="numeric"
              min="0"
              max="120"
              required
              value={years}
              onChange={(event) => setYears(event.target.value)}
              placeholder="e.g. 25"
              className="w-full min-h-14 rounded-2xl border-2 border-[#D7C8A9] bg-white px-4 text-lg font-bold text-ink focus:outline-none focus:ring-4 focus:ring-primary/25"
            />
          </div>
          <div>
            <label htmlFor="age-months" className="block text-xs font-bold text-muted mb-1.5">{t('months')}</label>
            <select
              id="age-months"
              value={months}
              onChange={(event) => setMonths(event.target.value)}
              className="w-full min-h-14 rounded-2xl border-2 border-[#D7C8A9] bg-white px-4 text-lg font-bold text-ink focus:outline-none focus:ring-4 focus:ring-primary/25"
            >
              {Array.from({ length: 12 }, (_, month) => (
                <option key={month} value={month}>{month}</option>
              ))}
            </select>
          </div>
        </div>
        <button
          type="submit"
          className="mt-4 w-full min-h-14 rounded-2xl bg-[#0F625C] text-white text-base font-extrabold shadow-sm hover:bg-[#0A514C] active:scale-[0.99] transition-all"
        >
          <span className="material-symbols-outlined text-[20px] align-middle mr-2" aria-hidden="true">search</span>
          {t('find_schemes')}
        </button>
        <p className="text-xs text-muted leading-relaxed mt-3 text-center">
          {t('age_not_saved')}
        </p>
      </form>

      {searchedAge !== null && (
        <section className="mt-6" aria-live="polite" aria-labelledby="age-results-title">
          <div className="flex items-end justify-between gap-3 mb-3 px-1">
            <div>
              <h2 id="age-results-title" className="text-xl font-extrabold text-ink">{t('find_schemes')}</h2>
              <p className="text-sm text-muted mt-0.5">{Math.floor(searchedAge / 12)} {t('years')} {searchedAge % 12} {t('months')}</p>
            </div>
            <button
              type="button"
              onClick={() => setSearchedAge(null)}
              className="shrink-0 text-sm font-bold text-[#0F625C] underline underline-offset-2"
            >
              {t('change')}
            </button>
          </div>

          {matches.length > 0 ? (
            <div className="flex flex-col gap-3">
              {matches.map((scheme) => (
                <article key={scheme.id} className={`rounded-[24px] border-2 ${scheme.cardStyle} p-4 shadow-sm`}>
                  <div className="flex items-start gap-3">
                    <div className={`w-14 h-14 shrink-0 rounded-[18px] ${scheme.iconStyle} flex items-center justify-center`}>
                      <span className="material-symbols-outlined text-[32px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">
                        {scheme.icon}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/75 px-2.5 py-1 text-[11px] font-extrabold mb-2">
                        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">check_circle</span>
                        {t('age_rule_match')}
                      </span>
                      <h3 className="text-lg font-extrabold leading-snug">{scheme.title}</h3>
                      <p className="mt-1 text-sm font-bold">{scheme.ageRule}</p>
                      <p className="mt-2 text-sm leading-relaxed">{scheme.otherRules}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleHearCard(scheme)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-11 rounded-full bg-white/85 px-4 text-sm font-bold"
                    >
                      <span className="material-symbols-outlined text-[19px]" aria-hidden="true">volume_up</span>
                      {t('hear')}
                    </button>
                    <a
                      href={scheme.officialUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 min-h-11 rounded-full bg-white/85 px-4 text-sm font-bold"
                    >
                      {t('official_details')}
                      <span className="material-symbols-outlined text-[17px]" aria-hidden="true">open_in_new</span>
                    </a>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-[24px] border-2 border-[#D7C8A9] bg-white p-5 text-center">
              <span className="material-symbols-outlined text-[38px] text-[#0F625C]" aria-hidden="true">search_off</span>
              <p className="mt-2 font-bold text-ink">{t('no_age_matches')}</p>
              <p className="mt-1 text-sm text-muted">{t('check_directory')}</p>
              <a href="https://myscheme.gov.in" target="_blank" rel="noreferrer" className="inline-flex mt-3 min-h-11 items-center gap-1 rounded-full bg-[#0F625C] px-4 text-sm font-bold text-white">
                {t('browse_directory')}
                <span className="material-symbols-outlined text-[17px]" aria-hidden="true">open_in_new</span>
              </a>
            </div>
          )}

          <p className="mt-3 rounded-2xl border border-[#E8D7B4] bg-[#FFF8E8] p-3 text-xs leading-relaxed text-ink">
            <strong>{t('age_disclaimer')}</strong>
          </p>
        </section>
      )}

      <div className="mt-5"><CivicTrustBanner compact /></div>
    </div>
  );
};
