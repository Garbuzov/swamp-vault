/**
 * Depth-mixed swamp sound: five looping stems whose gains follow the scroll
 * depth, so the surface birds give way to crickets and finally to bubbling at
 * the floor. Ported from the landing mockup; only MP3 stems are supported.
 */

export interface SoundEngine {
  readonly on: boolean;
  readonly fieldCount: number;
  /** Returns the new state. */
  toggle(): boolean;
  setVolume(value: number): void;
  /** progress 0..1; stored even before the audio graph exists. */
  setDepth(progress: number): void;
  dispose(): void;
}

interface SoundEngineOptions {
  /** Called after each stem loads, with the number of playable stems. */
  onField?: (count: number) => void;
}

interface Stem {
  file: string;
  level: number;
  /** Play slowed down for a lower, thicker layer. */
  rate?: number;
  /** Gain envelope over depth 0..1; neighbours overlap so stems cross-fade. */
  curve: (progress: number) => number;
  gain?: GainNode;
  loaded: boolean;
}

const STEMS: Stem[] = [
  {
    file: '/sounds/forest-birds-loop.mp3',
    level: 1,
    curve: (progress) => 1 - smoothstep(0, 0.28, progress),
    loaded: false,
  },
  {
    file: '/sounds/birds-singing-spring.mp3',
    level: 1,
    curve: (progress) => (1 - smoothstep(0.06, 0.32, progress)) * smoothstep(0, 0.04, progress),
    loaded: false,
  },
  {
    file: '/sounds/countryside-ambience.mp3',
    level: 1,
    curve: (progress) => smoothstep(0, 0.14, progress) * (1 - smoothstep(0.24, 0.46, progress)),
    loaded: false,
  },
  {
    file: '/sounds/crickets-ambiance-fieldrecording.mp3',
    level: 1,
    curve: (progress) => smoothstep(0.04, 0.2, progress) * (1 - smoothstep(0.3, 0.52, progress)),
    loaded: false,
  },
  {
    file: '/sounds/bog-bubbling.mp3',
    level: 0.33,
    rate: 0.25,
    curve: (progress) => smoothstep(0.58, 0.92, progress),
    loaded: false,
  },
];

/** Every caller constrains to 0..1, so the bounds are fixed here. */
const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

/**
 * Looping an MP3 as-is clicks and dips: the encoder pads silence at both ends
 * and head and tail do not match in phase. Trim the silence and crossfade the
 * tail into the head.
 */
function makeSeamless(context: AudioContext, buffer: AudioBuffer): AudioBuffer | null {
  const sampleRate = buffer.sampleRate;
  const channels = buffer.numberOfChannels;
  const first = buffer.getChannelData(0);
  const length = first.length;
  const silence = 1e-4;

  let head = 0;
  while (head < length && Math.abs(first[head]) < silence) head += 1;
  let tail = 0;
  while (tail < length && Math.abs(first[length - 1 - tail]) < silence) tail += 1;

  let start = head;
  let end = length - tail;
  if (end - start < sampleRate * 0.25) {
    start = 0;
    end = length;
  }

  const fade = Math.min(Math.floor(sampleRate * 0.03), Math.floor((end - start) / 6));
  const outputLength = end - start - fade;
  if (fade < 8 || outputLength < sampleRate * 0.1) return null;

  const output = context.createBuffer(channels, outputLength, sampleRate);
  for (let channel = 0; channel < channels; channel += 1) {
    const source = buffer.getChannelData(channel);
    const destination = output.getChannelData(channel);
    for (let index = 0; index < fade; index += 1) {
      const blend = index / fade;
      destination[index] =
        source[start + index] * blend + source[start + outputLength + index] * (1 - blend);
    }
    for (let index = fade; index < outputLength; index += 1) {
      destination[index] = source[start + index];
    }
  }
  return output;
}

