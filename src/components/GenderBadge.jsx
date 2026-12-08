import { getGenderLabel } from '../genderLabel.js';

export default function GenderBadge({ gender = 'unknown', language = 'en' }) {
  return <span className={`gender-badge gender-${gender}`}>{getGenderLabel(gender, language)}</span>;
}
