import type { L } from '@/i18n';

/** Everyday prompts for the 1-minute speaking check. */
export const TALK_TOPICS: { id: string; text: L }[] = [
  {
    id: 'morning',
    text: {
      en: 'Describe your usual morning, from waking up to leaving home.',
      hi: 'अपनी आम सुबह के बारे में बताइए, उठने से लेकर घर से निकलने तक।',
      te: 'నిద్ర లేచినప్పటి నుండి ఇంటి నుండి బయలుదేరే వరకు మీ సాధారణ ఉదయాన్ని వివరించండి.',
    },
  },
  {
    id: 'film',
    text: {
      en: 'Tell a friend about a film or show you enjoyed, and why.',
      hi: 'किसी दोस्त को ऐसी फ़िल्म या शो के बारे में बताइए जो आपको पसंद आया, और क्यों।',
      te: 'మీకు నచ్చిన సినిమా లేదా షో గురించి, ఎందుకు నచ్చిందో స్నేహితుడికి చెప్పండి.',
    },
  },
  {
    id: 'job',
    text: {
      en: 'Explain what you do (work or study) to a ten-year-old.',
      hi: 'आप क्या करते हैं (काम या पढ़ाई), यह दस साल के बच्चे को समझाइए।',
      te: 'మీరు ఏం చేస్తారో (పని లేదా చదువు) పదేళ్ల పిల్లవాడికి వివరించండి.',
    },
  },
  {
    id: 'food',
    text: {
      en: 'Describe your favourite dish and how it is made.',
      hi: 'अपने पसंदीदा व्यंजन और उसे बनाने का तरीका बताइए।',
      te: 'మీకు ఇష్టమైన వంటకం, దాన్ని ఎలా చేస్తారో వివరించండి.',
    },
  },
  {
    id: 'place',
    text: {
      en: 'Talk about a place you would like to visit, and what you would do there.',
      hi: 'ऐसी जगह के बारे में बताइए जहाँ आप जाना चाहते हैं, और वहाँ क्या करेंगे।',
      te: 'మీరు చూడాలనుకునే ప్రదేశం గురించి, అక్కడ ఏం చేస్తారో చెప్పండి.',
    },
  },
  {
    id: 'skill',
    text: {
      en: 'Teach the listener something you are good at, step by step.',
      hi: 'जिस चीज़ में आप अच्छे हैं, वह सुनने वाले को क़दम-दर-क़दम सिखाइए।',
      te: 'మీకు బాగా వచ్చిన ఒక విషయాన్ని శ్రోతకు దశలవారీగా నేర్పండి.',
    },
  },
  {
    id: 'proud',
    text: {
      en: 'Describe a moment you felt proud of yourself.',
      hi: 'ऐसे पल के बारे में बताइए जब आपको ख़ुद पर गर्व हुआ।',
      te: 'మీ గురించి మీరు గర్వపడిన ఒక క్షణాన్ని వివరించండి.',
    },
  },
];
