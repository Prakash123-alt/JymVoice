/** Coach sentences used when building a plan (summary, safety, hints), in every language. */
import type { L } from '@/i18n';

import type { BodyFeel, Intensity } from './types';

export const INTENSITY_LABEL: Record<Intensity, L> = {
  GENTLE: { en: 'Gentle', hi: 'हल्का', te: 'సున్నితం' },
  NORMAL: { en: 'Normal', hi: 'सामान्य', te: 'సాధారణం' },
  CHALLENGE: { en: 'Challenge', hi: 'चुनौती', te: 'సవాలు' },
};

export const BODY_SUMMARY: Record<BodyFeel, L> = {
  tense: { en: 'body tense', hi: 'शरीर में तनाव', te: 'శరీరం బిగుతుగా' },
  normal: { en: 'body normal', hi: 'शरीर सामान्य', te: 'శరీరం సాధారణం' },
  energised: { en: 'body energised', hi: 'शरीर में ऊर्जा', te: 'శరీరం ఉత్సాహంగా' },
};

export const MSG = {
  voiceScore: { en: 'Voice {n}/5', hi: 'आवाज़ {n}/5', te: 'స్వరం {n}/5' },
  noPain: { en: 'no pain', hi: 'कोई दर्द नहीं', te: 'నొప్పి లేదు' },
  heavyUse: {
    en: 'heavy voice use later today',
    hi: 'आज बाद में आवाज़ का ज़्यादा इस्तेमाल',
    te: 'ఈరోజు తర్వాత స్వరం ఎక్కువగా వాడాలి',
  },
  dizzy: { en: 'feeling dizzy', hi: 'चक्कर आ रहे हैं', te: 'తల తిరుగుతోంది' },
  summaryEnd: { en: '{parts} → {intensity} session.', hi: '{parts} → {intensity} सत्र।', te: '{parts} → {intensity} సెషన్.' },

  safetyBase: {
    en: 'Stop at once if you feel pain, burning or dizziness. Never push, shout or hold your breath to discomfort. Drink water, and rest your voice after heavy use.',
    hi: 'दर्द, जलन या चक्कर महसूस हो तो तुरंत रुकें। कभी ज़ोर न लगाएँ, न चिल्लाएँ, न असहज होने तक साँस रोकें। पानी पिएँ, और ज़्यादा इस्तेमाल के बाद आवाज़ को आराम दें।',
    te: 'నొప్పి, మంట లేదా తల తిరగడం అనిపిస్తే వెంటనే ఆపండి. ఎప్పుడూ బలవంతం చేయకండి, అరవకండి, అసౌకర్యం వచ్చే వరకు శ్వాస ఆపకండి. నీళ్ళు తాగండి, ఎక్కువగా వాడిన తర్వాత స్వరానికి విశ్రాంతి ఇవ్వండి.',
  },
  safetyHeavyUse: {
    en: 'You have heavy voice use later — keep everything soft today to save your voice.',
    hi: 'आज बाद में आवाज़ का ज़्यादा इस्तेमाल है — आवाज़ बचाने के लिए आज सब कुछ हल्का रखें।',
    te: 'ఈరోజు తర్వాత స్వరాన్ని ఎక్కువగా వాడాల్సి ఉంది — స్వరాన్ని కాపాడుకోవడానికి ఈరోజు అన్నీ మృదువుగా చేయండి.',
  },
  safetyDizzy: {
    en: 'Because you feel dizzy, breath exercises are skipped today. If it comes back, sit down and breathe normally.',
    hi: 'चक्कर महसूस होने के कारण आज साँस के अभ्यास छोड़ दिए गए हैं। फिर से हो तो बैठ जाएँ और सामान्य रूप से साँस लें।',
    te: 'తల తిరుగుతున్నందున ఈరోజు శ్వాస వ్యాయామాలు వదిలేశాం. మళ్ళీ అనిపిస్తే కూర్చుని మామూలుగా శ్వాస తీసుకోండి.',
  },

  stopRedFlag: {
    en: 'Please stop today’s session. Pain, burning, a lump feeling, sudden voice loss, coughing blood, or hoarseness lasting about two weeks need a proper check-up. Please see an ENT doctor or a speech-language pathologist. Until then, rest your voice and drink water.',
    hi: 'कृपया आज का सत्र रोक दें। दर्द, जलन, गले में गाँठ जैसा एहसास, अचानक आवाज़ जाना, खाँसी में खून, या लगभग दो हफ़्ते से चल रही खराश — इनकी ठीक से जाँच ज़रूरी है। कृपया ENT डॉक्टर या स्पीच-लैंग्वेज पैथोलॉजिस्ट से मिलें। तब तक आवाज़ को आराम दें और पानी पिएँ।',
    te: 'దయచేసి ఈరోజు సెషన్ ఆపండి. నొప్పి, మంట, గొంతులో ముద్ద ఉన్నట్టు అనిపించడం, అకస్మాత్తుగా స్వరం పోవడం, దగ్గులో రక్తం, లేదా సుమారు రెండు వారాలుగా గొంతు బొంగురు — వీటికి సరైన పరీక్ష అవసరం. దయచేసి ENT డాక్టర్‌ను లేదా స్పీచ్-లాంగ్వేజ్ పాథాలజిస్ట్‌ను సంప్రదించండి. అప్పటివరకు స్వరానికి విశ్రాంతి ఇచ్చి నీళ్ళు తాగండి.',
  },
  stopDizzyLive: {
    en: 'Stop the breath exercises now. Sit down and breathe normally until you feel steady. The remaining breath exercises are skipped.',
    hi: 'साँस के अभ्यास अभी रोकें। बैठ जाएँ और स्थिर महसूस होने तक सामान्य रूप से साँस लें। बाकी साँस के अभ्यास छोड़ दिए गए हैं।',
    te: 'శ్వాస వ్యాయామాలు ఇప్పుడే ఆపండి. కూర్చుని, స్థిరంగా అనిపించే వరకు మామూలుగా శ్వాస తీసుకోండి. మిగిలిన శ్వాస వ్యాయామాలు వదిలేశాం.',
  },

  hintLevelUp: {
    en: 'One more easy, even session with {name} and it moves up a level.',
    hi: '{name} के साथ एक और सहज, एक-सा सत्र — और यह अगले स्तर पर पहुँचेगा।',
    te: '{name}తో మరో సులభమైన, సమానమైన సెషన్ — అప్పుడు అది తదుపరి స్థాయికి వెళ్తుంది.',
  },
  hintHiss: {
    en: 'One more session with an even hiss and your hiss goes up to {count} counts.',
    hi: 'एक और सत्र में "स्स्स" एक-सी रही तो इसे {count} गिनती तक बढ़ाएँगे।',
    te: 'మరో సెషన్‌లో హిస్ సమానంగా ఉంటే దాన్ని {count} లెక్కలకు పెంచుతాం.',
  },
  hintGentle: {
    en: 'Rest your voice today and drink water. Check in again tomorrow — if it feels fresher, we’ll do a normal session.',
    hi: 'आज आवाज़ को आराम दें और पानी पिएँ। कल फिर चेक-इन करें — अगर आवाज़ ताज़ा लगे तो सामान्य सत्र करेंगे।',
    te: 'ఈరోజు స్వరానికి విశ్రాంతి ఇచ్చి నీళ్ళు తాగండి. రేపు మళ్ళీ చెక్-ఇన్ చేయండి — తాజాగా అనిపిస్తే సాధారణ సెషన్ చేద్దాం.',
  },
  hintDefault: {
    en: 'Next time the coach rotates in different exercises. Answer the quick questions honestly — that’s how your levels move up.',
    hi: 'अगली बार कोच अलग अभ्यास शामिल करेगा। छोटे सवालों के ईमानदारी से जवाब दें — इसी से आपका स्तर बढ़ता है।',
    te: 'తదుపరిసారి కోచ్ వేరే వ్యాయామాలను చేరుస్తుంది. చిన్న ప్రశ్నలకు నిజాయితీగా జవాబు ఇవ్వండి — అలాగే మీ స్థాయి పెరుగుతుంది.',
  },
} satisfies Record<string, L>;
