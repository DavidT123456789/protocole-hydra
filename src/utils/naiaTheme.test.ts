import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NAIA_EMOTIONS,
  NAIA_EMOTION_THEMES,
  getNaiaEmotionTheme,
  type NaiaEmotion,
} from './naiaTheme';

const EXPECTED_COLOR_FAMILY: Record<NaiaEmotion, string> = {
  neutral: 'cyan',
  alert: 'amber',
  happy: 'emerald',
  thinking: 'indigo',
  sad: 'slate',
};

test('every NAÏA emotion uses a consistent color family across avatar, bubbles, rooms, and cinematics', () => {
  for (const emotion of NAIA_EMOTIONS) {
    const theme = getNaiaEmotionTheme(emotion);
    const family = EXPECTED_COLOR_FAMILY[emotion];

    assert.equal(theme, NAIA_EMOTION_THEMES[emotion]);
    assert.ok(theme.stroke.startsWith('#'), `expected hex stroke for ${emotion}`);
    assert.ok(theme.glow.includes(family), `expected glow to match ${family} for ${emotion}`);
    assert.ok(theme.tag.includes(family), `expected speaker tag to match ${family} for ${emotion}`);
    assert.ok(
      theme.bubbleSurface.includes(`border-${family}-`),
      `expected bubbleSurface border to match ${family} for ${emotion}`
    );
    assert.ok(
      theme.dockedSurface.includes(`border-${family}-`),
      `expected dockedSurface border to match ${family} for ${emotion}`
    );
    assert.ok(
      theme.roomBubbleBorder.includes(`border-${family}-`),
      `expected roomBubbleBorder to match ${family} for ${emotion}`
    );
    assert.ok(
      theme.roomUnreadCue.includes(`border-${family}-`) &&
        theme.roomUnreadCue.includes(`text-${family}-`),
      `expected roomUnreadCue to match ${family} for ${emotion}`
    );
    assert.ok(
      theme.cinematicSurface.includes(`border-${family}-`),
      `expected cinematicSurface border to match ${family} for ${emotion}`
    );
    assert.ok(
      theme.deckBorder.includes(`border-${family}-`),
      `expected deckBorder to match ${family} for ${emotion}`
    );
    assert.ok(
      theme.audioActive.includes(`text-${family}-`) &&
        theme.audioActive.includes(`bg-${family}-`),
      `expected audioActive to match ${family} for ${emotion}`
    );
  }
});

test('getNaiaEmotionTheme defaults to neutral theme when called without argument', () => {
  assert.equal(getNaiaEmotionTheme(), NAIA_EMOTION_THEMES.neutral);
});
