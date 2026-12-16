import { useState, useEffect, useCallback } from 'react';
import { soundManager } from './soundManager';
import { naiaSpeech, pickNaiaVoice } from './naiaSpeech';
import type { NaiaEmotion } from './naiaTheme';

export interface SpeakNaiaOptions {
  blocks: string[];
  emotion?: NaiaEmotion;
  onBeforeSpeak?: () => void;
}

export function useNaiaSpeech(isMuted: boolean) {
  const [speechAvailable, setSpeechAvailable] = useState(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window
  );
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    setSpeechAvailable(true);
    const warmUpVoices = () => {
      pickNaiaVoice();
    };
    warmUpVoices();
    const retryTimer = setTimeout(warmUpVoices, 250);
    window.speechSynthesis.addEventListener?.('voiceschanged', warmUpVoices);
    return () => {
      clearTimeout(retryTimer);
      window.speechSynthesis.removeEventListener?.('voiceschanged', warmUpVoices);
    };
  }, []);

  const stopSpeech = useCallback(() => {
    naiaSpeech.stop(false);
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    const handleExternalStop = () => setIsSpeaking(false);
    window.addEventListener('naiaStopSpeech', handleExternalStop);
    return () => {
      window.removeEventListener('naiaStopSpeech', handleExternalStop);
      stopSpeech();
    };
  }, [stopSpeech]);

  const toggleSpeech = useCallback(
    ({ blocks, emotion = 'neutral', onBeforeSpeak }: SpeakNaiaOptions) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

      if (isMuted || soundManager.isMuted) {
        stopSpeech();
        return;
      }

      if (isSpeaking) {
        stopSpeech();
        return;
      }

      const validBlocks = blocks.filter(Boolean);
      if (validBlocks.length === 0) return;

      onBeforeSpeak?.();

      naiaSpeech.speak({
        blocks: validBlocks,
        emotion,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    },
    [isMuted, isSpeaking, stopSpeech]
  );

  return {
    speechAvailable,
    isSpeaking,
    stopSpeech,
    toggleSpeech,
  };
}
