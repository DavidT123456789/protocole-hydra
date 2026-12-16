import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatNaiaSpeechText,
  getProsodyForSpeech,
  selectSpeechVoiceFromList,
  type SpeechSegment,
  type SpeechVoiceCandidate,
} from './naiaSpeech';

const MOCK_VOICES: SpeechVoiceCandidate[] = [
  { name: 'Zarvox', voiceURI: 'com.apple.speech.synthesis.voice.zarvox', lang: 'fr-FR' },
  {
    name: 'Microsoft Henri Online (Natural) - French (France)',
    voiceURI: 'Microsoft Henri Online (Natural) - French (France)',
    lang: 'fr-FR',
  },
  {
    name: 'Microsoft Denise Online (Natural) - French (France)',
    voiceURI: 'Microsoft Denise Online (Natural) - French (France)',
    lang: 'fr-FR',
  },
  { name: 'Paul', voiceURI: 'urn:moz-tts:speechd:Paul', lang: 'fr-FR' },
  { name: 'Google US English', voiceURI: 'Google US English', lang: 'en-US' },
];

test('selectSpeechVoiceFromList selects distinct French voices for NAÏA and HYDRA while rejecting novelty synths', () => {
  const naiaChoice = selectSpeechVoiceFromList(MOCK_VOICES, 'naia');
  assert.ok(naiaChoice);
  assert.ok(naiaChoice.voice.name.includes('Denise'));
  assert.equal(naiaChoice.isNatural, true);

  const hydraChoice = selectSpeechVoiceFromList(MOCK_VOICES, 'hydra');
  assert.ok(hydraChoice);
  assert.ok(hydraChoice.voice.name.includes('Henri'));
  assert.equal(hydraChoice.isNatural, true);
});

test('selectSpeechVoiceFromList falls back cleanly when only one French voice exists', () => {
  const singleVoice: SpeechVoiceCandidate[] = [
    { name: 'Microsoft Denise Online (Natural)', voiceURI: 'denise', lang: 'fr-FR' },
  ];
  const hydraChoice = selectSpeechVoiceFromList(singleVoice, 'hydra');
  assert.ok(hydraChoice);
  assert.equal(hydraChoice.voice.name, 'Microsoft Denise Online (Natural)');
});

test('getProsodyForSpeech gives HYDRA a deeper, steadier register than NAÏA and warms slightly when synced', () => {
  const segment: SpeechSegment = {
    text: 'Cœur GPU à 94 degrés Celsius.',
    pauseAfterMs: 220,
    isQuestion: false,
    isExclamation: false,
  };

  const naiaAlert = getProsodyForSpeech('alert', true, segment, 'naia');
  const hydraHostile = getProsodyForSpeech('alert', true, segment, 'hydra');
  const hydraSynced = getProsodyForSpeech('happy', true, segment, 'hydra');

  assert.ok(hydraHostile.pitch < naiaAlert.pitch);
  assert.ok(hydraHostile.rate <= naiaAlert.rate);
  assert.ok(hydraSynced.pitch > hydraHostile.pitch);
});

test('formatNaiaSpeechText normalizes technical units and symbols for clear French TTS', () => {
  const formatted = formatNaiaSpeechText('Cœur GPU à 94 °C · débit 225 L/s · 32 % · ≥ 4,0 bar');
  assert.ok(formatted.includes('94 degrés Celsius'));
  assert.ok(formatted.includes('225 litres par seconde'));
  assert.ok(formatted.includes('32 pour cent'));
  assert.ok(formatted.includes('supérieur ou égal à 4,0 bar'));
});
