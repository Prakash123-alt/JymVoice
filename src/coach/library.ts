/**
 * The Voice Gym exercise library: the only exercises the coach uses.
 * All text is in English, Hindi and Telugu. Steps can contain placeholders that
 * the session builder fills in: {reps}, {hiss}, {glide}, {range}, {line}.
 */
import type { MeasureKind } from '@/audio-metrics';
import type { L } from '@/i18n';

import type { BlockName, Equipment, ExerciseId, Intensity, Level } from './types';

/** When a step is shown. */
export type StepCondition =
  | 'sa' // user anchors pitch work to Sa with a drone
  | 'straw' // user has a straw
  | 'no_straw'
  | 'spoken' // transfer uses a spoken line (speaking / acting / voice health / general)
  | 'sung' // transfer uses a song phrase (singing)
  | 'mirror'; // user has a mirror

export type Step = { t: L; only?: Intensity[]; if?: StepCondition };

export type ExerciseDef = {
  id: ExerciseId;
  block: BlockName;
  name: L;
  why: L;
  steps: Step[];
  cue: L;
  mistakes: L[];
  /** The one quick question asked afterwards (answered yes / mostly / no). */
  feedback: L;
  minSeconds: number;
  maxSeconds: number;
  reps: Record<Intensity, number> | null;
  /** All of these are required to do the exercise. */
  needs: Equipment[];
  /** Only offered on CHALLENGE days. */
  challengeOnly?: boolean;
  /** Not offered below this level. */
  minLevel?: Level;
  /** Ruled out by any health flag (pregnancy, heart, blood pressure, lung, dizziness). */
  healthSensitive?: boolean;
  /** Preferred on GENTLE days (release, straw work, soft volume). */
  gentle?: boolean;
  /** What the optional microphone check measures for this exercise. */
  measure?: MeasureKind;
  /** Sessions in a row answered "yes" before it levels up (default 3). */
  levelUpAfter?: number;
};

const SA_STEP: Step = {
  if: 'sa',
  t: {
    en: 'Anchor this to your Sa with the tanpura/shruti drone.',
    hi: 'तानपुरा/श्रुति ड्रोन के साथ इसे अपने सा से जोड़ें।',
    te: 'తంబురా/శ్రుతి డ్రోన్‌తో దీన్ని మీ \'స\'కు అనుసంధానించండి.',
  },
};

const REPEAT_STEP: Step = {
  t: { en: 'Repeat {reps} times.', hi: '{reps} बार दोहराएँ।', te: '{reps} సార్లు చేయండి.' },
};

const GLIDE_LOW_HIGH_LOW: L = {
  en: 'Glide low → high → low.',
  hi: 'नीचे → ऊपर → नीचे सुर में फिसलें।',
  te: 'కింది → పై → కింది స్వరానికి జారండి.',
};

const reps = (gentle: number, normal: number, challenge: number): Record<Intensity, number> => ({
  GENTLE: gentle,
  NORMAL: normal,
  CHALLENGE: challenge,
});

