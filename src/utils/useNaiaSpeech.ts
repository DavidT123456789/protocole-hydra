import { useState, useEffect, useCallback, useRef } from 'react';
import { soundManager } from './soundManager';
import { naiaSpeech, warmUpSpeechVoices, type SpeechPersona } from './naiaSpeech';
import type { NaiaEmotion } from './naiaTheme';

export interface SpeakNaiaOptions {
  id?: string;
  blocks: string[];
  emotion?: NaiaEmotion;
  persona?: SpeechPersona;
  onBeforeSpeak?: () => void;
}

export function useNaiaSpeech(isMuted: boolean) {
  const [speechAvailable, setSpeechAvailable] = useState(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window
  );
  const [activeSpeechId, setActiveSpeechId] = useState<string | null>(null);
  const isOwningSpeechRef = useRef(false);
  const isSpeaking = activeSpeechId !== null;

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    setSpeechAvailable(true);
    warmUpSpeechVoices();
  }, []);

  const stopSpeech = useCallback(() => {
    setActiveSpeechId(null);
    if (isOwningSpeechRef.current) {
      isOwningSpeechRef.current = false;
      naiaSpeech.stop(false);
    }
  }, []);

  useEffect(() => {
    const handleExternalStop = () => {
      isOwningSpeechRef.current = false;
      setActiveSpeechId(null);
    };
    window.addEventListener('naiaStopSpeech', handleExternalStop);
    return () => {
      window.removeEventListener('naiaStopSpeech', handleExternalStop);
      stopSpeech();
    };
  }, [stopSpeech]);

  const toggleSpeech = useCallback(
    ({ id = 'default', blocks, emotion = 'neutral', persona = 'naia', onBeforeSpeak }: SpeakNaiaOptions) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

      if (isMuted || soundManager.isMuted) {
        stopSpeech();
        return;
      }

      if (activeSpeechId === id) {
        stopSpeech();
        return;
      }

      const validBlocks = blocks.filter(Boolean);
      if (validBlocks.length === 0) return;

      onBeforeSpeak?.();

      naiaSpeech.speak({
        blocks: validBlocks,
        emotion,
        persona,
        onStart: () => {
          isOwningSpeechRef.current = true;
          setActiveSpeechId(id);
        },
        onEnd: () => {
          isOwningSpeechRef.current = false;
          setActiveSpeechId((prev) => (prev === id ? null : prev));
        },
      });
    },
    [isMuted, activeSpeechId, stopSpeech]
  );

  return {
    speechAvailable,
    isSpeaking,
    activeSpeechId,
    stopSpeech,
    toggleSpeech,
  };
}