export function createSoundEngine({ onField }: SoundEngineOptions = {}): SoundEngine {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let bodyLowpass: BiquadFilterNode | null = null;
  let built = false;
  let enabled = false;
  let volume = 0.6;
  let lastProgress = 0;
  let fieldCount = 0;
  let disposed = false;
  const sources: AudioBufferSourceNode[] = [];

  /** A silent gain node; callers ramp it with setTargetAtTime. */
  const gainNode = (): GainNode => {
    const gain = context!.createGain();
    gain.gain.value = 0;
    return gain;
  };

  const filterNode = (
    type: BiquadFilterType,
    frequency: number,
    quality: number,
  ): BiquadFilterNode => {
    const filter = context!.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = quality;
    return filter;
  };

  const applyDepth = (progress: number): void => {
    if (!built || !context || !bodyLowpass) return;
    const now = context.currentTime;
    for (const stem of STEMS) {
      if (!stem.loaded || !stem.gain) continue;
      stem.gain.gain.setTargetAtTime(stem.level * stem.curve(progress), now, 0.45);
    }
    bodyLowpass.frequency.setTargetAtTime(12_000 - progress * 11_200, now, 0.5);
  };

  const loadStems = async (): Promise<void> => {
    if (!context) return;
    for (const stem of STEMS) {
      try {
        const response = await fetch(stem.file);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const buffer = await context.decodeAudioData(await response.arrayBuffer());
        if (disposed) return;
        const source = context.createBufferSource();
        source.buffer = makeSeamless(context, buffer) ?? buffer;
        source.loop = true;
        if (stem.rate) source.playbackRate.value = stem.rate;
        stem.gain = gainNode();
        source.connect(stem.gain).connect(bodyLowpass!);
        source.start();
        sources.push(source);
        stem.loaded = true;
        fieldCount += 1;
        onField?.(fieldCount);
      } catch {
        // A missing or undecodable stem simply stays silent.
      }
    }
    applyDepth(lastProgress);
  };

  const build = (): boolean => {
    if (!globalThis.AudioContext) return false;
    try {
      // A large buffer is less prone to underruns under page load.
      context = new AudioContext({ latencyHint: 'playback' });
    } catch {
      context = new AudioContext();
    }

    master = gainNode();
    master.connect(context.destination);

    // Descending muffles the top end: a filter, not a generator.
    bodyLowpass = filterNode('lowpass', 12_000, 0.6);

    // Stems sit at 1.0, so the bus needs a limiter before the speakers.
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.25;

    bodyLowpass.connect(compressor).connect(master);

    built = true;
    void loadStems();
    return true;
  };

  const rampTo = (param: AudioParam, value: number, tau: number): void => {
    if (!context) return;
    const now = context.currentTime;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(value, now, tau);
  };

  const start = (): boolean => {
    if (!built && !build()) return false;
    if (!context || !master) return false;
    enabled = true;
    if (context.state === 'suspended') void context.resume();
    rampTo(master.gain, volume * 0.9, 0.4);
    applyDepth(lastProgress);
    return true;
  };

  const stop = (): void => {
    if (!context || !master) return;
    enabled = false;
    rampTo(master.gain, 0, 0.25);
  };

  const setVolume = (value: number): void => {
    volume = clamp01(value);
    if (enabled && master) rampTo(master.gain, volume * 0.9, 0.2);
  };

  const setDepth = (progress: number): void => {
    const value = clamp01(progress);
    if (Math.abs(value - lastProgress) < 0.004) return;
    lastProgress = value;
    if (built) applyDepth(value);
  };

  const toggle = (): boolean => {
    if (enabled) stop();
    else start();
    return enabled;
  };

  const dispose = (): void => {
    disposed = true;
    for (const source of sources) {
      try {
        source.stop();
      } catch {
        // already stopped
      }
      source.disconnect();
    }
    sources.length = 0;
    enabled = false;
    if (master) master.disconnect();
    if (bodyLowpass) bodyLowpass.disconnect();
    void context?.close();
    context = null;
    master = null;
    bodyLowpass = null;
    built = false;
  };

  return {
    get on() {
      return enabled;
    },
    get fieldCount() {
      return fieldCount;
    },
    toggle,
    setVolume,
    setDepth,
    dispose,
  };
}