export const EXERCISES: Record<ExerciseId, ExerciseDef> = {
  // ---------------------------------------------------------------- BODY
  B1: {
    id: 'B1',
    block: 'body',
    gentle: true,
    name: { en: 'Neck & Shoulder Release', hi: 'गर्दन और कंधों को ढीला करना', te: 'మెడ & భుజాల సడలింపు' },
    why: {
      en: 'Loosening the neck and shoulders frees the muscles around your voice box.',
      hi: 'गर्दन और कंधों को ढीला करने से आवाज़ की नली के आसपास की मांसपेशियाँ मुक्त होती हैं।',
      te: 'మెడ, భుజాలను వదులు చేస్తే స్వరపేటిక చుట్టూ ఉన్న కండరాలు స్వేచ్ఛగా ఉంటాయి.',
    },
    steps: [
      {
        t: {
          en: 'Roll your shoulders slowly backwards 5 times.',
          hi: 'कंधों को धीरे-धीरे 5 बार पीछे की ओर घुमाएँ।',
          te: 'భుజాలను నెమ్మదిగా 5 సార్లు వెనక్కి తిప్పండి.',
        },
      },
      {
        t: {
          en: 'Now roll them forwards 5 times.',
          hi: 'अब 5 बार आगे की ओर घुमाएँ।',
          te: 'ఇప్పుడు 5 సార్లు ముందుకు తిప్పండి.',
        },
      },
      {
        t: {
          en: 'Gently tilt your right ear toward your right shoulder. Hold 10 seconds.',
          hi: 'धीरे से दायाँ कान दाएँ कंधे की ओर झुकाएँ। 10 सेकंड रुकें।',
          te: 'నెమ్మదిగా కుడి చెవిని కుడి భుజం వైపు వంచండి. 10 సెకన్లు ఆగండి.',
        },
      },
      {
        t: {
          en: 'Now the left side. Hold 10 seconds.',
          hi: 'अब बायीं ओर। 10 सेकंड रुकें।',
          te: 'ఇప్పుడు ఎడమ వైపు. 10 సెకన్లు ఆగండి.',
        },
      },
    ],
    cue: {
      en: 'Notice your neck lengthening and your jaw hanging loose.',
      hi: 'महसूस करें कि गर्दन लंबी हो रही है और जबड़ा ढीला लटक रहा है।',
      te: 'మెడ పొడవుగా సాగుతున్నట్టు, దవడ వదులుగా వేలాడుతున్నట్టు గమనించండి.',
    },
    mistakes: [{ en: 'Forcing the stretch.', hi: 'खिंचाव में ज़ोर लगाना।', te: 'సాగదీతను బలవంతంగా చేయడం.' }],
    feedback: {
      en: 'Do your neck and shoulders feel looser?',
      hi: 'क्या गर्दन और कंधे ढीले महसूस हो रहे हैं?',
      te: 'మెడ, భుజాలు వదులుగా అనిపిస్తున్నాయా?',
    },
    minSeconds: 60,
    maxSeconds: 120,
    reps: null,
    needs: [],
  },

  B2: {
    id: 'B2',
    block: 'body',
    name: { en: 'SCM Stretches', hi: 'SCM स्ट्रेच (गर्दन के किनारे)', te: 'SCM స్ట్రెచ్‌లు (మెడ పక్క)' },
    why: {
      en: 'Stretching the side-front of the neck releases tension that pulls on the larynx.',
      hi: 'गर्दन के आगे-बगल के हिस्से को खींचने से स्वरयंत्र पर पड़ने वाला तनाव कम होता है।',
      te: 'మెడ ముందు-పక్క భాగాన్ని సాగదీస్తే స్వరపేటికపై ఒత్తిడి తగ్గుతుంది.',
    },
    steps: [
      { t: { en: 'Sit tall.', hi: 'सीधे बैठें।', te: 'నిటారుగా కూర్చోండి.' } },
      {
        t: {
          en: 'Tilt your head away from the right side and turn your chin slightly up. Hold 15–20 seconds.',
          hi: 'सिर को दाईं ओर से दूर झुकाएँ और ठुड्डी को थोड़ा ऊपर घुमाएँ। 15–20 सेकंड रुकें।',
          te: 'తలను కుడి వైపు నుంచి దూరంగా వంచి, గడ్డాన్ని కొద్దిగా పైకి తిప్పండి. 15–20 సెకన్లు ఆగండి.',
        },
      },
      {
        t: {
          en: 'Switch sides and hold again.',
          hi: 'दूसरी ओर बदलें और फिर रुकें।',
          te: 'వైపు మార్చి మళ్ళీ ఆగండి.',
        },
      },
      { t: { en: 'Do 2 rounds.', hi: '2 राउंड करें।', te: '2 రౌండ్లు చేయండి.' } },
    ],
    cue: {
      en: 'A gentle stretch along the front-side of your neck.',
      hi: 'गर्दन के आगे-बगल में हल्का खिंचाव।',
      te: 'మెడ ముందు-పక్క భాగంలో సున్నితమైన సాగుదల.',
    },
    mistakes: [
      {
        en: 'Pain or dizziness — stop immediately.',
        hi: 'दर्द या चक्कर आए — तुरंत रुकें।',
        te: 'నొప్పి లేదా తల తిరగడం — వెంటనే ఆపండి.',
      },
    ],
    feedback: {
      en: 'Did the stretch feel gentle and comfortable?',
      hi: 'क्या खिंचाव हल्का और आरामदायक लगा?',
      te: 'సాగుదల సున్నితంగా, సౌకర్యంగా అనిపించిందా?',
    },
    minSeconds: 60,
    maxSeconds: 120,
    reps: null,
    needs: [],
  },

  B3: {
    id: 'B3',
    block: 'body',
    gentle: true,
    name: { en: 'Body Release & Alignment', hi: 'शरीर को ढीला करना और संतुलन', te: 'శరీర సడలింపు & సమతుల్యత' },
    why: {
      en: 'A balanced, released body lets breath and voice work without effort.',
      hi: 'संतुलित और ढीला शरीर साँस और आवाज़ को बिना ज़ोर के काम करने देता है।',
      te: 'సమతుల్యంగా, వదులుగా ఉన్న శరీరం వల్ల శ్వాస, స్వరం శ్రమ లేకుండా పనిచేస్తాయి.',
    },
    steps: [
      {
        t: {
          en: 'Stand with feet hip-width apart, knees soft.',
          hi: 'पैरों को कूल्हों की चौड़ाई पर रखकर खड़े हों, घुटने ढीले।',
          te: 'పాదాలను తుంటి వెడల్పులో ఉంచి నిలబడండి, మోకాళ్ళు వదులుగా.',
        },
      },
      {
        t: {
          en: 'Slowly roll down through your spine, then roll back up.',
          hi: 'धीरे-धीरे रीढ़ को नीचे की ओर मोड़ें, फिर धीरे से ऊपर आएँ।',
          te: 'వెన్నెముకను నెమ్మదిగా కిందికి వంచి, మళ్ళీ నెమ్మదిగా పైకి రండి.',
        },
      },
      {
        t: {
          en: 'Shake out your arms and legs.',
          hi: 'हाथों और पैरों को हिलाकर ढीला करें।',
          te: 'చేతులు, కాళ్ళను దులిపి వదులు చేయండి.',
        },
      },
      {
        if: 'mirror',
        t: {
          en: 'Side-on to the mirror: check that your ear, shoulder and hip line up.',
          hi: 'आईने की ओर बगल से खड़े हों: देखें कि कान, कंधा और कूल्हा एक सीध में हों।',
          te: 'అద్దానికి పక్కగా నిలబడండి: చెవి, భుజం, తుంటి ఒకే వరుసలో ఉన్నాయో చూడండి.',
        },
      },
      {
        t: {
          en: 'Find a balanced, upright posture with your head floating on top of your spine.',
          hi: 'संतुलित, सीधी मुद्रा पाएँ — सिर रीढ़ के ऊपर हल्का टिका रहे।',
          te: 'సమతుల్యమైన నిటారు భంగిమలో నిలబడండి — తల వెన్నెముకపై తేలుతున్నట్టు.',
        },
      },
    ],
    cue: {
      en: 'Weight even over both feet; shoulders wide, not raised.',
      hi: 'वज़न दोनों पैरों पर बराबर; कंधे चौड़े, ऊपर उठे नहीं।',
      te: 'బరువు రెండు పాదాలపై సమానంగా; భుజాలు విశాలంగా, పైకి లేపకుండా.',
    },
    mistakes: [
      { en: 'Locking the knees.', hi: 'घुटनों को लॉक करना।', te: 'మోకాళ్ళను బిగించడం.' },
      { en: 'Rolling down too fast.', hi: 'बहुत तेज़ी से नीचे झुकना।', te: 'చాలా వేగంగా కిందికి వంగడం.' },
    ],
    feedback: {
      en: 'Do you feel balanced and upright?',
      hi: 'क्या आप संतुलित और सीधे महसूस कर रहे हैं?',
      te: 'సమతుల్యంగా, నిటారుగా ఉన్నట్టు అనిపిస్తోందా?',
    },
    minSeconds: 120,
    maxSeconds: 480,
    reps: null,
    needs: [],
  },

  // -------------------------------------------------------------- BREATH
  BR1: {
    id: 'BR1',
    block: 'breath',
    name: { en: 'Low Breath Setup', hi: 'नीचे तक साँस', te: 'లోతైన శ్వాస సిద్ధత' },
    why: {
      en: 'Breathing low into the ribs gives you steady support without throat tension.',
      hi: 'पसलियों में नीचे तक साँस लेने से गले पर दबाव के बिना स्थिर सहारा मिलता है।',
      te: 'పక్కటెముకల్లోకి లోతుగా శ్వాస తీసుకుంటే గొంతుపై ఒత్తిడి లేకుండా స్థిరమైన ఆధారం వస్తుంది.',
    },
    steps: [
      {
        t: {
          en: 'Stand or sit with a neutral spine. Place your hands on your lower ribs.',
          hi: 'रीढ़ सीधी रखकर खड़े हों या बैठें। हाथ निचली पसलियों पर रखें।',
          te: 'వెన్నెముక సహజంగా ఉంచి నిలబడండి లేదా కూర్చోండి. చేతులను కింది పక్కటెముకలపై ఉంచండి.',
        },
      },
      {
        t: {
          en: 'Breathe in through your nose for 4 counts. Let the ribs widen sideways into your hands; shoulders stay still.',
          hi: 'नाक से 4 गिनती तक साँस लें। पसलियाँ हाथों की ओर बगल में फैलें; कंधे स्थिर रहें।',
          te: 'ముక్కు ద్వారా 4 లెక్కల వరకు శ్వాస తీసుకోండి. పక్కటెముకలు చేతుల వైపు పక్కలకు విస్తరించాలి; భుజాలు కదలకూడదు.',
        },
      },
      {
        if: 'mirror',
        t: {
          en: 'Watch in the mirror: your shoulders should not rise as you breathe in.',
          hi: 'आईने में देखें: साँस लेते समय कंधे ऊपर नहीं उठने चाहिए।',
          te: 'అద్దంలో చూడండి: శ్వాస తీసుకునేటప్పుడు భుజాలు పైకి లేవకూడదు.',
        },
      },
      {
        only: ['CHALLENGE'],
        t: {
          en: 'Hold gently for 4 counts — no tightness in the throat.',
          hi: '4 गिनती तक हल्के से रोकें — गले में कोई कसाव नहीं।',
          te: '4 లెక్కల వరకు సున్నితంగా ఆపండి — గొంతులో బిగుతు లేకుండా.',
        },
      },
      {
        t: {
          en: 'Breathe out slowly for 8 counts.',
          hi: '8 गिनती तक धीरे-धीरे साँस छोड़ें।',
          te: '8 లెక్కల వరకు నెమ్మదిగా శ్వాస వదలండి.',
        },
      },
      REPEAT_STEP,
    ],
    cue: {
      en: 'Ribs and belly expand; chest and shoulders stay quiet.',
      hi: 'पसलियाँ और पेट फैलते हैं; छाती और कंधे शांत रहते हैं।',
      te: 'పక్కటెముకలు, పొట్ట విస్తరిస్తాయి; ఛాతీ, భుజాలు నిశ్చలంగా ఉంటాయి.',
    },
    mistakes: [
      { en: 'Lifting the shoulders.', hi: 'कंधे ऊपर उठाना।', te: 'భుజాలు పైకి లేపడం.' },
      {
        en: 'Pulling the belly in on the in-breath.',
        hi: 'साँस लेते समय पेट अंदर खींचना।',
        te: 'శ్వాస తీసుకునేటప్పుడు పొట్టను లోపలికి లాగడం.',
      },
    ],
    feedback: {
      en: 'Did your ribs widen while your shoulders stayed still?',
      hi: 'क्या कंधे स्थिर रहते हुए पसलियाँ फैलीं?',
      te: 'భుజాలు కదలకుండా పక్కటెముకలు విస్తరించాయా?',
    },
    minSeconds: 60,
    maxSeconds: 120,
    reps: reps(4, 5, 6),
    needs: [],
  },

  BR2: {
    id: 'BR2',
    measure: 'evenness',
    // Spec: raise the hiss count as soon as the previous count stayed even.
    levelUpAfter: 1,
    block: 'breath',
    name: { en: 'Sustained Hiss', hi: 'लंबी "स्स्स"', te: 'నిరంతర హిస్' },
    why: {
      en: 'A steady hiss trains even airflow — the base of a steady voice.',
      hi: 'एक समान "स्स्स" साँस के बहाव को एक जैसा रखना सिखाती है — स्थिर आवाज़ की नींव।',
      te: 'స్థిరమైన "స్స్స్" గాలి ప్రవాహాన్ని సమానంగా ఉంచడం నేర్పుతుంది — స్థిరమైన స్వరానికి పునాది.',
    },
    steps: [
      {
        t: {
          en: 'Take a low breath for 4 counts.',
          hi: '4 गिनती में नीचे तक साँस लें।',
          te: '4 లెక్కల్లో లోతుగా శ్వాస తీసుకోండి.',
        },
      },
      {
        t: {
          en: 'Tongue tip behind your lower front teeth. Breathe out on a thin, steady "sss" for {hiss} counts.',
          hi: 'जीभ की नोक निचले सामने के दाँतों के पीछे। {hiss} गिनती तक पतली, एक-सी "स्स्स" के साथ साँस छोड़ें।',
          te: 'నాలుక కొన కింది ముందు పళ్ళ వెనుక. {hiss} లెక్కల వరకు సన్నని, స్థిరమైన "స్స్స్"తో శ్వాస వదలండి.',
        },
      },
      {
        t: {
          en: 'Keep the volume the same from start to finish — no blast at the start, no collapse at the end.',
          hi: 'शुरू से अंत तक आवाज़ एक जैसी रखें — शुरुआत में ज़ोर नहीं, अंत में गिरावट नहीं।',
          te: 'మొదటి నుంచి చివరి వరకు ఒకే శబ్దం — మొదట్లో బలంగా కాదు, చివర్లో పడిపోకుండా.',
        },
      },
      {
        t: {
          en: 'Keep your ribs open while you hiss. Stop when the air naturally runs out — never squeeze the last bit.',
          hi: '"स्स्स" करते समय पसलियाँ खुली रखें। हवा अपने आप खत्म होने पर रुकें — आख़िरी हवा कभी न निचोड़ें।',
          te: 'హిస్ చేస్తున్నప్పుడు పక్కటెముకలు తెరిచి ఉంచండి. గాలి సహజంగా అయిపోగానే ఆపండి — చివరి గాలిని ఎప్పుడూ బలవంతంగా పిండకండి.',
        },
      },
      REPEAT_STEP,
    ],
    cue: {
      en: 'A thin, even stream of air; ribs stay wide.',
      hi: 'हवा की पतली, एक-सी धारा; पसलियाँ चौड़ी रहें।',
      te: 'సన్నని, సమానమైన గాలి ధార; పక్కటెముకలు విశాలంగా ఉంటాయి.',
    },
    mistakes: [
      {
        en: 'A pulsing or bumpy hiss.',
        hi: 'रुक-रुक कर या उछलती "स्स्स"।',
        te: 'అలలలా లేదా ఎగుడుదిగుడుగా ఉండే హిస్.',
      },
      { en: 'Shoulders lifting.', hi: 'कंधे उठना।', te: 'భుజాలు పైకి లేవడం.' },
      { en: 'Chest collapsing.', hi: 'छाती का धँस जाना।', te: 'ఛాతీ కుంగిపోవడం.' },
    ],
    feedback: { en: 'Was the hiss even?', hi: 'क्या "स्स्स" एक समान थी?', te: 'హిస్ సమానంగా ఉందా?' },
    minSeconds: 90,
    maxSeconds: 180,
    reps: reps(5, 7, 10),
    needs: [],
  },

  BR3: {
    id: 'BR3',
    measure: 'evenness',
    block: 'breath',
    gentle: true,
    name: { en: 'Straw Bubbles in Water', hi: 'पानी में स्ट्रॉ के बुलबुले', te: 'నీటిలో స్ట్రా బుడగలు' },
    why: {
      en: 'Bubbling through a straw balances air and voice and takes pressure off the vocal folds.',
      hi: 'स्ट्रॉ से बुलबुले बनाने से हवा और आवाज़ संतुलित होती है और स्वर-तंतुओं पर दबाव घटता है।',
      te: 'స్ట్రా ద్వారా బుడగలు ఊదడం గాలిని, స్వరాన్ని సమతుల్యం చేసి స్వర తంతువులపై ఒత్తిడి తగ్గిస్తుంది.',
    },
    steps: [
      {
        t: {
          en: 'Fill a glass a quarter full. Put the straw 1–2 inches under the surface, not touching the bottom. Bring the glass up to you — don’t hunch over it.',
          hi: 'गिलास को एक-चौथाई भरें। स्ट्रॉ को सतह से 1–2 इंच नीचे रखें, तले को न छुए। गिलास को अपने पास उठाएँ — उस पर झुकें नहीं।',
          te: 'గ్లాసును నాలుగో వంతు నింపండి. స్ట్రాను నీటి ఉపరితలం నుంచి 1–2 అంగుళాలు లోపల ఉంచండి, అడుగును తాకకుండా. గ్లాసును మీ దగ్గరకు తీసుకురండి — దానిపై వంగకండి.',
        },
      },
      {
        t: {
          en: 'Hold the straw with your fingers so your lips stay relaxed.',
          hi: 'स्ट्रॉ को उंगलियों से पकड़ें ताकि होंठ ढीले रहें।',
          te: 'పెదవులు వదులుగా ఉండేలా స్ట్రాను వేళ్ళతో పట్టుకోండి.',
        },
      },
      {
        t: {
          en: 'Blow gentle, even bubbles with no sound.',
          hi: 'बिना आवाज़ के हल्के, एक-से बुलबुले बनाएँ।',
          te: 'శబ్దం లేకుండా సున్నితమైన, సమానమైన బుడగలు ఊదండి.',
        },
      },
      {
        t: {
          en: 'Add a soft "oooh" on a comfortable mid-low note. Do {reps} long holds.',
          hi: 'आरामदायक मध्य-नीचे सुर पर हल्का "ऊ" जोड़ें। {reps} लंबे सुर लगाएँ।',
          te: 'సౌకర్యవంతమైన మధ్య-కింది స్వరంలో మృదువైన "ఊ" జోడించండి. {reps} సార్లు పొడవుగా పట్టండి.',
        },
      },
      {
        t: {
          en: '"Motorbike rev": go from soft to louder and back to soft.',
          hi: '"मोटरबाइक रेव": धीमे से थोड़ा तेज़ और फिर धीमा।',
          te: '"మోటార్‌బైక్ రెవ్": మెల్లగా నుంచి కొంచెం గట్టిగా, మళ్ళీ మెల్లగా.',
        },
      },
      { t: GLIDE_LOW_HIGH_LOW },
    ],
    cue: {
      en: 'Cheeks wobble; vibration around the front of your face.',
      hi: 'गाल हिलते हैं; चेहरे के आगे कंपन।',
      te: 'బుగ్గలు కదులుతాయి; ముఖం ముందు భాగంలో కంపనం.',
    },
    mistakes: [
      {
        en: 'Biting or squeezing the straw.',
        hi: 'स्ट्रॉ को दाँतों से दबाना या भींचना।',
        te: 'స్ట్రాను కొరకడం లేదా నొక్కడం.',
      },
      { en: 'Hunching over the glass.', hi: 'गिलास पर झुकना।', te: 'గ్లాసుపై వంగడం.' },
    ],
    feedback: { en: 'Were the bubbles steady?', hi: 'क्या बुलबुले एक-से थे?', te: 'బుడగలు స్థిరంగా వచ్చాయా?' },
    minSeconds: 120,
    maxSeconds: 300,
    reps: reps(5, 5, 5),
    needs: ['straw', 'glass_of_water'],
  },

  BR4: {
    id: 'BR4',
    block: 'breath',
    challengeOnly: true,
    healthSensitive: true,
    name: { en: 'Breath Hold Walking', hi: 'साँस रोककर चलना', te: 'శ్వాస ఆపి నడవడం' },
    why: {
      en: 'Gentle breath holds build calm tolerance to air hunger, so you rush your breath less mid-phrase.',
      hi: 'हल्का साँस रोकना हवा की कमी के प्रति शांत सहनशीलता बनाता है, ताकि वाक्य के बीच जल्दबाज़ी में साँस न लें।',
      te: 'సున్నితంగా శ్వాస ఆపడం గాలి తక్కువైనప్పుడు ప్రశాంతంగా ఉండటం నేర్పుతుంది, అప్పుడు వాక్యం మధ్యలో తొందరగా శ్వాస తీసుకోరు.',
    },
    steps: [
      {
        t: {
          en: 'Breathe out normally, then gently hold your breath.',
          hi: 'सामान्य रूप से साँस छोड़ें, फिर हल्के से साँस रोकें।',
          te: 'సాధారణంగా శ్వాస వదిలి, తర్వాత సున్నితంగా శ్వాస ఆపండి.',
        },
      },
      {
        t: {
          en: 'Walk a few steps while holding.',
          hi: 'रोकते हुए कुछ कदम चलें।',
          te: 'ఆపుతూ కొన్ని అడుగులు నడవండి.',
        },
      },
      {
        t: {
          en: 'Resume calm breathing through your nose.',
          hi: 'नाक से शांत साँस लेना फिर शुरू करें।',
          te: 'ముక్కు ద్వారా ప్రశాంతంగా శ్వాస మళ్ళీ మొదలుపెట్టండి.',
        },
      },
      {
        t: {
          en: 'Rest fully between rounds. Do {reps} rounds.',
          hi: 'हर राउंड के बीच पूरा आराम करें। {reps} राउंड करें।',
          te: 'రౌండ్ల మధ్య పూర్తిగా విశ్రాంతి తీసుకోండి. {reps} రౌండ్లు చేయండి.',
        },
      },
    ],
    cue: {
      en: 'Calm and unhurried — the hold should never feel like a struggle.',
      hi: 'शांत और बिना जल्दबाज़ी — रोकना कभी संघर्ष जैसा न लगे।',
      te: 'ప్రశాంతంగా, తొందర లేకుండా — ఆపడం ఎప్పుడూ కష్టంగా అనిపించకూడదు.',
    },
    mistakes: [
      { en: 'Holding to discomfort.', hi: 'असहज होने तक रोकना।', te: 'అసౌకర్యం వచ్చే వరకు ఆపడం.' },
      { en: 'Gasping afterwards.', hi: 'बाद में हाँफना।', te: 'తర్వాత ఆయాసపడటం.' },
    ],
    feedback: {
      en: 'Did your breathing stay calm after each hold?',
      hi: 'क्या हर बार रोकने के बाद साँस शांत रही?',
      te: 'ప్రతిసారి ఆపిన తర్వాత శ్వాస ప్రశాంతంగా ఉందా?',
    },
    minSeconds: 120,
    maxSeconds: 180,
    reps: reps(3, 4, 5),
    needs: [],
  },

  // ----------------------------------------------------------- RESONANCE
  R1: {
    id: 'R1',
    measure: 'range',
    block: 'resonance',
    name: { en: 'NG Sirens', hi: '"ङ" साइरन', te: '"ఙ" సైరన్లు' },
    why: {
      en: 'The "ng" sound brings resonance forward and smooths the shifts across your range.',
      hi: '"ङ" ध्वनि गूँज को आगे लाती है और सुरों के बीच के बदलाव को सहज बनाती है।',
      te: '"ఙ" శబ్దం ప్రతిధ్వనిని ముందుకు తెచ్చి, స్వరాల మధ్య మార్పులను సాఫీగా చేస్తుంది.',
    },
    steps: [
      {
        t: {
          en: 'Say "song" and hold the final "ng".',
          hi: '"सॉन्ग" बोलें और आख़िरी "ङ" को पकड़े रखें।',
          te: '"సాంగ్" అని చెప్పి చివరి "ఙ"ని పట్టి ఉంచండి.',
        },
      },
      {
        t: {
          en: 'In one breath, glide up and down on the "ng" — about {glide}.',
          hi: 'एक साँस में "ङ" पर ऊपर-नीचे फिसलें — लगभग {glide}।',
          te: 'ఒకే శ్వాసలో "ఙ"పై పైకి-కిందికి జారండి — సుమారు {glide}.',
        },
      },
      {
        t: {
          en: 'Start each glide one step higher, then come back down. {reps} glides.',
          hi: 'हर बार एक सुर ऊपर से शुरू करें, फिर वापस नीचे आएँ। {reps} बार।',
          te: 'ప్రతిసారి ఒక స్వరం పైనుంచి మొదలుపెట్టి, తర్వాత మళ్ళీ కిందికి రండి. {reps} సార్లు.',
        },
      },
      SA_STEP,
      {
        t: {
          en: 'Soft voice, but not breathy. Stay inside your comfortable range{range}.',
          hi: 'आवाज़ हल्की हो, पर हवादार नहीं। अपनी आरामदायक रेंज{range} में रहें।',
          te: 'స్వరం మృదువుగా, కానీ గాలితో కూడినది కాకుండా. మీ సౌకర్యవంతమైన పరిధి{range}లోనే ఉండండి.',
        },
      },
    ],
    cue: {
      en: 'Buzz in your nose and cheeks.',
      hi: 'नाक और गालों में झनझनाहट।',
      te: 'ముక్కు, బుగ్గల్లో ఝుమ్మనే కంపనం.',
    },
    mistakes: [
      { en: 'Pushing for higher notes.', hi: 'ऊँचे सुरों के लिए ज़ोर लगाना।', te: 'పై స్వరాల కోసం బలవంతం చేయడం.' },
      { en: 'A breathy, airy sound.', hi: 'हवादार आवाज़।', te: 'గాలితో కూడిన శబ్దం.' },
    ],
    feedback: {
      en: 'Did the glide feel smooth, without breaks?',
      hi: 'क्या फिसलन बिना टूटे सहज लगी?',
      te: 'జారడం విరామం లేకుండా సాఫీగా అనిపించిందా?',
    },
    minSeconds: 90,
    maxSeconds: 180,
    reps: reps(4, 6, 8),
    needs: [],
  },

  R2: {
    id: 'R2',
    measure: 'steady_pitch',
    block: 'resonance',
    gentle: true,
    name: { en: 'Straw Phonation', hi: 'स्ट्रॉ से गुनगुनाना', te: 'స్ట్రా ద్వారా స్వరం' },
    why: {
      en: 'Humming through a straw balances air pressure so your voice works with less effort.',
      hi: 'स्ट्रॉ से गुनगुनाने पर हवा का दबाव संतुलित होता है, जिससे आवाज़ कम मेहनत में चलती है।',
      te: 'స్ట్రా ద్వారా హమ్ చేస్తే గాలి ఒత్తిడి సమతుల్యమై, స్వరం తక్కువ శ్రమతో పనిచేస్తుంది.',
    },
    steps: [
      {
        t: {
          en: 'Seal your lips gently around the straw — no biting. No air through the nose.',
          hi: 'होंठों को स्ट्रॉ के चारों ओर हल्के से बंद करें — दाँतों से न दबाएँ। नाक से हवा न निकले।',
          te: 'పెదవులను స్ట్రా చుట్టూ సున్నితంగా మూయండి — కొరకకండి. ముక్కు ద్వారా గాలి రాకూడదు.',
        },
      },
      {
        t: {
          en: 'Hum a comfortable note and feel the buzz at your lips.',
          hi: 'आरामदायक सुर पर गुनगुनाएँ और होंठों पर झनझनाहट महसूस करें।',
          te: 'సౌకర్యవంతమైన స్వరంలో హమ్ చేసి పెదవుల వద్ద కంపనం గమనించండి.',
        },
      },
      {
        t: {
          en: 'Slow glides low → high → low, soft to medium volume.',
          hi: 'धीमे-धीमे नीचे → ऊपर → नीचे फिसलें, हल्की से मध्यम आवाज़ में।',
          te: 'నెమ్మదిగా కింది → పై → కింది స్వరానికి జారండి, మృదువైన నుంచి మధ్యస్థ శబ్దంతో.',
        },
      },
      {
        t: {
          en: 'Sing a 5-note scale (do-re-mi-fa-sol-fa-mi-re-do), moving up a half step each time: {reps} sets.',
          hi: '5 सुरों का स्केल गाएँ (सा-रे-ग-म-प-म-ग-रे-सा), हर बार आधा सुर ऊपर: {reps} सेट।',
          te: '5 స్వరాల స్కేల్ పాడండి (స-రి-గ-మ-ప-మ-గ-రి-స), ప్రతిసారి అర స్వరం పైకి: {reps} సెట్లు.',
        },
      },
      SA_STEP,
      {
        t: {
          en: 'Transfer: take the straw away and sing "oo" with the same ease, then a short phrase.',
          hi: 'ट्रांसफ़र: स्ट्रॉ हटाएँ और उसी सहजता से "ऊ" गाएँ, फिर एक छोटा वाक्यांश।',
          te: 'బదిలీ: స్ట్రా తీసేసి అదే సౌలభ్యంతో "ఊ" పాడండి, తర్వాత ఒక చిన్న పదబంధం.',
        },
      },
    ],
    cue: {
      en: 'Buzz at your lips; your throat feels easy.',
      hi: 'होंठों पर झनझनाहट; गला सहज।',
      te: 'పెదవుల వద్ద కంపనం; గొంతు తేలికగా.',
    },
    mistakes: [
      { en: 'Air escaping through the nose.', hi: 'नाक से हवा निकलना।', te: 'ముక్కు ద్వారా గాలి బయటకు రావడం.' },
      { en: 'Biting the straw.', hi: 'स्ट्रॉ को दाँतों से दबाना।', te: 'స్ట్రాను కొరకడం.' },
    ],
    feedback: {
      en: 'Did the "oo" without the straw feel as easy?',
      hi: 'क्या बिना स्ट्रॉ के "ऊ" उतना ही आसान लगा?',
      te: 'స్ట్రా లేకుండా "ఊ" అంతే తేలికగా అనిపించిందా?',
    },
    minSeconds: 90,
    maxSeconds: 180,
    reps: reps(3, 3, 4),
    needs: ['straw'],
  },

  R3: {
    id: 'R3',
    block: 'resonance',
    name: { en: 'Forward Tongue Drill', hi: 'आगे जीभ का अभ्यास', te: 'ముందు నాలుక అభ్యాసం' },
    why: {
      en: 'Keeping the tongue forward frees the back of the throat and brightens your tone.',
      hi: 'जीभ को आगे रखने से गले का पिछला हिस्सा मुक्त होता है और आवाज़ उजली होती है।',
      te: 'నాలుకను ముందుకు ఉంచితే గొంతు వెనుక భాగం స్వేచ్ఛగా ఉండి, స్వరం ప్రకాశవంతంగా మారుతుంది.',
    },
    steps: [
      {
        t: {
          en: 'Rest your tongue tip behind your lower front teeth.',
          hi: 'जीभ की नोक को निचले सामने के दाँतों के पीछे टिकाएँ।',
          te: 'నాలుక కొనను కింది ముందు పళ్ళ వెనుక ఉంచండి.',
        },
      },
      {
        t: {
          en: 'Let the middle of your tongue bulge gently forward.',
          hi: 'जीभ के बीच के हिस्से को हल्का आगे उभरने दें।',
          te: 'నాలుక మధ్య భాగాన్ని సున్నితంగా ముందుకు ఉబ్బనివ్వండి.',
        },
      },
      {
        if: 'mirror',
        t: {
          en: 'Use the mirror to check the tongue tip stays touching the lower teeth.',
          hi: 'आईने में देखें कि जीभ की नोक निचले दाँतों को छूती रहे।',
          te: 'నాలుక కొన కింది పళ్ళను తాకుతూనే ఉందో అద్దంలో చూడండి.',
        },
      },
      {
        t: {
          en: 'Sing "yah-yah-yah" or "nyah" on a 5-note scale, keeping the tongue tip anchored. {reps} times.',
          hi: 'जीभ की नोक को टिकाए रखते हुए 5 सुरों पर "या-या-या" या "न्या" गाएँ। {reps} बार।',
          te: 'నాలుక కొనను అలాగే ఉంచి 5 స్వరాలపై "యా-యా-యా" లేదా "న్యా" పాడండి. {reps} సార్లు.',
        },
      },
      SA_STEP,
    ],
    cue: {
      en: 'The sound feels forward and bright; the back of your tongue is free.',
      hi: 'आवाज़ आगे और उजली लगती है; जीभ का पिछला हिस्सा मुक्त।',
      te: 'శబ్దం ముందుకు, ప్రకాశవంతంగా అనిపిస్తుంది; నాలుక వెనుక భాగం స్వేచ్ఛగా.',
    },
    mistakes: [
      { en: 'Tongue tip pulling back.', hi: 'जीभ की नोक का पीछे खिंचना।', te: 'నాలుక కొన వెనక్కి వెళ్ళడం.' },
      { en: 'Jaw clenching.', hi: 'जबड़ा भींचना।', te: 'దవడ బిగించడం.' },
    ],
    feedback: {
      en: 'Did your tongue tip stay anchored?',
      hi: 'क्या जीभ की नोक टिकी रही?',
      te: 'నాలుక కొన అలాగే నిలిచిందా?',
    },
    minSeconds: 60,
    maxSeconds: 90,
    reps: reps(4, 5, 6),
    needs: [],
  },

  R4: {
    id: 'R4',
    block: 'resonance',
    name: { en: 'Soft Palate Coordination', hi: 'नरम तालु का तालमेल', te: 'మృదు తాలువు సమన్వయం' },
    why: {
      en: 'Switching between "ng" and "ah" teaches the soft palate to lift and lower freely.',
      hi: '"ङ" और "आ" के बीच बदलने से तालु का नरम हिस्सा आसानी से उठना-गिरना सीखता है।',
      te: '"ఙ", "ఆ" మధ్య మారడం వల్ల మృదు తాలువు స్వేచ్ఛగా పైకి-కిందికి కదలడం నేర్చుకుంటుంది.',
    },
    steps: [
      {
        t: {
          en: 'On one comfortable note, alternate slowly: "ng" (sound through the nose), then "ah" (sound through the mouth).',
          hi: 'एक आरामदायक सुर पर धीरे-धीरे बदलें: "ङ" (नाक से आवाज़), फिर "आ" (मुँह से आवाज़)।',
          te: 'ఒక సౌకర్యవంతమైన స్వరంలో నెమ్మదిగా మార్చండి: "ఙ" (ముక్కు ద్వారా శబ్దం), తర్వాత "ఆ" (నోటి ద్వారా శబ్దం).',
        },
      },
      {
        t: {
          en: '"ng-ah, ng-ah" — {reps} times.',
          hi: '"ङ-आ, ङ-आ" — {reps} बार।',
          te: '"ఙ-ఆ, ఙ-ఆ" — {reps} సార్లు.',
        },
      },
      {
        t: {
          en: 'Now do it on a 5-note scale.',
          hi: 'अब इसे 5 सुरों के स्केल पर करें।',
          te: 'ఇప్పుడు దీన్ని 5 స్వరాల స్కేల్‌పై చేయండి.',
        },
      },
      SA_STEP,
    ],
    cue: {
      en: 'A gentle yawn feeling helps the palate lift on "ah".',
      hi: '"आ" पर हल्की जम्हाई जैसा एहसास तालु को उठाने में मदद करता है।',
      te: '"ఆ" దగ్గర చిన్న ఆవలింత లాంటి భావన తాలువును పైకి లేపడానికి సహాయపడుతుంది.',
    },
    mistakes: [
      { en: 'Rushing the switch.', hi: 'जल्दी-जल्दी बदलना।', te: 'తొందరగా మార్చడం.' },
      { en: 'Pushing the volume.', hi: 'आवाज़ पर ज़ोर डालना।', te: 'శబ్దాన్ని బలవంతం చేయడం.' },
    ],
    feedback: {
      en: 'Could you feel the switch between nose and mouth?',
      hi: 'क्या नाक और मुँह के बीच का बदलाव महसूस हुआ?',
      te: 'ముక్కు, నోటి మధ్య మార్పు అనిపించిందా?',
    },
    minSeconds: 60,
    maxSeconds: 120,
    reps: reps(6, 8, 10),
    needs: [],
  },

  R5: {
    id: 'R5',
    block: 'resonance',
    gentle: true,
    name: { en: 'Humming / Lip Trill', hi: 'गुनगुनाना / होंठों का कंपन', te: 'హమ్మింగ్ / పెదవుల ట్రిల్' },
    why: {
      en: 'Humming and lip trills wake up resonance with very little effort on the vocal folds.',
      hi: 'गुनगुनाना और होंठों का कंपन स्वर-तंतुओं पर बहुत कम मेहनत के साथ गूँज जगाते हैं।',
      te: 'హమ్ చేయడం, పెదవుల ట్రిల్ స్వర తంతువులపై చాలా తక్కువ శ్రమతో ప్రతిధ్వనిని మేల్కొల్పుతాయి.',
    },
    steps: [
      {
        t: {
          en: 'Hum "mmm" with lips lightly closed and teeth apart — or do a lip trill ("brrr").',
          hi: 'होंठ हल्के बंद और दाँत अलग रखकर "म्म्म" गुनगुनाएँ — या होंठों से "ब्र्र्र" करें।',
          te: 'పెదవులు తేలికగా మూసి, పళ్ళు దూరంగా ఉంచి "మ్మ్మ్" అని హమ్ చేయండి — లేదా పెదవుల ట్రిల్ ("బ్ర్ర్ర్") చేయండి.',
        },
      },
      {
        if: 'no_straw',
        t: {
          en: 'Tip: puff your cheeks a little while humming — it works like a straw.',
          hi: 'सुझाव: गुनगुनाते समय गाल थोड़े फुलाएँ — यह स्ट्रॉ जैसा काम करता है।',
          te: 'చిట్కా: హమ్ చేస్తున్నప్పుడు బుగ్గలను కొద్దిగా ఉబ్బించండి — ఇది స్ట్రాలా పనిచేస్తుంది.',
        },
      },
      { t: GLIDE_LOW_HIGH_LOW },
      {
        t: {
          en: 'Then a 5-note scale, {reps} times.',
          hi: 'फिर 5 सुरों का स्केल, {reps} बार।',
          te: 'తర్వాత 5 స్వరాల స్కేల్, {reps} సార్లు.',
        },
      },
      SA_STEP,
    ],
    cue: {
      en: 'A tickling buzz on your lips.',
      hi: 'होंठों पर गुदगुदी जैसी झनझनाहट।',
      te: 'పెదవులపై చక్కిలిగింతలా కంపనం.',
    },
    mistakes: [
      { en: 'Pressing the lips tightly.', hi: 'होंठों को कसकर दबाना।', te: 'పెదవులను గట్టిగా నొక్కడం.' },
      {
        en: 'The lip trill keeps stopping — support the corners of your mouth with your fingers.',
        hi: 'होंठों का कंपन बार-बार रुकता है — उंगलियों से मुँह के कोनों को सहारा दें।',
        te: 'ట్రిల్ మాటిమాటికీ ఆగిపోతోంది — వేళ్ళతో నోటి మూలలకు ఆసరా ఇవ్వండి.',
      },
    ],
    feedback: {
      en: 'Did you feel the buzz on your lips?',
      hi: 'क्या होंठों पर झनझनाहट महसूस हुई?',
      te: 'పెదవులపై కంపనం అనిపించిందా?',
    },
    minSeconds: 60,
    maxSeconds: 120,
    reps: reps(3, 4, 5),
    needs: [],
  },

  // --------------------------------------------------------------- RANGE
  RA1: {
    id: 'RA1',
    measure: 'range',
    block: 'range',
    name: { en: 'Easy Range Sirens', hi: 'आसान रेंज साइरन', te: 'సులభ పరిధి సైరన్లు' },
    why: {
      en: 'Smooth, soft sirens gently stretch your range without strain.',
      hi: 'सहज, हल्के साइरन बिना तनाव के आपकी रेंज को धीरे-धीरे बढ़ाते हैं।',
      te: 'మృదువైన, సాఫీ సైరన్లు ఒత్తిడి లేకుండా మీ పరిధిని నెమ్మదిగా విస్తరిస్తాయి.',
    },
    steps: [
      {
        t: {
          en: 'On "oo" or a lip trill, glide from your lowest comfortable note to your highest and back.',
          hi: '"ऊ" या होंठों के कंपन पर, सबसे नीचे के आरामदायक सुर से सबसे ऊँचे तक और वापस फिसलें।',
          te: '"ఊ" లేదా పెదవుల ట్రిల్‌పై, అత్యంత కింది సౌకర్యవంతమైన స్వరం నుంచి అత్యంత పై స్వరానికి, మళ్ళీ వెనక్కి జారండి.',
        },
      },
      {
        t: {
          en: 'Keep it smooth and soft. Stay inside your comfortable range{range}.',
          hi: 'इसे सहज और हल्का रखें। अपनी आरामदायक रेंज{range} में रहें।',
          te: 'సాఫీగా, మృదువుగా ఉంచండి. మీ సౌకర్యవంతమైన పరిధి{range}లోనే ఉండండి.',
        },
      },
      {
        t: {
          en: 'Widen by one step at a time — never past discomfort. {reps} sirens.',
          hi: 'एक बार में एक सुर बढ़ाएँ — असहजता से आगे कभी नहीं। {reps} साइरन।',
          te: 'ఒకసారి ఒక స్వరం మాత్రమే పెంచండి — అసౌకర్యం దాటి ఎప్పుడూ కాదు. {reps} సైరన్లు.',
        },
      },
      SA_STEP,
    ],
    cue: {
      en: 'Light and easy at the top; no squeezing.',
      hi: 'ऊपर हल्का और आसान; कोई कसाव नहीं।',
      te: 'పై స్వరాల్లో తేలికగా, సులభంగా; బిగుతు లేకుండా.',
    },
    mistakes: [
      { en: 'Reaching up with the chin.', hi: 'ठुड्डी उठाकर ऊपर पहुँचना।', te: 'గడ్డం పైకెత్తి అందుకోవడం.' },
      {
        en: 'Getting louder as you go higher.',
        hi: 'ऊपर जाते हुए आवाज़ तेज़ करना।',
        te: 'పైకి వెళ్ళేకొద్దీ గట్టిగా పాడటం.',
      },
    ],
    feedback: {
      en: 'Did the siren stay smooth all the way?',
      hi: 'क्या साइरन पूरे समय सहज रहा?',
      te: 'సైరన్ మొత్తం సాఫీగా సాగిందా?',
    },
    minSeconds: 60,
    maxSeconds: 180,
    reps: reps(3, 4, 6),
    needs: [],
  },

  RA2: {
    id: 'RA2',
    measure: 'steady_pitch',
    block: 'range',
    minLevel: 'intermediate',
    name: {
      en: 'Messa di Voce',
      hi: 'मेस्सा दि वोचे (एक सुर पर आवाज़ घटाना-बढ़ाना)',
      te: 'మెస్సా డి వోచే (ఒకే స్వరంపై శబ్దం పెంచి-తగ్గించడం)',
    },
    why: {
      en: 'Swelling and shrinking on one note builds fine control of volume and breath.',
      hi: 'एक सुर पर आवाज़ बढ़ाने-घटाने से आवाज़ और साँस पर बारीक नियंत्रण बनता है।',
      te: 'ఒకే స్వరంలో శబ్దాన్ని పెంచి-తగ్గించడం వల్ల శబ్దం, శ్వాసపై సూక్ష్మ నియంత్రణ వస్తుంది.',
    },
    steps: [
      {
        t: {
          en: 'Choose a comfortable note.',
          hi: 'एक आरामदायक सुर चुनें।',
          te: 'ఒక సౌకర్యవంతమైన స్వరాన్ని ఎంచుకోండి.',
        },
      },
      {
        t: {
          en: 'Start soft, swell gradually to medium-loud, then return to soft — all in one breath.',
          hi: 'हल्के से शुरू करें, धीरे-धीरे मध्यम-तेज़ तक बढ़ाएँ, फिर वापस हल्का — सब एक साँस में।',
          te: 'మృదువుగా మొదలుపెట్టి, నెమ్మదిగా మధ్యస్థ-గట్టి వరకు పెంచి, మళ్ళీ మృదువుగా రండి — అన్నీ ఒకే శ్వాసలో.',
        },
      },
      {
        t: {
          en: 'Repeat on {reps} different notes.',
          hi: '{reps} अलग-अलग सुरों पर दोहराएँ।',
          te: '{reps} వేర్వేరు స్వరాలపై చేయండి.',
        },
      },
      SA_STEP,
    ],
    cue: {
      en: 'The pitch stays steady while only the volume changes.',
      hi: 'सुर स्थिर रहता है, केवल आवाज़ की तीव्रता बदलती है।',
      te: 'స్వరం స్థిరంగా ఉంటుంది, శబ్దం మాత్రమే మారుతుంది.',
    },
    mistakes: [
      {
        en: 'The pitch going sharp as you get louder.',
        hi: 'तेज़ होते हुए सुर का ऊपर चढ़ जाना।',
        te: 'గట్టిగా పాడేటప్పుడు స్వరం పైకి వెళ్ళడం.',
      },
      {
        en: 'Pushing past medium-loud.',
        hi: 'मध्यम-तेज़ से ज़्यादा ज़ोर लगाना।',
        te: 'మధ్యస్థ-గట్టి కంటే ఎక్కువ బలవంతం.',
      },
    ],
    feedback: {
      en: 'Did the note stay steady while the volume changed?',
      hi: 'क्या आवाज़ बदलते समय सुर स्थिर रहा?',
      te: 'శబ్దం మారుతున్నప్పుడు స్వరం స్థిరంగా ఉందా?',
    },
    minSeconds: 120,
    maxSeconds: 240,
    reps: reps(4, 5, 6),
    needs: [],
  },

  // ------------------------------------------------------------ TRANSFER
  T1: {
    id: 'T1',
    block: 'transfer',
    name: { en: 'Transfer', hi: 'ट्रांसफ़र', te: 'బదిలీ' },
    why: {
      en: 'Using today’s easy feeling on real words is what makes the practice stick.',
      hi: 'आज की सहजता को असली शब्दों पर लगाना ही अभ्यास को टिकाऊ बनाता है।',
      te: 'ఈరోజు వచ్చిన సౌలభ్యాన్ని నిజమైన మాటలపై వాడితేనే సాధన నిలుస్తుంది.',
    },
    steps: [
      {
        t: {
          en: 'Repeat today’s main exercise once more without any tool.',
          hi: 'आज का मुख्य अभ्यास एक बार बिना किसी साधन के फिर करें।',
          te: 'ఈరోజు ముఖ్య వ్యాయామాన్ని ఏ సాధనం లేకుండా మరోసారి చేయండి.',
        },
      },
      {
        if: 'spoken',
        t: {
          en: 'Now say your line with the same ease: “{line}”',
          hi: 'अब उसी सहजता से अपनी पंक्ति बोलें: “{line}”',
          te: 'ఇప్పుడు అదే సౌలభ్యంతో మీ వాక్యం చెప్పండి: “{line}”',
        },
      },
      {
        if: 'sung',
        t: {
          en: 'Now sing your phrase with the same ease: “{line}”',
          hi: 'अब उसी सहजता से अपना वाक्यांश गाएँ: “{line}”',
          te: 'ఇప్పుడు అదే సౌలభ్యంతో మీ పదబంధం పాడండి: “{line}”',
        },
      },
      {
        t: {
          en: 'Do it twice. Notice what feels easier than before the warm-up.',
          hi: 'इसे दो बार करें। ध्यान दें कि वार्म-अप से पहले की तुलना में क्या आसान लगा।',
          te: 'రెండుసార్లు చేయండి. వార్మ్-అప్‌కు ముందుతో పోలిస్తే ఏది తేలికగా అనిపించిందో గమనించండి.',
        },
      },
    ],
    cue: {
      en: 'The same easy breath and forward buzz — now on real words.',
      hi: 'वही सहज साँस और आगे की झनझनाहट — अब असली शब्दों पर।',
      te: 'అదే సులభమైన శ్వాస, ముందు కంపనం — ఇప్పుడు నిజమైన మాటలపై.',
    },
    mistakes: [
      {
        en: 'Slipping back into old habits — pushing or rushing.',
        hi: 'पुरानी आदतों पर लौटना — ज़ोर लगाना या जल्दबाज़ी।',
        te: 'పాత అలవాట్లకు తిరిగి వెళ్ళడం — బలవంతం లేదా తొందర.',
      },
    ],
    feedback: {
      en: 'Did the line feel easier than usual?',
      hi: 'क्या पंक्ति सामान्य से आसान लगी?',
      te: 'వాక్యం మామూలు కంటే తేలికగా అనిపించిందా?',
    },
    minSeconds: 30,
    maxSeconds: 90,
    reps: null,
    needs: [],
  },

  // ----------------------------------------------------------- COOL DOWN
  C1: {
    id: 'C1',
    block: 'cool_down',
    name: { en: 'Vocal Fry Cool Down', hi: 'वोकल फ्राई कूल-डाउन', te: 'వోకల్ ఫ్రై కూల్-డౌన్' },
    why: {
      en: 'Quiet, low sounds relax the vocal folds after work.',
      hi: 'धीमी, नीची आवाज़ें काम के बाद स्वर-तंतुओं को आराम देती हैं।',
      te: 'నిశ్శబ్దమైన, తక్కువ శబ్దాలు పని తర్వాత స్వర తంతువులకు విశ్రాంతినిస్తాయి.',
    },
    steps: [
      {
        t: {
          en: 'Make a very gentle, quiet creaky sound on a low note for a few seconds. Rest, then repeat — {reps} times.',
          hi: 'नीचे सुर पर कुछ सेकंड के लिए बहुत हल्की, धीमी चरमराती आवाज़ निकालें। आराम करें, फिर दोहराएँ — {reps} बार।',
          te: 'కింది స్వరంలో కొన్ని సెకన్ల పాటు చాలా సున్నితమైన, నిశ్శబ్దమైన కిర్రుమనే శబ్దం చేయండి. విశ్రాంతి తీసుకుని మళ్ళీ — {reps} సార్లు.',
        },
      },
      {
        if: 'straw',
        t: {
          en: 'Then hum through your straw on slow descending glides.',
          hi: 'फिर स्ट्रॉ से धीरे-धीरे नीचे की ओर फिसलते हुए गुनगुनाएँ।',
          te: 'తర్వాత స్ట్రా ద్వారా నెమ్మదిగా కిందికి జారుతూ హమ్ చేయండి.',
        },
      },
      {
        if: 'no_straw',
        t: {
          en: 'Then hum or lip-trill on slow descending glides.',
          hi: 'फिर धीरे-धीरे नीचे की ओर फिसलते हुए गुनगुनाएँ या होंठों से कंपन करें।',
          te: 'తర్వాత నెమ్మదిగా కిందికి జారుతూ హమ్ లేదా పెదవుల ట్రిల్ చేయండి.',
        },
      },
    ],
    cue: {
      en: 'Effortless and quiet — like a relaxed sigh.',
      hi: 'बिना मेहनत और शांत — जैसे आराम से आह भरना।',
      te: 'శ్రమ లేకుండా, నిశ్శబ్దంగా — ప్రశాంతమైన నిట్టూర్పులా.',
    },
    mistakes: [{ en: 'Pushing the fry louder.', hi: 'फ्राई को ज़ोर से करना।', te: 'ఫ్రైని గట్టిగా చేయడం.' }],
    feedback: {
      en: 'Does your voice feel relaxed now?',
      hi: 'क्या अब आपकी आवाज़ आरामदायक महसूस हो रही है?',
      te: 'ఇప్పుడు మీ స్వరం విశ్రాంతిగా అనిపిస్తోందా?',
    },
    minSeconds: 30,
    maxSeconds: 120,
    reps: reps(3, 3, 3),
    needs: [],
  },

  C2: {
    id: 'C2',
    measure: 'steady_pitch',
    block: 'cool_down',
    gentle: true,
    name: { en: 'Straw Cool Down', hi: 'स्ट्रॉ कूल-डाउन', te: 'స్ట్రా కూల్-డౌన్' },
    why: {
      en: 'Soft straw glides bring the voice back to easy speaking.',
      hi: 'स्ट्रॉ से हल्की फिसलन आवाज़ को सहज बोलचाल पर लौटाती है।',
      te: 'స్ట్రాతో మృదువైన జారింపులు స్వరాన్ని సులభమైన మాటల స్థితికి తెస్తాయి.',
    },
    steps: [
      {
        t: {
          en: 'Hum through the straw on slow descending glides at soft volume, {reps} times.',
          hi: 'स्ट्रॉ से धीरे-धीरे नीचे की ओर फिसलते हुए हल्की आवाज़ में {reps} बार गुनगुनाएँ।',
          te: 'స్ట్రా ద్వారా నెమ్మదిగా కిందికి జారుతూ మృదువైన శబ్దంతో {reps} సార్లు హమ్ చేయండి.',
        },
      },
      {
        t: {
          en: 'Take the straw away and speak a sentence normally.',
          hi: 'स्ट्रॉ हटाएँ और एक वाक्य सामान्य रूप से बोलें।',
          te: 'స్ట్రా తీసేసి ఒక వాక్యాన్ని మామూలుగా మాట్లాడండి.',
        },
      },
    ],
    cue: {
      en: 'An easy, soft buzz at the lips.',
      hi: 'होंठों पर सहज, हल्की झनझनाहट।',
      te: 'పెదవుల వద్ద సులభమైన, మృదువైన కంపనం.',
    },
    mistakes: [
      {
        en: 'Getting louder on the way down.',
        hi: 'नीचे आते हुए आवाज़ तेज़ करना।',
        te: 'కిందికి వచ్చేటప్పుడు గట్టిగా చేయడం.',
      },
    ],
    feedback: {
      en: 'Does your speaking voice feel easy now?',
      hi: 'क्या अब बोलने की आवाज़ सहज लग रही है?',
      te: 'ఇప్పుడు మాట్లాడే స్వరం సులభంగా అనిపిస్తోందా?',
    },
    minSeconds: 30,
    maxSeconds: 120,
    reps: reps(4, 4, 4),
    needs: ['straw'],
  },
};

