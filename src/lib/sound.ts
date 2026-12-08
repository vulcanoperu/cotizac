import { usePreferences } from '@/stores/preferences'

/**
 * Sonidos de la interfaz, sintetizados con Web Audio: sin archivos ni dependencias.
 * Son breves, suaves y nunca la única señal (siempre hay texto o icono).
 * Se apagan en Ajustes › Apariencia › "Sonidos".
 */
export type SoundName =
  | 'tap' // botón o enlace
  | 'toggle' // opción, interruptor
  | 'navigate' // cambio de pantalla
  | 'add' // agregar (ítem, registro)
  | 'success' // guardado, emitido
  | 'error' // algo salió mal
  | 'trash' // eliminar: tacho de basura
  | 'archive' // archivar: cajón que se cierra
  | 'restore' // restaurar: cajón que se abre
  | 'celebrate' // hito (primera cotización)

let ctx: AudioContext | null = null
let master: GainNode | null = null
let noiseBuffer: AudioBuffer | null = null
let lastPlayed = { name: '', at: 0 }

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!ctx) {
    try {
      ctx = new Ctor()
      master = ctx.createGain()
      master.gain.value = 0.32
      master.connect(ctx.destination)
    } catch {
      return null
    }
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function noise(ac: AudioContext): AudioBuffer {
  if (!noiseBuffer) {
    noiseBuffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  return noiseBuffer
}

/** Envolvente: sube rápido y se apaga de forma exponencial. */
function envelope(ac: AudioContext, at: number, peak: number, attack: number, decay: number): GainNode {
  const g = ac.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(peak, at + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay)
  g.connect(master!)
  return g
}

/** Nota con barrido de tono opcional. */
function tone(ac: AudioContext, o: { at?: number; type?: OscillatorType; from: number; to?: number; peak?: number; attack?: number; decay: number }) {
  const at = ac.currentTime + (o.at ?? 0)
  const osc = ac.createOscillator()
  osc.type = o.type ?? 'sine'
  osc.frequency.setValueAtTime(o.from, at)
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, at + (o.attack ?? 0.005) + o.decay)
  osc.connect(envelope(ac, at, o.peak ?? 0.5, o.attack ?? 0.005, o.decay))
  osc.start(at)
  osc.stop(at + (o.attack ?? 0.005) + o.decay + 0.05)
}

/** Ruido filtrado (soplido, papel, golpe). */
function hiss(ac: AudioContext, o: { at?: number; filter: BiquadFilterType; from: number; to?: number; q?: number; peak?: number; attack?: number; decay: number }) {
  const at = ac.currentTime + (o.at ?? 0)
  const src = ac.createBufferSource()
  src.buffer = noise(ac)
  const f = ac.createBiquadFilter()
  f.type = o.filter
  f.Q.value = o.q ?? 1
  f.frequency.setValueAtTime(o.from, at)
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, at + (o.attack ?? 0.01) + o.decay)
  src.connect(f)
  f.connect(envelope(ac, at, o.peak ?? 0.4, o.attack ?? 0.01, o.decay))
  src.start(at, Math.random() * 0.5)
  src.stop(at + (o.attack ?? 0.01) + o.decay + 0.05)
}

