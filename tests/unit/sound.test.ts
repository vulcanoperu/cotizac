import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installClickSounds, playSound, type SoundName } from '@/lib/sound'
import { usePreferences } from '@/stores/preferences'
import { toast } from '@/stores/toasts'

/** AudioContext mínimo: cuenta los osciladores creados (= sonidos sintetizados). */
let oscillators = 0
const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} })
const node = () => ({ connect() {}, start() {}, stop() {} })
class FakeAudioContext {
  state = 'running'
  currentTime = 0
  sampleRate = 8000
  destination = {}
  createGain = () => ({ ...node(), gain: param() })
  createOscillator = () => {
    oscillators++
    return { ...node(), type: 'sine', frequency: param() }
  }
  createBufferSource = () => ({ ...node(), buffer: null })
  createBiquadFilter = () => ({ ...node(), type: 'lowpass', Q: param(), frequency: param() })
  createBuffer = () => ({ getChannelData: () => new Float32Array(8000) })
  resume = () => Promise.resolve()
}

beforeEach(() => {
  vi.stubGlobal('AudioContext', FakeAudioContext)
  oscillators = 0
  usePreferences.setState({ sounds: true })
})
afterEach(() => vi.unstubAllGlobals())

describe('sonidos', () => {
  it('suenan si están activados y se apagan desde la preferencia', () => {
    playSound('trash')
    expect(oscillators).toBeGreaterThan(0)
    oscillators = 0
    usePreferences.setState({ sounds: false })
    playSound('success')
    expect(oscillators).toBe(0)
  })

  it('cada clic suena según el elemento; data-sound elige otro o ninguno', () => {
    const played: SoundName[] = []
    const off = installClickSounds((n) => played.push(n))
    document.body.innerHTML = `
      <button id="a">Guardar</button>
      <button id="b" data-sound="trash"><span id="b-icon">x</span></button>
      <button id="c" data-sound="none">Silencio</button>
      <div role="radio" id="d" aria-checked="false">Opción</div>
      <button id="e" disabled>Desactivado</button>
      <p id="f">Texto</p>`
    for (const id of ['a', 'b-icon', 'c', 'd', 'e', 'f']) document.getElementById(id)!.click()
    off()
    document.getElementById('a')!.click()
    expect(played).toEqual(['tap', 'trash', 'toggle'])
  })

  it('los avisos suenan según su tipo, o no suenan si la acción ya sonó', () => {
    toast.success('Guardado')
    const afterSuccess = oscillators
    expect(afterSuccess).toBeGreaterThan(0)
    toast.success('Eliminada', undefined, { sound: null })
    expect(oscillators).toBe(afterSuccess)
    toast.info('Dato')
    expect(oscillators).toBe(afterSuccess)
  })
})
