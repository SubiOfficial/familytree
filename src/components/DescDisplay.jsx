import { useEffect, useState } from 'react';
import { translate, useLanguage } from '../language.jsx';

export default function DescDisplay({ desc }) {
  const language = useLanguage();
  const text = value => translate(language, value);
  const [lang, setLang] = useState(language);
  const hasEn = !!desc.en;
  const hasTa = !!desc.ta;
  const hasBoth = hasEn && hasTa;

  useEffect(() => setLang(language), [language]);

  return (
    <div className="card-desc-expanded" onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
      {hasBoth && (
        <div className="desc-tabs">
          <button className={`desc-tab ${lang === 'en' ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); setLang('en'); }}>{text('English')}</button>
          <button className={`desc-tab ${lang === 'ta' ? 'active' : ''}`} onClick={(e) => { e.stopPropagation(); setLang('ta'); }}>தமிழ்</button>
        </div>
      )}
      <div className="desc-text">
        {lang === 'en' && hasEn && desc.en}
        {lang === 'ta' && hasTa && desc.ta}
        {lang === 'en' && !hasEn && hasTa && desc.ta}
        {lang === 'ta' && !hasTa && hasEn && desc.en}
      </div>
    </div>
  );
}
