import type { LanguageCode } from '@/types';

export interface ScriptLetter {
  glyph: string;
  caption: string; // English phonetic caption shown below the glyph
  example?: string;
}

export interface ScriptChart {
  code: LanguageCode;
  name: string;
  scriptName: string;
  vowels: ScriptLetter[];
  consonants: ScriptLetter[];
}

export const INDIAN_SCRIPT_CHARTS: ScriptChart[] = [
  {
    code: 'hi',
    name: 'Hindi / Devanagari',
    scriptName: 'Devanagari',
    vowels: [
      { glyph: 'अ', caption: 'a' }, { glyph: 'आ', caption: 'aa' },
      { glyph: 'इ', caption: 'i' }, { glyph: 'ई', caption: 'ii' },
      { glyph: 'उ', caption: 'u' }, { glyph: 'ऊ', caption: 'uu' },
      { glyph: 'ए', caption: 'e' }, { glyph: 'ऐ', caption: 'ai' },
      { glyph: 'ओ', caption: 'o' }, { glyph: 'औ', caption: 'au' },
    ],
    consonants: [
      { glyph: 'क', caption: 'ka' }, { glyph: 'ख', caption: 'kha' },
      { glyph: 'ग', caption: 'ga' }, { glyph: 'घ', caption: 'gha' },
      { glyph: 'च', caption: 'cha' }, { glyph: 'छ', caption: 'chha' },
      { glyph: 'ज', caption: 'ja' }, { glyph: 'झ', caption: 'jha' },
      { glyph: 'ट', caption: 'Ta' }, { glyph: 'ठ', caption: 'Tha' },
      { glyph: 'ड', caption: 'Da' }, { glyph: 'त', caption: 'ta' },
      { glyph: 'द', caption: 'da' }, { glyph: 'न', caption: 'na' },
      { glyph: 'प', caption: 'pa' }, { glyph: 'ब', caption: 'ba' },
      { glyph: 'म', caption: 'ma' }, { glyph: 'य', caption: 'ya' },
      { glyph: 'र', caption: 'ra' }, { glyph: 'ल', caption: 'la' },
      { glyph: 'व', caption: 'va' }, { glyph: 'स', caption: 'sa' },
      { glyph: 'ह', caption: 'ha' }, { glyph: 'फ़', caption: 'fa' },
    ],
  },
  {
    code: 'kn',
    name: 'Kannada',
    scriptName: 'Kannada',
    vowels: [
      { glyph: 'ಅ', caption: 'a' }, { glyph: 'ಆ', caption: 'aa' },
      { glyph: 'ಇ', caption: 'i' }, { glyph: 'ಈ', caption: 'ii' },
      { glyph: 'ಉ', caption: 'u' }, { glyph: 'ಊ', caption: 'uu' },
      { glyph: 'ಎ', caption: 'e' }, { glyph: 'ಏ', caption: 'ee' },
      { glyph: 'ಐ', caption: 'ai' }, { glyph: 'ಒ', caption: 'o' },
      { glyph: 'ಓ', caption: 'oo' }, { glyph: 'ಔ', caption: 'au' },
    ],
    consonants: [
      { glyph: 'ಕ', caption: 'ka' }, { glyph: 'ಖ', caption: 'kha' },
      { glyph: 'ಗ', caption: 'ga' }, { glyph: 'ಘ', caption: 'gha' },
      { glyph: 'ಚ', caption: 'cha' }, { glyph: 'ಜ', caption: 'ja' },
      { glyph: 'ಟ', caption: 'Ta' }, { glyph: 'ಡ', caption: 'Da' },
      { glyph: 'ತ', caption: 'ta' }, { glyph: 'ದ', caption: 'da' },
      { glyph: 'ನ', caption: 'na' }, { glyph: 'ಪ', caption: 'pa' },
      { glyph: 'ಬ', caption: 'ba' }, { glyph: 'ಮ', caption: 'ma' },
      { glyph: 'ಯ', caption: 'ya' }, { glyph: 'ರ', caption: 'ra' },
      { glyph: 'ಲ', caption: 'la' }, { glyph: 'ವ', caption: 'va' },
      { glyph: 'ಸ', caption: 'sa' }, { glyph: 'ಹ', caption: 'ha' },
    ],
  },
  {
    code: 'ml',
    name: 'Malayalam',
    scriptName: 'Malayalam',
    vowels: [
      { glyph: 'അ', caption: 'a' }, { glyph: 'ആ', caption: 'aa' },
      { glyph: 'ഇ', caption: 'i' }, { glyph: 'ഈ', caption: 'ii' },
      { glyph: 'ഉ', caption: 'u' }, { glyph: 'ഊ', caption: 'uu' },
      { glyph: 'എ', caption: 'e' }, { glyph: 'ഏ', caption: 'ee' },
      { glyph: 'ഐ', caption: 'ai' }, { glyph: 'ഒ', caption: 'o' },
      { glyph: 'ഓ', caption: 'oo' }, { glyph: 'ഔ', caption: 'au' },
    ],
    consonants: [
      { glyph: 'ക', caption: 'ka' }, { glyph: 'ഖ', caption: 'kha' },
      { glyph: 'ഗ', caption: 'ga' }, { glyph: 'ച', caption: 'cha' },
      { glyph: 'ജ', caption: 'ja' }, { glyph: 'ട', caption: 'Ta' },
      { glyph: 'ഡ', caption: 'Da' }, { glyph: 'ത', caption: 'ta' },
      { glyph: 'ദ', caption: 'da' }, { glyph: 'ന', caption: 'na' },
      { glyph: 'പ', caption: 'pa' }, { glyph: 'ബ', caption: 'ba' },
      { glyph: 'മ', caption: 'ma' }, { glyph: 'യ', caption: 'ya' },
      { glyph: 'ര', caption: 'ra' }, { glyph: 'ല', caption: 'la' },
      { glyph: 'വ', caption: 'va' }, { glyph: 'സ', caption: 'sa' },
      { glyph: 'ഹ', caption: 'ha' }, { glyph: 'ഴ', caption: 'zha' },
    ],
  },
  {
    code: 'ta',
    name: 'Tamil',
    scriptName: 'Tamil',
    vowels: [
      { glyph: 'அ', caption: 'a' }, { glyph: 'ஆ', caption: 'aa' },
      { glyph: 'இ', caption: 'i' }, { glyph: 'ஈ', caption: 'ii' },
      { glyph: 'உ', caption: 'u' }, { glyph: 'ஊ', caption: 'uu' },
      { glyph: 'எ', caption: 'e' }, { glyph: 'ஏ', caption: 'ee' },
      { glyph: 'ஐ', caption: 'ai' }, { glyph: 'ஒ', caption: 'o' },
      { glyph: 'ஓ', caption: 'oo' }, { glyph: 'ஔ', caption: 'au' },
    ],
    consonants: [
      { glyph: 'க', caption: 'ka' }, { glyph: 'ங', caption: 'nga' },
      { glyph: 'ச', caption: 'cha' }, { glyph: 'ஞ', caption: 'nya' },
      { glyph: 'ட', caption: 'Ta' }, { glyph: 'ண', caption: 'Na' },
      { glyph: 'த', caption: 'ta' }, { glyph: 'ந', caption: 'na' },
      { glyph: 'ப', caption: 'pa' }, { glyph: 'ம', caption: 'ma' },
      { glyph: 'ய', caption: 'ya' }, { glyph: 'ர', caption: 'ra' },
      { glyph: 'ல', caption: 'la' }, { glyph: 'வ', caption: 'va' },
      { glyph: 'ழ', caption: 'zha' }, { glyph: 'ள', caption: 'La' },
    ],
  },
  {
    code: 'te',
    name: 'Telugu',
    scriptName: 'Telugu',
    vowels: [
      { glyph: 'అ', caption: 'a' }, { glyph: 'ఆ', caption: 'aa' },
      { glyph: 'ఇ', caption: 'i' }, { glyph: 'ఈ', caption: 'ii' },
      { glyph: 'ఉ', caption: 'u' }, { glyph: 'ఊ', caption: 'uu' },
      { glyph: 'ఎ', caption: 'e' }, { glyph: 'ఏ', caption: 'ee' },
      { glyph: 'ఐ', caption: 'ai' }, { glyph: 'ఒ', caption: 'o' },
      { glyph: 'ఓ', caption: 'oo' }, { glyph: 'ఔ', caption: 'au' },
    ],
    consonants: [
      { glyph: 'క', caption: 'ka' }, { glyph: 'ఖ', caption: 'kha' },
      { glyph: 'గ', caption: 'ga' }, { glyph: 'చ', caption: 'cha' },
      { glyph: 'జ', caption: 'ja' }, { glyph: 'ట', caption: 'Ta' },
      { glyph: 'డ', caption: 'Da' }, { glyph: 'త', caption: 'ta' },
      { glyph: 'ద', caption: 'da' }, { glyph: 'న', caption: 'na' },
      { glyph: 'ప', caption: 'pa' }, { glyph: 'బ', caption: 'ba' },
      { glyph: 'మ', caption: 'ma' }, { glyph: 'య', caption: 'ya' },
      { glyph: 'ర', caption: 'ra' }, { glyph: 'ల', caption: 'la' },
      { glyph: 'వ', caption: 'va' }, { glyph: 'స', caption: 'sa' },
    ],
  },
  {
    code: 'bn',
    name: 'Bengali',
    scriptName: 'Bengali',
    vowels: [
      { glyph: 'অ', caption: 'o' }, { glyph: 'আ', caption: 'aa' },
      { glyph: 'ই', caption: 'i' }, { glyph: 'ঈ', caption: 'ii' },
      { glyph: 'উ', caption: 'u' }, { glyph: 'ঊ', caption: 'uu' },
      { glyph: 'এ', caption: 'e' }, { glyph: 'ঐ', caption: 'oi' },
      { glyph: 'ও', caption: 'o' }, { glyph: 'ঔ', caption: 'ou' },
    ],
    consonants: [
      { glyph: 'ক', caption: 'ka' }, { glyph: 'খ', caption: 'kha' },
      { glyph: 'গ', caption: 'ga' }, { glyph: 'চ', caption: 'cha' },
      { glyph: 'জ', caption: 'ja' }, { glyph: 'ট', caption: 'Ta' },
      { glyph: 'ত', caption: 'ta' }, { glyph: 'দ', caption: 'da' },
      { glyph: 'ন', caption: 'na' }, { glyph: 'প', caption: 'pa' },
      { glyph: 'ব', caption: 'ba' }, { glyph: 'ম', caption: 'ma' },
      { glyph: 'য', caption: 'ja' }, { glyph: 'র', caption: 'ra' },
      { glyph: 'ল', caption: 'la' }, { glyph: 'স', caption: 'sa' },
      { glyph: 'হ', caption: 'ha' },
    ],
  },
];
