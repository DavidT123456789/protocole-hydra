import type { RoomAmbienceMode } from '../v2/types';

interface AmbienceSession {
  id: number;
  mode: RoomAmbienceMode;
  masterGain: GainNode;
  duckGain: GainNode;
  updateStabilization: (ratio: number, now: number) => void;
  cleanup: () => void;
}

interface NoiseBufferCache {
  ctx: AudioContext;
  pink: AudioBuffer;
  brown: AudioBuffer;
}

interface ChordVoicing {
  pad: number[];
  melody: number[];
}

// Luminous C Major / G Lydian-pentatonic palette for Salle 4 (Observatoire Symbiose)
const SYMBIOSE_CHORDS: ChordVoicing[] = [
  {
    // Cmaj9
    pad: [130.81, 196.0, 246.94, 293.66, 329.63],
    melody: [261.63, 293.66, 329.63, 392.0, 440.0, 493.88, 523.25, 587.33, 659.25],
  },
  {
    // G6/9
    pad: [98.0, 196.0, 246.94, 293.66, 329.63],
    melody: [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99],
  },
  {
    // Am9
    pad: [110.0, 164.81, 196.0, 246.94, 261.63],
    melody: [261.63, 293.66, 329.63, 392.0, 440.0, 493.88, 523.25, 659.25],
  },
  {
    // Fmaj9
    pad: [87.31, 174.61, 261.63, 329.63, 392.0],
    melody: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25],
  },
  {
    // Em7
    pad: [164.81, 246.94, 293.66, 329.63, 392.0],
    melody: [293.66, 329.63, 392.0, 493.88, 523.25, 587.33, 659.25, 783.99],
  },
  {
    // Dm9
    pad: [146.83, 220.0, 261.63, 329.63, 392.0],
    melody: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25],
  },
];

// Contemplative twilight chords for Salle 3 (Gouvernance & Audit)
const GOVERNANCE_ALERT_CHORDS: ChordVoicing[] = [
  {
    // Dm9
    pad: [146.83, 220.0, 261.63, 329.63],
    melody: [293.66, 329.63, 349.23, 440.0, 523.25, 587.33],
  },
  {
    // Bbmaj7
    pad: [116.54, 174.61, 220.0, 293.66],
    melody: [293.66, 349.23, 392.0, 440.0, 523.25, 587.33],
  },
  {
    // Am7
    pad: [110.0, 164.81, 196.0, 261.63],
    melody: [261.63, 329.63, 392.0, 440.0, 523.25],
  },
  {
    // C6/9
    pad: [130.81, 196.0, 220.0, 293.66],
    melody: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
  },
];

const GOVERNANCE_STABILIZED_CHORDS: ChordVoicing[] = [
  {
    // Fmaj9
    pad: [174.61, 220.0, 261.63, 329.63],
    melody: [261.63, 329.63, 392.0, 440.0, 523.25],
  },
  {
    // Cmaj9
    pad: [130.81, 196.0, 246.94, 293.66],
    melody: [261.63, 293.66, 329.63, 392.0, 493.88, 523.25],
  },
  {
    // Am9
    pad: [110.0, 164.81, 196.0, 246.94],
    melody: [261.63, 329.63, 392.0, 440.0, 523.25],
  },
  {
    // G6
    pad: [98.0, 196.0, 246.94, 329.63],
    melody: [293.66, 329.63, 392.0, 493.88, 587.33],
  },
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/**
 * Generates a seamless, click-free stereo noise buffer using cosine crossfading at the loop boundary.
 */
function createSeamlessNoiseBuffer(
  ctx: AudioContext,
  durationSec: number,
  kind: 'pink' | 'brown'
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const totalSamples = Math.floor(sampleRate * durationSec);
  const fadeSamples = Math.floor(sampleRate * 0.6);
  const rawLength = totalSamples + fadeSamples;
  const buffer = ctx.createBuffer(2, totalSamples, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(rawLength);
    if (kind === 'pink') {
      // Paul Kellet 7-pole pink noise approximation
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < rawLength; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.095;
        b6 = white * 0.115926;
      }
    } else {
      // Smooth leaky brownian noise for warm hydraulic water rumble
      let lastOut = 0;
      for (let i = 0; i < rawLength; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.024 * white) / 1.024;
        raw[i] = lastOut * 2.6;
      }
    }

    const out = buffer.getChannelData(ch);
    for (let i = 0; i < totalSamples; i++) {
      if (i < fadeSamples) {
        const t = i / fadeSamples;
        const fadeIn = Math.sin(t * Math.PI * 0.5);
        const fadeOut = Math.cos(t * Math.PI * 0.5);
        out[i] = raw[i] * fadeIn + raw[totalSamples + i] * fadeOut;
      } else {
        out[i] = raw[i];
      }
    }
  }

  return buffer;
}

/**
 * Modular procedural Web Audio engine producing distinct, non-fatiguing soundscapes
 * tailored to each room (hydraulic pumping station, datacenter core, twilight governance
 * hall, and sunlit Solarpunk conservatory with generative ambient music & birdsong).
 */
export class RoomAmbienceEngine {
  private session: AmbienceSession | null = null;
  private nextSessionId = 1;
  private bufferCache: NoiseBufferCache | null = null;
  private stabilization = 0;
  private duckLevel = 1;

