export function getPersonName(person, language) {
  if (language === 'ta') return person?.nameTa?.trim() || person?.name || '';
  return person?.name || '';
}
