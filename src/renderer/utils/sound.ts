import { NotificationSoundType } from '../../shared/types';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType = 'sine',
  freqEnd?: number
): void {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, gainPeak), now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playNotificationSound(
  soundType: NotificationSoundType = 'chime',
  volume = 65
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const normalizedVol = Math.max(0, Math.min(1, volume / 100));
  if (normalizedVol === 0) return;

  const master = 0.22 * normalizedVol;

  switch (soundType) {
    case 'chime':
      playTone(ctx, 587.33, 0, 0.22, master, 'sine'); // D5
      playTone(ctx, 880.0, 0.08, 0.34, master * 0.9, 'sine'); // A5
      break;
    case 'bell':
      playTone(ctx, 1046.5, 0, 0.55, master * 0.85, 'triangle'); // C6
      playTone(ctx, 2093.0, 0, 0.35, master * 0.28, 'sine'); // C7 overtone
      break;
    case 'pop':
      playTone(ctx, 320, 0, 0.11, master, 'sine', 760);
      break;
    case 'ping':
      playTone(ctx, 1318.5, 0, 0.28, master * 0.8, 'sine'); // E6
      playTone(ctx, 1975.5, 0.05, 0.24, master * 0.4, 'sine'); // B6
      break;
  }
}