  getMode(): RoomAmbienceMode | null {
    return this.session?.mode ?? null;
  }

  private getNoiseBuffers(ctx: AudioContext): { pink: AudioBuffer; brown: AudioBuffer } {
    if (this.bufferCache && this.bufferCache.ctx === ctx) {
      return { pink: this.bufferCache.pink, brown: this.bufferCache.brown };
    }
    const pink = createSeamlessNoiseBuffer(ctx, 6.5, 'pink');
    const brown = createSeamlessNoiseBuffer(ctx, 6.5, 'brown');
    this.bufferCache = { ctx, pink, brown };
    return { pink, brown };
  }

  /**
   * Starts or crossfades into a room soundscape.
   */
  start(
    ctx: AudioContext,
    destination: AudioNode,
    mode: RoomAmbienceMode,
    stabilization: number,
    duckLevel = 1
  ) {
    this.stabilization = clamp01(mode === 'calm' ? 1 : stabilization);
    this.duckLevel = clamp01(duckLevel);

    // If the exact same mode is already running, simply update stabilization & ducking smoothly.
    if (this.session && this.session.mode === mode) {
      this.setStabilization(this.stabilization);
      this.setDuckLevel(this.duckLevel);
      return;
    }

    // Smoothly crossfade out any previous room soundscape
    if (this.session) {
      this.stop(950);
    }

    const sessionId = this.nextSessionId++;
    const now = ctx.currentTime;
    const stopCallbacks: Array<() => void> = [];
    const timers = new Set<ReturnType<typeof setTimeout>>();

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);

    const duckGain = ctx.createGain();
    duckGain.gain.setValueAtTime(Math.max(0.05, this.duckLevel), now);

    duckGain.connect(masterGain);
    masterGain.connect(destination);

    // Subtle crossed stereo spatial delay for natural room depth (droplets, pings, chords, felt piano, birds)
    const echoSend = ctx.createGain();
    echoSend.gain.setValueAtTime(0.42, now);

    const delayL = ctx.createDelay(1.2);
    delayL.delayTime.setValueAtTime(0.37, now);
    const delayR = ctx.createDelay(1.2);
    delayR.delayTime.setValueAtTime(0.53, now);

    const dampL = ctx.createBiquadFilter();
    dampL.type = 'lowpass';
    dampL.frequency.setValueAtTime(1750, now);
    const dampR = ctx.createBiquadFilter();
    dampR.type = 'lowpass';
    dampR.frequency.setValueAtTime(1500, now);

    const fbL = ctx.createGain();
    fbL.gain.setValueAtTime(0.3, now);
    const fbR = ctx.createGain();
    fbR.gain.setValueAtTime(0.28, now);

