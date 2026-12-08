const LABELS = {
  en: {
    male: 'Male',
    female: 'Female',
    unknown: 'Gender not set',
  },
  ta: {
    male: 'ஆண்',
    female: 'பெண்',
    unknown: 'பாலினம் குறிப்பிடப்படவில்லை',
  },
};

export function getGenderLabel(gender, language = 'en') {
  const labels = language === 'ta' ? LABELS.ta : LABELS.en;
  return labels[gender] || labels.unknown;
}