/** R1 glide width by progression level (0 = a fifth, 1 = an octave, 2+ = full range). */
export const GLIDE_WIDTHS: readonly L[] = [
  { en: 'a fifth (5 notes)', hi: 'पंचम तक (5 सुर)', te: 'పంచమం వరకు (5 స్వరాలు)' },
  { en: 'an octave', hi: 'एक सप्तक', te: 'ఒక సప్తకం' },
  { en: 'your full comfortable range', hi: 'आपकी पूरी आरामदायक रेंज', te: 'మీ పూర్తి సౌకర్యవంతమైన పరిధి' },
];

/** BR2 hiss ladder: counts by progression level. */
export const HISS_LADDER = [12, 16, 20, 24] as const;

/** Lines used in the transfer step when the user hasn't chosen one. */
export const DEFAULT_LINES: { spoken: L; sung: L } = {
  spoken: {
    en: 'Good morning everyone, thank you for being here today.',
    hi: 'सभी को सुप्रभात, आज यहाँ आने के लिए धन्यवाद।',
    te: 'అందరికీ శుభోదయం, ఈరోజు ఇక్కడికి వచ్చినందుకు ధన్యవాదాలు.',
  },
  sung: {
    en: 'Twinkle, twinkle, little star',
    hi: 'सा रे ग म प ध नि सां',
    te: 'స రి గ మ ప ద ని స',
  },
};
