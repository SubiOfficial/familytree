const TAMIL_NAME_OVERRIDES = {
  'Agayalan': 'அகயலன்',
  'Akshaya Kirthika': 'அக்ஷயா கீர்த்திகா',
  'Anandha Lakshmi': 'ஆனந்த லட்சுமி',
  'Anandha Saravanan': 'ஆனந்த சரவணன்',
  'Anbu Selvan': 'அன்புச் செல்வன்',
  'Backiya Lakshmi': 'பாக்கியலட்சுமி',
  'Backiya Nadhan': 'பாக்கியநாதன்',
  'Backiyam': 'பாக்கியம்',
  'Balu': 'பாலு',
  'Chinna Samy': 'சின்னசாமி',
  'Ganeshan': 'கணேசன்',
  'Gayathri': 'காயத்ரி',
  'Gnana Subramaniyam': 'ஞான சுப்பிரமணியம்',
  'Gnaniyar': 'ஞானியார்',
  'Guru Backiyam': 'குருபாக்கியம்',
  'Guru Karthik': 'குரு கார்த்திக்',
  'Ilango': 'இளங்கோ',
  'Kalai Vanan': 'கலைவாணன்',
  'Kannan': 'கண்ணன்',
  'Karpagam': 'கற்பகம்',
  'Karthika': 'கார்த்திகா',
  'Karuppa Gnaniyar': 'கருப்ப ஞானியார்',
  'Karuppa Samy': 'கருப்பசாமி',
  'Kathir Vel': 'கதிர்வேல்',
  'Krishnan': 'கிருஷ்ணன்',
  'Karuppayammal': 'கருப்பாயம்மாள்',
  'Lakshmanan': 'லட்சுமணன்',
  'Deva Dharshini': 'தேவதர்ஷினி',
  'Dhivya Dharshini': 'திவ்யதர்ஷினி',
  'Lakshmi': 'லட்சுமி',
  'Mariyammal': 'மாரியம்மாள்',
  'Meenakshi': 'மீனாட்சி',
  'Mohana Prakash': 'மோகன பிரகாஷ்',
  'Muthu Arunachalam': 'முத்து அருணாசலம்',
  'Muthu Ganeshan': 'முத்து கணேசன்',
  'Muthumari': 'முத்துமாரி',
  'Nalla Muthu': 'நல்லமுத்து',
  'Nithya': 'நித்யா',
  'Nivethitha': 'நிவேதிதா',
  'Palani Samy': 'பழனிசாமி',
  'Pathirakali': 'பத்ரகாளி',
  'Pechi Ammal': 'பேச்சியம்மாள்',
  'Raja Anandham': 'ராஜா ஆனந்தம்',
  'Rama Lakshami': 'ராம லட்சுமி',
  'Rama Lakshmi': 'ராம லட்சுமி',
  'Sakthi': 'சக்தி',
  'Sakthi Vel': 'சக்திவேல்',
  'Sangaralingam(Sreram)': 'சங்கரலிங்கம் (ஸ்ரீராம்)',
  'Santhiya': 'சந்தியா',
  'Sathya': 'சத்யா',
  'Seetha Lakshmi': 'சீதா லட்சுமி',
  'Seyon': 'சேயோன்',
  'Sidarth Ilavelil': 'சித்தார்த் இளவேளில்',
  'Singa Rani': 'சிங்கராணி',
  'Singara Velan': 'சிங்காரவேலன்',
  'Soma Sundharam': 'சோமசுந்தரம்',
  'Soman': 'சோமன்',
  'Sundhara Lakshmi': 'சுந்தரலட்சுமி',
  'Sundharamoorthi': 'சுந்தரமூர்த்தி',
  'Swetha': 'ஸ்வேதா',
  'Thamilarasan': 'தமிழரசன்',
  'Tharmar': 'தர்மர்',
  'Thiyaga Bharaathi': 'தியாக பாரதி',
  'Uma': 'உமா',
  'Vairam': 'வைரம்',
  'Vella Chamy': 'வெள்ளைச்சாமி',
  'Vignesh': 'விக்னேஷ்',
};

const VOWELS = [
  ['aa', 'ா', 'ஆ'], ['ee', 'ீ', 'ஈ'], ['ii', 'ீ', 'ஈ'],
  ['oo', 'ூ', 'ஊ'], ['uu', 'ூ', 'ஊ'], ['ai', 'ை', 'ஐ'],
  ['au', 'ௌ', 'ஔ'], ['a', '', 'அ'], ['i', 'ி', 'இ'],
  ['e', 'ெ', 'எ'], ['u', 'ு', 'உ'], ['o', 'ொ', 'ஒ'],
];

const CONSONANTS = [
  ['ksh', 'க்ஷ'], ['ng', 'ங'], ['nj', 'ஞ'], ['zh', 'ழ'],
  ['sh', 'ஷ'], ['ch', 'ச'], ['th', 'த'], ['dh', 'த'],
  ['ph', 'ப'], ['bh', 'ப'], ['kh', 'க'], ['gh', 'க'],
  ['k', 'க'], ['g', 'க'], ['c', 'ச'], ['j', 'ஜ'],
  ['t', 'த'], ['d', 'த'], ['n', 'ந'], ['p', 'ப'],
  ['b', 'ப'], ['m', 'ம'], ['y', 'ய'], ['r', 'ர'],
  ['l', 'ல'], ['v', 'வ'], ['w', 'வ'], ['s', 'ச'],
  ['h', 'ஹ'], ['f', 'ஃப'], ['z', 'ழ'], ['q', 'க'],
  ['x', 'க்ஸ்'],
];

export function transliterateToTamil(name = '') {
  const words = String(name).split(/(\s+)/);
  return words.map(word => {
    if (!word.trim()) return word;
    const text = word.toLowerCase();
    let result = '';
    let index = 0;
    while (index < text.length) {
      const vowel = VOWELS.find(([spelling]) => text.startsWith(spelling, index));
      if (vowel) {
        const previousWasConsonant = index > 0 && result.endsWith('்');
        result += previousWasConsonant ? vowel[1] : vowel[2];
        index += vowel[0].length;
        continue;
      }

      const consonant = CONSONANTS.find(([spelling]) => text.startsWith(spelling, index));
      if (consonant) {
        const nextIndex = index + consonant[0].length;
        const nextVowel = VOWELS.find(([spelling]) => text.startsWith(spelling, nextIndex));
        result += consonant[1];
        if (nextVowel) {
          result += nextVowel[1];
          index = nextIndex + nextVowel[0].length;
        } else {
          if (consonant[0] !== 'x') result += '்';
          index = nextIndex;
        }
        continue;
      }

      result += word[index];
      index += 1;
    }
    return result;
  }).join('');
}

export function getPersonName(person, language) {
  if (language === 'ta') {
    const name = person?.name || '';
    return person?.nameTa?.trim() || TAMIL_NAME_OVERRIDES[name] || transliterateToTamil(name);
  }
  return person?.name || '';
}