const SOUNDS: Record<SoundName, (ac: AudioContext) => void> = {
  tap: (ac) => tone(ac, { type: 'sine', from: 520, to: 880, peak: 0.28, decay: 0.07 }),
  toggle: (ac) => {
    tone(ac, { type: 'triangle', from: 660, peak: 0.22, decay: 0.05 })
    tone(ac, { at: 0.055, type: 'triangle', from: 990, peak: 0.22, decay: 0.06 })
  },
  navigate: (ac) => hiss(ac, { filter: 'bandpass', from: 500, to: 2600, q: 0.8, peak: 0.16, attack: 0.08, decay: 0.2 }),
  add: (ac) => {
    tone(ac, { type: 'sine', from: 380, to: 760, peak: 0.35, decay: 0.09 })
    tone(ac, { at: 0.07, type: 'sine', from: 760, to: 1250, peak: 0.25, decay: 0.1 })
  },
  success: (ac) => {
    // Arpegio alegre: Do – Mi – Sol – Do
    ;[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(ac, { at: i * 0.075, type: 'triangle', from: f, peak: 0.3, decay: i === 3 ? 0.35 : 0.14 }))
  },
  error: (ac) => {
    tone(ac, { type: 'square', from: 330, to: 300, peak: 0.12, decay: 0.13 })
    tone(ac, { at: 0.15, type: 'square', from: 247, to: 196, peak: 0.12, decay: 0.22 })
  },
  trash: (ac) => {
    // Papel arrugado que cae…
    for (let i = 0; i < 4; i++) hiss(ac, { at: i * 0.045, filter: 'highpass', from: 2200 + i * 400, q: 0.7, peak: 0.22, attack: 0.004, decay: 0.04 })
    // …golpe sordo contra el fondo del tacho…
    tone(ac, { at: 0.2, type: 'sine', from: 140, to: 55, peak: 0.6, attack: 0.004, decay: 0.18 })
    hiss(ac, { at: 0.2, filter: 'lowpass', from: 900, q: 0.5, peak: 0.3, attack: 0.003, decay: 0.08 })
    // …y la tapa metálica que se cierra (parciales inarmónicos).
    ;[480, 1210, 1890, 2730].forEach((f, i) => tone(ac, { at: 0.34, type: 'sine', from: f, to: f * 0.98, peak: 0.16 / (i + 1), attack: 0.002, decay: 0.32 - i * 0.05 }))
    hiss(ac, { at: 0.34, filter: 'bandpass', from: 3200, q: 2, peak: 0.12, attack: 0.002, decay: 0.05 })
  },
  archive: (ac) => {
    // Cajón que se desliza y se cierra.
    hiss(ac, { filter: 'bandpass', from: 1800, to: 500, q: 1.2, peak: 0.18, attack: 0.03, decay: 0.2 })
    tone(ac, { at: 0.22, type: 'sine', from: 180, to: 90, peak: 0.45, attack: 0.003, decay: 0.12 })
    hiss(ac, { at: 0.22, filter: 'lowpass', from: 1200, q: 0.6, peak: 0.2, attack: 0.002, decay: 0.05 })
  },
  restore: (ac) => {
    // Cajón que se abre y algo que sale de un salto.
    hiss(ac, { filter: 'bandpass', from: 500, to: 1800, q: 1.2, peak: 0.16, attack: 0.03, decay: 0.18 })
    tone(ac, { at: 0.18, type: 'sine', from: 420, to: 980, peak: 0.32, decay: 0.12 })
  },
  celebrate: (ac) => {
    ;[523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => tone(ac, { at: i * 0.06, type: 'triangle', from: f, peak: 0.26, decay: 0.25 }))
    for (let i = 0; i < 6; i++) tone(ac, { at: 0.38 + i * 0.05, type: 'sine', from: 2000 + Math.random() * 1600, peak: 0.08, decay: 0.12 })
  },
}

/** ¿Están activados? (preferencia del usuario; por defecto sí). */
export const soundsEnabled = () => usePreferences.getState().sounds

/** Reproduce un sonido (si están activados). Nunca falla: el sonido es un extra. */
export function playSound(name: SoundName): void {
  if (!soundsEnabled()) return
  // Evita el mismo sonido dos veces seguidas por un solo gesto.
  const now = performance.now()
  if (lastPlayed.name === name && now - lastPlayed.at < 60) return
  lastPlayed = { name, at: now }
  try {
    const ac = audio()
    if (ac && master) SOUNDS[name](ac)
  } catch {
    // Sin audio disponible: se sigue sin sonido.
  }
}

/**
 * Sonido de clic para toda la app, con un solo oyente. Un elemento puede pedir otro
 * sonido con `data-sound="trash"` o ninguno con `data-sound="none"`.
 */
export function installClickSounds(play: (name: SoundName) => void = playSound): () => void {
  const onClick = (e: MouseEvent) => {
    const el = (e.target as Element | null)?.closest<HTMLElement>('button, a[href], [role="radio"], [role="switch"], [role="tab"], summary, input[type="checkbox"], select, [data-sound]')
    if (!el || el.matches(':disabled, [aria-disabled="true"]')) return
    const custom = el.closest<HTMLElement>('[data-sound]')?.dataset.sound
    if (custom === 'none') return
    if (custom) return play(custom as SoundName)
    const role = el.getAttribute('role')
    play(role === 'radio' || role === 'switch' || role === 'tab' || el.matches('input[type="checkbox"], summary') ? 'toggle' : 'tap')
  }
  document.addEventListener('click', onClick, true)
  return () => document.removeEventListener('click', onClick, true)
}