    const merger = ctx.createChannelMerger(2);
    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.55, now);

    echoSend.connect(delayL);
    echoSend.connect(delayR);
    delayL.connect(dampL);
    delayR.connect(dampR);
    dampL.connect(fbL);
    dampR.connect(fbR);
    // Cross-feed for smooth lush stereo halo
    fbL.connect(delayR);
    fbR.connect(delayL);
    dampL.connect(merger, 0, 0);
    dampR.connect(merger, 0, 1);
    merger.connect(wetGain);
    wetGain.connect(duckGain);

    const scheduleTimer = (fn: () => void, ms: number) => {
      const id = setTimeout(() => {
        timers.delete(id);
        if (this.session?.id !== sessionId) return;
        if (ctx.state !== 'running') return;
        fn();
      }, ms);
      timers.add(id);
    };

    const createStereoPanner = (pan: number): AudioNode => {
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), ctx.currentTime);
        return panner;
      }
      return ctx.createGain();
    };

    const { pink, brown } = this.getNoiseBuffers(ctx);
    let updateStabilization: (ratio: number, t: number) => void = () => {};
    let targetMasterGain = 0.24;

    if (mode === 'pumping') {
      targetMasterGain = 0.24;
      updateStabilization = this.buildPumpingRoom(
        ctx,
        duckGain,
        echoSend,
        pink,
        brown,
        stopCallbacks,
        scheduleTimer,
        createStereoPanner
      );
    } else if (mode === 'datacenter') {
      targetMasterGain = 0.22;
      updateStabilization = this.buildDatacenterRoom(
        ctx,
        duckGain,
        echoSend,
        pink,
        stopCallbacks,
        scheduleTimer,
        createStereoPanner
      );
    } else if (mode === 'governance') {
      targetMasterGain = 0.25;
      updateStabilization = this.buildGovernanceRoom(
        ctx,
        duckGain,
        echoSend,
        pink,
        stopCallbacks,
        scheduleTimer,
        createStereoPanner
      );
    } else if (mode === 'symbiose') {
      targetMasterGain = 0.29;
      updateStabilization = this.buildSymbioseRoom(
        ctx,
        duckGain,
        echoSend,
        pink,
        stopCallbacks,
        scheduleTimer,
        createStereoPanner
      );
    } else {
      targetMasterGain = 0.22;
      updateStabilization = this.buildCalmRoom(
        ctx,
        duckGain,
        echoSend,
        pink,
        stopCallbacks,
        scheduleTimer,
        createStereoPanner
      );
    }

    // Gentle fade-in
    masterGain.gain.linearRampToValueAtTime(targetMasterGain, now + 1.5);
    updateStabilization(this.stabilization, now);

    const cleanup = () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
      stopCallbacks.forEach((cb) => {
        try {
          cb();
        } catch {
          /* ignore cleanup errors */
        }
      });
      try {
        echoSend.disconnect();
        delayL.disconnect();
        delayR.disconnect();
        dampL.disconnect();
        dampR.disconnect();
        fbL.disconnect();
        fbR.disconnect();
        merger.disconnect();
        wetGain.disconnect();
        duckGain.disconnect();
        masterGain.disconnect();
      } catch {
        /* ignore disconnect errors */
      }
    };

    this.session = {
      id: sessionId,
      mode,
      masterGain,
      duckGain,
      updateStabilization,
      cleanup,
    };
  }

  setStabilization(ratio: number) {
    const clamped = clamp01(ratio);
    this.stabilization = clamped;
    if (!this.session) return;
    try {
      const ctx = this.session.masterGain.context as AudioContext;
      this.session.updateStabilization(clamped, ctx.currentTime);
    } catch {
      /* ignore */
    }
  }

  setDuckLevel(level: number, timeConstant = 0.22) {
    const clamped = Math.max(0.05, clamp01(level));
    this.duckLevel = clamped;
    if (!this.session) return;
    try {
      const ctx = this.session.duckGain.context as AudioContext;
      this.session.duckGain.gain.setTargetAtTime(clamped, ctx.currentTime, timeConstant);
    } catch {
      /* ignore */
    }
  }

  stop(fadeMs = 650) {
    const active = this.session;
    this.session = null;
    if (!active) return;

    try {
      const ctx = active.masterGain.context as AudioContext;
      const safeFadeMs = Math.max(120, fadeMs);
      const timeConstant = Math.max(0.05, safeFadeMs / 3400);
      const now = ctx.currentTime;
      active.masterGain.gain.cancelScheduledValues(now);
      active.masterGain.gain.setTargetAtTime(0.0001, now, timeConstant);
      setTimeout(() => {
        active.cleanup();
      }, safeFadeMs + 180);
    } catch {
      active.cleanup();
    }
  }

  /**
   * SALLE 1 · Station de Pompage
   * Muffled hydraulic water flow in copper conduits, soft deep pump pulse & steam hiss
   * that subside smoothly as valves are stabilized, plus echoing concrete-chamber droplets.
   */
  private buildPumpingRoom(
    ctx: AudioContext,
    out: AudioNode,
    echoSend: AudioNode,
    pink: AudioBuffer,
    brown: AudioBuffer,
    stopCallbacks: Array<() => void>,
    scheduleTimer: (fn: () => void, ms: number) => void,
    createPanner: (pan: number) => AudioNode
  ): (ratio: number, now: number) => void {
    const now = ctx.currentTime;

    // 1. Deep hydraulic water rush (brown noise -> lowpass)
    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = brown;
    waterSrc.loop = true;

    const waterLp = ctx.createBiquadFilter();
    waterLp.type = 'lowpass';
    waterLp.frequency.setValueAtTime(185, now);
    waterLp.Q.setValueAtTime(0.85, now);

    const waterGain = ctx.createGain();
    waterGain.gain.setValueAtTime(0.17, now);

    const waterLfo = ctx.createOscillator();
    waterLfo.type = 'sine';
    waterLfo.frequency.setValueAtTime(0.11, now);
    const waterLfoGain = ctx.createGain();
    waterLfoGain.gain.setValueAtTime(34, now);
    waterLfo.connect(waterLfoGain);
    waterLfoGain.connect(waterLp.frequency);

    waterSrc.connect(waterLp);
    waterLp.connect(waterGain);
    waterGain.connect(out);

    // 2. Pipe flow resonance (pink noise -> warm mid bandpass)
    const pipeSrc = ctx.createBufferSource();
    pipeSrc.buffer = pink;
    pipeSrc.loop = true;

    const pipeBp = ctx.createBiquadFilter();
    pipeBp.type = 'bandpass';
    pipeBp.frequency.setValueAtTime(310, now);
    pipeBp.Q.setValueAtTime(1.15, now);

    const pipeGain = ctx.createGain();
    pipeGain.gain.setValueAtTime(0.052, now);

    pipeSrc.connect(pipeBp);
    pipeBp.connect(pipeGain);
    pipeGain.connect(out);

    // 3. Alert-only pressurized steam hiss (fades completely to 0 once valves are fixed)
    const steamBp = ctx.createBiquadFilter();
    steamBp.type = 'bandpass';
    steamBp.frequency.setValueAtTime(2350, now);
    steamBp.Q.setValueAtTime(1.9, now);

    const steamGain = ctx.createGain();
    steamGain.gain.setValueAtTime(0.018, now);

    pipeSrc.connect(steamBp);
    steamBp.connect(steamGain);
    steamGain.connect(out);

    // 4. Distant mechanical pump thrum (pure sine pair with subtle rhythmic swell, fades on stabilization)
    const pumpOsc1 = ctx.createOscillator();
    pumpOsc1.type = 'sine';
    pumpOsc1.frequency.setValueAtTime(55, now); // A1

    const pumpOsc2 = ctx.createOscillator();
    pumpOsc2.type = 'sine';
    pumpOsc2.frequency.setValueAtTime(82.41, now); // E2

    const pumpMix1 = ctx.createGain();
    pumpMix1.gain.setValueAtTime(0.06, now);
    const pumpMix2 = ctx.createGain();
    pumpMix2.gain.setValueAtTime(0.026, now);

    const pumpModGain = ctx.createGain();
    pumpModGain.gain.setValueAtTime(0.85, now);

    const pumpPulseLfo = ctx.createOscillator();
    pumpPulseLfo.type = 'sine';
    pumpPulseLfo.frequency.setValueAtTime(1.05, now);
    const pumpPulseDepth = ctx.createGain();
    pumpPulseDepth.gain.setValueAtTime(0.28, now);
    pumpPulseLfo.connect(pumpPulseDepth);
    pumpPulseDepth.connect(pumpModGain.gain);

    pumpOsc1.connect(pumpMix1);
    pumpOsc2.connect(pumpMix2);
    pumpMix1.connect(pumpModGain);
    pumpMix2.connect(pumpModGain);
    pumpModGain.connect(out);

    waterSrc.start(now);
    pipeSrc.start(now);
    waterLfo.start(now);
    pumpOsc1.start(now);
    pumpOsc2.start(now);
    pumpPulseLfo.start(now);

    stopCallbacks.push(() => {
      waterSrc.stop();
      pipeSrc.stop();
      waterLfo.stop();
      pumpOsc1.stop();
      pumpOsc2.stop();
      pumpPulseLfo.stop();
    });

    // 5. Echoing concrete-chamber water droplets
    const scheduleDroplet = () => {
      const t = ctx.currentTime;
      const baseFreq = randRange(580, 1120);
      const dur = randRange(0.036, 0.056);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * randRange(1.75, 2.05), t + dur);

      const g = ctx.createGain();
      const vol = randRange(0.018, 0.032);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.02);

      const panner = createPanner(randRange(-0.65, 0.65));
      osc.connect(g);
      g.connect(panner);
      panner.connect(out);
      panner.connect(echoSend);

      osc.onended = () => {
        try {
          panner.disconnect();
        } catch {
          /* ignore */
        }
      };
      osc.start(t);
      osc.stop(t + dur + 0.04);

      const nextDelay = this.stabilization > 0.8 ? randRange(4200, 8200) : randRange(2400, 5600);
      scheduleTimer(scheduleDroplet, nextDelay);
    };
    scheduleTimer(scheduleDroplet, randRange(1200, 2600));

    return (ratio, t) => {
      const steamFactor = Math.max(0, 1 - ratio * 1.55);
      waterLp.frequency.setTargetAtTime(185 + ratio * 55, t, 0.6);
      waterGain.gain.setTargetAtTime(0.17 - ratio * 0.095, t, 0.7);
      pipeGain.gain.setTargetAtTime(0.052 - ratio * 0.032, t, 0.7);
      steamGain.gain.setTargetAtTime(0.018 * steamFactor, t, 0.6);
      pumpMix1.gain.setTargetAtTime(0.06 * (1 - ratio * 0.88), t, 0.8);
      pumpMix2.gain.setTargetAtTime(0.026 * (1 - ratio * 0.9), t, 0.8);
      pumpPulseLfo.frequency.setTargetAtTime(1.05 - ratio * 0.65, t, 0.8);
      pumpPulseDepth.gain.setTargetAtTime(0.28 * (1 - ratio), t, 0.8);
    };
  }

  /**
   * SALLE 2 · Cœur HYDRA
   * Refined server cooling airflow, pure harmonic reactor resonance (zero harsh triangle buzz),
   * and distant quiet crystalline telemetry pulses that calm into clean consonance.
   */
  private buildDatacenterRoom(
    ctx: AudioContext,
    out: AudioNode,
    echoSend: AudioNode,
    pink: AudioBuffer,
    stopCallbacks: Array<() => void>,
    scheduleTimer: (fn: () => void, ms: number) => void,
    createPanner: (pan: number) => AudioNode
  ): (ratio: number, now: number) => void {
    const now = ctx.currentTime;

    // 1. Clean precision server airflow
    const airSrc = ctx.createBufferSource();
    airSrc.buffer = pink;
    airSrc.loop = true;

    const airBp = ctx.createBiquadFilter();
    airBp.type = 'bandpass';
    airBp.frequency.setValueAtTime(380, now);
    airBp.Q.setValueAtTime(0.75, now);

    const airLp = ctx.createBiquadFilter();
    airLp.type = 'lowpass';
    airLp.frequency.setValueAtTime(920, now);

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.095, now);

    const airLfo = ctx.createOscillator();
    airLfo.type = 'sine';
    airLfo.frequency.setValueAtTime(0.085, now);
    const airLfoGain = ctx.createGain();
    airLfoGain.gain.setValueAtTime(42, now);
    airLfo.connect(airLfoGain);
    airLfoGain.connect(airBp.frequency);

    airSrc.connect(airBp);
    airBp.connect(airLp);
    airLp.connect(airGain);
    airGain.connect(out);

    // 2. Smooth deep reactor core harmonic hum (pure sine stack, subtle beating cools into stillness)
    const rootOsc = ctx.createOscillator();
    rootOsc.type = 'sine';
    rootOsc.frequency.setValueAtTime(65.41, now); // C2
    const rootGain = ctx.createGain();
    rootGain.gain.setValueAtTime(0.068, now);

    const octOsc = ctx.createOscillator();
    octOsc.type = 'sine';
    octOsc.frequency.setValueAtTime(130.81, now); // C3
    octOsc.detune.setValueAtTime(7, now);
    const octGain = ctx.createGain();
    octGain.gain.setValueAtTime(0.032, now);

    const fifthOsc = ctx.createOscillator();
    fifthOsc.type = 'sine';
    fifthOsc.frequency.setValueAtTime(98.0, now); // G2
    const fifthGain = ctx.createGain();
    fifthGain.gain.setValueAtTime(0.018, now);

    rootOsc.connect(rootGain);
    octOsc.connect(octGain);
    fifthOsc.connect(fifthGain);
    rootGain.connect(out);
    octGain.connect(out);
    fifthGain.connect(out);

    airSrc.start(now);
    airLfo.start(now);
    rootOsc.start(now);
    octOsc.start(now);
    fifthOsc.start(now);

    stopCallbacks.push(() => {
      airSrc.stop();
      airLfo.stop();
      rootOsc.stop();
      octOsc.stop();
      fifthOsc.stop();
    });

    // 3. Sparse distant telemetry pips (delicate sci-fi presence without fatigue)
    const tenseNotes = [587.33, 698.46, 880.0, 1046.5]; // D5, F5, A5, C6
    const calmNotes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6

    const scheduleTelemetry = () => {
      const palette = this.stabilization >= 0.55 ? calmNotes : tenseNotes;
      const count = Math.random() < 0.55 ? 2 : 3;
      const basePan = randRange(-0.55, 0.55);
      const t0 = ctx.currentTime;

      for (let i = 0; i < count; i++) {
        const start = t0 + i * randRange(0.15, 0.24);
        const freq = palette[Math.floor(Math.random() * palette.length)];
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        const g = ctx.createGain();
        const vol = (0.016 - this.stabilization * 0.004) * (i === 0 ? 1 : 0.72);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(vol, start + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);

        const panner = createPanner(basePan + (i - 1) * 0.14);
        osc.connect(g);
        g.connect(panner);
        panner.connect(out);
        panner.connect(echoSend);

        osc.onended = () => {
          try {
            panner.disconnect();
          } catch {
            /* ignore */
          }
        };
        osc.start(start);
        osc.stop(start + 0.32);
      }

      scheduleTimer(scheduleTelemetry, randRange(3600, 7400));
    };
    scheduleTimer(scheduleTelemetry, randRange(1600, 3200));

    return (ratio, t) => {
      airGain.gain.setTargetAtTime(0.095 - ratio * 0.052, t, 0.7);
      airBp.frequency.setTargetAtTime(380 + ratio * 75, t, 0.7);
      rootGain.gain.setTargetAtTime(0.068 - ratio * 0.032, t, 0.8);
      octGain.gain.setTargetAtTime(0.032 - ratio * 0.016, t, 0.8);
      octOsc.detune.setTargetAtTime((1 - ratio) * 7, t, 0.9);
      fifthGain.gain.setTargetAtTime(0.018 + ratio * 0.012, t, 0.8);
    };
  }

  /**
   * SALLE 3 · Gouvernance & Audit
   * Quiet, dignified wood-and-glass twilight council hall: whisper-soft atrium air,
   * slow minimalist ambient harmonic chords, and rare delicate felt-glass accents.
   */
  private buildGovernanceRoom(
    ctx: AudioContext,
    out: AudioNode,
    echoSend: AudioNode,
    pink: AudioBuffer,
    stopCallbacks: Array<() => void>,
    scheduleTimer: (fn: () => void, ms: number) => void,
    createPanner: (pan: number) => AudioNode
  ): (ratio: number, now: number) => void {
    const now = ctx.currentTime;

    // 1. Whisper-soft glass atrium air (barely audible room tone, zero industrial buzz)
    const roomSrc = ctx.createBufferSource();
    roomSrc.buffer = pink;
    roomSrc.loop = true;

    const roomBp = ctx.createBiquadFilter();
    roomBp.type = 'bandpass';
    roomBp.frequency.setValueAtTime(420, now);
    roomBp.Q.setValueAtTime(0.55, now);

    const roomGain = ctx.createGain();
    roomGain.gain.setValueAtTime(0.018, now);

    roomSrc.connect(roomBp);
    roomBp.connect(roomGain);
    roomGain.connect(out);
    roomSrc.start(now);

    stopCallbacks.push(() => {
      roomSrc.stop();
    });

    // 2. Slow contemplative architectural chord pad
    let chordIdx = 0;
    let activeChord: ChordVoicing = GOVERNANCE_ALERT_CHORDS[0];

    const triggerChord = () => {
      const progression =
        this.stabilization >= 0.5 ? GOVERNANCE_STABILIZED_CHORDS : GOVERNANCE_ALERT_CHORDS;
      activeChord = progression[chordIdx % progression.length];
      chordIdx += 1;

      const t = ctx.currentTime;
      const dur = randRange(10.5, 12.5);
      const attack = 3.2;
      const release = 4.2;

      activeChord.pad.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        osc.detune.setValueAtTime(idx % 2 === 0 ? -2.5 : 2.5, t);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(640 + this.stabilization * 180, t);

        const g = ctx.createGain();
        const peak = idx === 0 ? 0.032 : 0.024;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + attack);
        g.gain.setValueAtTime(peak, t + dur - release);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        const panner = createPanner((idx - 1.5) * 0.22);
        osc.connect(lp);
        lp.connect(g);
        g.connect(panner);
        panner.connect(out);

        osc.onended = () => {
          try {
            panner.disconnect();
          } catch {
            /* ignore */
          }
        };
        osc.start(t);
        osc.stop(t + dur + 0.15);
      });

      scheduleTimer(triggerChord, (dur - 2.6) * 1000);
    };
    triggerChord();

    // 3. Rare delicate glass-felt harmonic note floating in the hall
    const triggerAccent = () => {
      const t = ctx.currentTime;
      const freq = activeChord.melody[Math.floor(Math.random() * activeChord.melody.length)];
      this.playFeltNote(ctx, out, echoSend, createPanner, {
        freq,
        start: t,
        duration: 2.6,
        vol: 0.026,
        pan: randRange(-0.45, 0.45),
        warmth: 0.12,
      });
      scheduleTimer(triggerAccent, randRange(5400, 9600));
    };
    scheduleTimer(triggerAccent, randRange(2400, 4200));

    return (ratio, t) => {
      roomGain.gain.setTargetAtTime(0.018 - ratio * 0.004, t, 0.8);
    };
  }

  /**
   * SALLE 4 · Observatoire Symbiose
   * Peaceful Solarpunk golden-hour conservatory: gentle sunlit valley breeze, distant
   * soft birdsong, luminous evolving major-9th ambient pads, and expressive generative
   * felt-piano / acoustic harp phrases with airy stereo echo.
   */
  private buildSymbioseRoom(
    ctx: AudioContext,
    out: AudioNode,
    echoSend: AudioNode,
    pink: AudioBuffer,
    stopCallbacks: Array<() => void>,
    scheduleTimer: (fn: () => void, ms: number) => void,
    createPanner: (pan: number) => AudioNode
  ): (ratio: number, now: number) => void {
    const now = ctx.currentTime;

    // 1. Sunlit valley breeze & gentle foliage rustle (dual modulated stereo pink noise)
    const breezeSrc = ctx.createBufferSource();
    breezeSrc.buffer = pink;
    breezeSrc.loop = true;

    const breezeLowBp = ctx.createBiquadFilter();
    breezeLowBp.type = 'bandpass';
    breezeLowBp.frequency.setValueAtTime(460, now);
    breezeLowBp.Q.setValueAtTime(0.85, now);

    const breezeLowGain = ctx.createGain();
    breezeLowGain.gain.setValueAtTime(0.024, now);

    const breezeLfo1 = ctx.createOscillator();
    breezeLfo1.type = 'sine';
    breezeLfo1.frequency.setValueAtTime(0.07, now);
    const breezeLfo1Gain = ctx.createGain();
    breezeLfo1Gain.gain.setValueAtTime(120, now);
    breezeLfo1.connect(breezeLfo1Gain);
    breezeLfo1Gain.connect(breezeLowBp.frequency);

    const leafBp = ctx.createBiquadFilter();
    leafBp.type = 'bandpass';
    leafBp.frequency.setValueAtTime(1350, now);
    leafBp.Q.setValueAtTime(1.15, now);

    const leafGain = ctx.createGain();
    leafGain.gain.setValueAtTime(0.009, now);

    const breezeLfo2 = ctx.createOscillator();
    breezeLfo2.type = 'sine';
    breezeLfo2.frequency.setValueAtTime(0.11, now);
    const breezeLfo2Gain = ctx.createGain();
    breezeLfo2Gain.gain.setValueAtTime(280, now);
    breezeLfo2.connect(breezeLfo2Gain);
    breezeLfo2Gain.connect(leafBp.frequency);

    breezeSrc.connect(breezeLowBp);
    breezeLowBp.connect(breezeLowGain);
    breezeLowGain.connect(out);

    breezeSrc.connect(leafBp);
    leafBp.connect(leafGain);
    leafGain.connect(out);

    breezeSrc.start(now);
    breezeLfo1.start(now);
    breezeLfo2.start(now);

    stopCallbacks.push(() => {
      breezeSrc.stop();
      breezeLfo1.stop();
      breezeLfo2.stop();
    });

    // 2. Lush evolving Solarpunk harmonic pad (smoothly crossfading major-9th voicings)
    let chordIndex = 0;
    let currentChord: ChordVoicing = SYMBIOSE_CHORDS[0];

    const triggerPadChord = () => {
      // Gentle musical progression with occasional organic branching
      currentChord = SYMBIOSE_CHORDS[chordIndex % SYMBIOSE_CHORDS.length];
      chordIndex = (chordIndex + (Math.random() < 0.82 ? 1 : 2)) % SYMBIOSE_CHORDS.length;

      const t = ctx.currentTime;
      const dur = randRange(9.4, 11.4);
      const attack = 3.0;
      const release = 4.4;

      currentChord.pad.forEach((freq, idx) => {
        // Pair of delicately detuned sines for velvety acoustic warmth (zero buzz)
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        osc.detune.setValueAtTime(idx % 2 === 0 ? -3.2 : 3.2, t);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(820 + this.stabilization * 180, t);

        const g = ctx.createGain();
        const peak = idx === 0 ? 0.036 : 0.025;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + attack);
        g.gain.setValueAtTime(peak, t + dur - release);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        const panner = createPanner(((idx / (currentChord.pad.length - 1)) - 0.5) * 0.65);
        osc.connect(lp);
        lp.connect(g);
        g.connect(panner);
        panner.connect(out);

        osc.onended = () => {
          try {
            panner.disconnect();
          } catch {
            /* ignore */
          }
        };
        osc.start(t);
        osc.stop(t + dur + 0.15);
      });

      scheduleTimer(triggerPadChord, (dur - 2.9) * 1000);
    };
    triggerPadChord();

    // 3. Generative felt-piano / acoustic harp phrases with stepwise human phrasing
    let lastMelodyIdx = 3;

    const triggerMelodyPhrase = () => {
      // Natural breathing rest (~22% chance) so the music feels spacious and calm
      if (Math.random() < 0.22) {
        scheduleTimer(triggerMelodyPhrase, randRange(2400, 4200));
        return;
      }

      const scale = currentChord.melody;
      const noteCount = Math.random() < 0.35 ? 2 : Math.random() < 0.78 ? 3 : 4;
      let cursor = Math.min(scale.length - 1, Math.max(0, lastMelodyIdx));
      let offset = 0;
      const t0 = ctx.currentTime;

      for (let i = 0; i < noteCount; i++) {
        // Stepwise or gentle third/fifth motion sounds genuinely melodic
        const stepChoices = [-2, -1, 1, 1, 2];
        const step = stepChoices[Math.floor(Math.random() * stepChoices.length)];
        cursor = Math.max(0, Math.min(scale.length - 1, cursor + step));
        const freq = scale[cursor];

        const noteVol = randRange(0.034, 0.05) * (i === 0 ? 1 : 0.86);
        this.playFeltNote(ctx, out, echoSend, createPanner, {
          freq,
          start: t0 + offset,
          duration: randRange(2.2, 3.3),
          vol: noteVol,
          pan: randRange(-0.48, 0.48),
          warmth: 0.17,
        });

        offset += randRange(0.46, 0.92);
      }

      lastMelodyIdx = cursor;
      scheduleTimer(triggerMelodyPhrase, (offset + randRange(2.4, 4.8)) * 1000);
    };
    scheduleTimer(triggerMelodyPhrase, 1500);

    // 4. Distant natural birdsong outside the sunlit glass dome (opens gently when terrace unlocks)
    const triggerBirdsong = () => {
      const t0 = ctx.currentTime;
      const isTerraceOpen = this.stabilization >= 0.9;
      const chirpCount = Math.random() < 0.45 ? 2 : 3;
      const pan = randRange(-0.72, 0.72);
      const basePitch = randRange(2550, 3450);

      let offset = 0;
      for (let i = 0; i < chirpCount; i++) {
        const start = t0 + offset;
        const dur = randRange(0.085, 0.155);
        const startFreq = basePitch * randRange(0.92, 1.08);
        const peakFreq = startFreq * (Math.random() < 0.55 ? randRange(1.12, 1.28) : randRange(0.84, 0.93));

        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(startFreq, start);
        osc.frequency.exponentialRampToValueAtTime(peakFreq, start + dur * 0.55);
        osc.frequency.exponentialRampToValueAtTime(startFreq * randRange(0.96, 1.06), start + dur);

        // Soft bird vibrato for organic warble
        const vib = ctx.createOscillator();
        vib.type = 'sine';
        vib.frequency.setValueAtTime(randRange(22, 34), start);
        const vibGain = ctx.createGain();
        vibGain.gain.setValueAtTime(randRange(18, 42), start);
        vib.connect(vibGain);
        vibGain.connect(osc.frequency);

        // Glass dome gently softens distant birds; terrace open lets in crisp sunlit air
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(isTerraceOpen ? 5000 : 3400, start);

        const g = ctx.createGain();
        const vol = (isTerraceOpen ? 0.017 : 0.011) * (i === chirpCount - 1 ? 0.85 : 1);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(vol, start + dur * 0.25);
        g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        const panner = createPanner(pan);
        osc.connect(lp);
        lp.connect(g);
        g.connect(panner);
        panner.connect(out);
        panner.connect(echoSend);

        osc.onended = () => {
          try {
            panner.disconnect();
          } catch {
            /* ignore */
          }
        };
        osc.start(start);
        vib.start(start);
        osc.stop(start + dur + 0.03);
        vib.stop(start + dur + 0.03);

        offset += dur + randRange(0.06, 0.16);
      }

      const nextBirdDelay = isTerraceOpen ? randRange(4800, 9200) : randRange(6500, 12500);
      scheduleTimer(triggerBirdsong, nextBirdDelay);
    };
    scheduleTimer(triggerBirdsong, randRange(2600, 5200));

    // 5. Delicate sunlit water-basin shimmer (subtle crystalline ripple)
    const triggerBasinShimmer = () => {
      const t = ctx.currentTime;
      const highNotes = [783.99, 880.0, 987.77, 1046.5, 1174.66]; // G5, A5, B5, C6, D6
      const freq = highNotes[Math.floor(Math.random() * highNotes.length)];
      this.playFeltNote(ctx, out, echoSend, createPanner, {
        freq,
        start: t,
        duration: 1.6,
        vol: 0.014,
        pan: randRange(-0.35, 0.35),
        warmth: 0.08,
      });
      scheduleTimer(triggerBasinShimmer, randRange(7200, 13500));
    };
    scheduleTimer(triggerBasinShimmer, randRange(4200, 7500));

    return (ratio, t) => {
      breezeLowGain.gain.setTargetAtTime(0.024 + ratio * 0.01, t, 0.8);
      leafGain.gain.setTargetAtTime(0.009 + ratio * 0.008, t, 0.8);
    };
  }

  /**
   * CALM · Ultra-gentle serene breeze + warm sustained major chord pad.
   */
  private buildCalmRoom(
    ctx: AudioContext,
    out: AudioNode,
    echoSend: AudioNode,
    pink: AudioBuffer,
    stopCallbacks: Array<() => void>,
    scheduleTimer: (fn: () => void, ms: number) => void,
    createPanner: (pan: number) => AudioNode
  ): (ratio: number, now: number) => void {
    const now = ctx.currentTime;

    const airSrc = ctx.createBufferSource();
    airSrc.buffer = pink;
    airSrc.loop = true;

    const airBp = ctx.createBiquadFilter();
    airBp.type = 'bandpass';
    airBp.frequency.setValueAtTime(480, now);
    airBp.Q.setValueAtTime(0.75, now);

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.018, now);

    airSrc.connect(airBp);
    airBp.connect(airGain);
    airGain.connect(out);
    airSrc.start(now);

    stopCallbacks.push(() => {
      airSrc.stop();
    });

    const calmChords = [SYMBIOSE_CHORDS[0], SYMBIOSE_CHORDS[3]];
    let idx = 0;

    const triggerPad = () => {
      const chord = calmChords[idx % calmChords.length];
      idx += 1;
      const t = ctx.currentTime;
      const dur = 11.5;

      chord.pad.slice(0, 4).forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.022, t + 3.4);
        g.gain.setValueAtTime(0.022, t + dur - 4.4);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        const panner = createPanner((i - 1.5) * 0.22);
        osc.connect(g);
        g.connect(panner);
        panner.connect(out);

        osc.onended = () => {
          try {
            panner.disconnect();
          } catch {
            /* ignore */
          }
        };
        osc.start(t);
        osc.stop(t + dur + 0.1);
      });

      scheduleTimer(triggerPad, (dur - 3.0) * 1000);
    };
    triggerPad();

    const triggerSparseNote = () => {
      const notes = [392.0, 440.0, 523.25, 587.33, 659.25];
      this.playFeltNote(ctx, out, echoSend, createPanner, {
        freq: notes[Math.floor(Math.random() * notes.length)],
        start: ctx.currentTime,
        duration: 2.5,
        vol: 0.02,
        pan: randRange(-0.4, 0.4),
        warmth: 0.12,
      });
      scheduleTimer(triggerSparseNote, randRange(5800, 10500));
    };
    scheduleTimer(triggerSparseNote, 3200);

    return () => {};
  }

  /**
   * Warm felt-piano / acoustic harp note synthesizer with natural harmonic decay.
   */
  private playFeltNote(
    ctx: AudioContext,
    out: AudioNode,
    echoSend: AudioNode,
    createPanner: (pan: number) => AudioNode,
    opts: {
      freq: number;
      start: number;
      duration: number;
      vol: number;
      pan: number;
      warmth: number;
    }
  ) {
    const { freq, start, duration, vol, pan, warmth } = opts;
    const panner = createPanner(pan);
    panner.connect(out);
    panner.connect(echoSend);

    // Fundamental warm body
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, start);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, start);
    g1.gain.linearRampToValueAtTime(vol, start + 0.016);
    g1.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc1.onended = () => {
      try {
        panner.disconnect();
      } catch {
        /* ignore */
      }
    };
    osc1.connect(g1);
    g1.connect(panner);
    osc1.start(start);
    osc1.stop(start + duration + 0.05);

    // Soft 2nd harmonic for wooden felt-piano / harp color
    if (freq * 2 < 5200 && warmth > 0) {
      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, start);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.0001, start);
      g2.gain.linearRampToValueAtTime(vol * warmth, start + 0.012);
      g2.gain.exponentialRampToValueAtTime(0.0001, start + Math.min(0.85, duration * 0.36));

      osc2.connect(g2);
      g2.connect(panner);
      osc2.start(start);
      osc2.stop(start + Math.min(0.9, duration * 0.4));
    }

    // Whisper-soft 3rd harmonic pluck transient
    if (freq * 3 < 6500 && warmth > 0.1) {
      const osc3 = ctx.createOscillator();
      osc3.type = 'sine';
      osc3.frequency.setValueAtTime(freq * 3, start);

      const g3 = ctx.createGain();
      g3.gain.setValueAtTime(0.0001, start);
      g3.gain.linearRampToValueAtTime(vol * warmth * 0.28, start + 0.008);
      g3.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);

      osc3.connect(g3);
      g3.connect(panner);
      osc3.start(start);
      osc3.stop(start + 0.28);
    }
  }
}
