import { describe, expect, it } from 'vitest'
import { documentKind, fromReniec, fromSunat, titleCase, verifySessionLocally } from '../../supabase/functions/consulta-documento/index'
import { demoRuc, isValidDni, isValidRuc } from '@/lib/validation/peru'

describe('Edge Function consulta-documento: funciones puras', () => {
  it('distingue DNI y RUC con las mismas reglas que el formulario', () => {
    const ruc = demoRuc('2060103001')
    expect(documentKind('46027897')).toBe('dni')
    expect(documentKind(ruc)).toBe('ruc')
    expect(documentKind('1234567')).toBeNull()
    expect(documentKind('99999999999')).toBeNull()
    expect(documentKind('4602789a')).toBeNull()
    // Paridad con src/lib/validation/peru.ts en muchos números.
    for (let i = 0; i < 500; i++) {
      const n = String(Math.floor(Math.random() * 1e11)).padStart(11, '0')
      const prefixed = ['10', '15', '16', '17', '20'][i % 5] + n.slice(2)
      expect(documentKind(prefixed) === 'ruc').toBe(isValidRuc(prefixed))
      expect(documentKind(prefixed.slice(0, 8)) === 'dni').toBe(isValidDni(prefixed.slice(0, 8)))
    }
  })

  it('pone el nombre de RENIEC en el orden habitual y con mayúsculas iniciales', () => {
    expect(
      fromReniec({ first_name: 'ROXANA KARINA', first_last_name: 'DELGADO', second_last_name: 'DE LA CRUZ', full_name: 'DELGADO DE LA CRUZ ROXANA KARINA' }, '46027897'),
    ).toEqual({ found: true, source: 'reniec', documentNumber: '46027897', name: 'Roxana Karina Delgado de la Cruz' })
    expect(fromReniec({ full_name: 'ÑAHUI PEÑA JOSÉ' }, '12345678')).toMatchObject({ name: 'Ñahui Peña José' })
    expect(fromReniec({}, '12345678')).toEqual({ found: false })
  })

  it('arma la dirección completa de SUNAT e ignora los guiones vacíos', () => {
    const r = fromSunat(
      {
        razon_social: 'REXTIE S.A.C.',
        estado: 'ACTIVO',
        condicion: 'HABIDO',
        direccion: 'AV. JOSE GALVEZ BARRENECHEA NRO 566 INT. 101 URB. CORPAC ',
        distrito: 'SAN ISIDRO',
        provincia: 'LIMA',
        departamento: 'LIMA',
      },
      '20601030013',
    )
    expect(r).toEqual({
      found: true,
      source: 'sunat',
      documentNumber: '20601030013',
      name: 'REXTIE S.A.C.',
      address: 'AV. JOSE GALVEZ BARRENECHEA NRO 566 INT. 101 URB. CORPAC, SAN ISIDRO, LIMA, LIMA',
      status: 'ACTIVO',
      condition: 'HABIDO',
    })
    expect(fromSunat({ razon_social: 'QUISPE MAMANI ROSA', direccion: '-', distrito: '-', estado: 'BAJA DE OFICIO', condicion: 'NO HALLADO' }, '10456789012')).toMatchObject({
      address: '',
      status: 'BAJA DE OFICIO',
      condition: 'NO HALLADO',
    })
    expect(fromSunat({ message: 'ruc no valido' }, '20601030013')).toEqual({ found: false })
  })

  describe('verificación local de la sesión (ES256)', async () => {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
    const jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1', alg: 'ES256' }
    const b64 = (v: object | Uint8Array) => {
      const bytes = v instanceof Uint8Array ? v : new TextEncoder().encode(JSON.stringify(v))
      return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    }
    const sign = async (claims: object, header: object = { alg: 'ES256', kid: 'k1', typ: 'JWT' }) => {
      const data = `${b64(header)}.${b64(claims)}`
      const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new TextEncoder().encode(data)))
      return `${data}.${b64(sig)}`
    }
    const now = 1_800_000_000
    const keys = async () => [jwk]

    it('acepta una sesión vigente de un usuario', async () => {
      expect(await verifySessionLocally(await sign({ role: 'authenticated', exp: now + 600 }), keys, now)).toBe(true)
    })
    it('rechaza sesiones vencidas, anónimas o con la firma alterada', async () => {
      expect(await verifySessionLocally(await sign({ role: 'authenticated', exp: now - 1 }), keys, now)).toBe(false)
      expect(await verifySessionLocally(await sign({ role: 'anon', exp: now + 600 }), keys, now)).toBe(false)
      const token = await sign({ role: 'authenticated', exp: now + 600 })
      const forged = token.split('.').map((part, i) => (i === 1 ? b64({ role: 'authenticated', exp: now + 99_999 }) : part)).join('.')
      expect(await verifySessionLocally(forged, keys, now)).toBe(false)
      expect(await verifySessionLocally('sb_publishable_abc', keys, now)).toBe(false)
    })
    it('si no puede verificar aquí (HS256 o clave desconocida), pide consultar a Supabase Auth', async () => {
      expect(await verifySessionLocally(await sign({ role: 'authenticated', exp: now + 600 }, { alg: 'HS256', typ: 'JWT' }), keys, now)).toBeNull()
      expect(await verifySessionLocally(await sign({ role: 'authenticated', exp: now + 600 }, { alg: 'ES256', kid: 'otra' }), keys, now)).toBeNull()
    })
  })

  it('titleCase deja en minúscula las partículas intermedias', () => {
    expect(titleCase('  MARIA  DE LOS ANGELES  ')).toBe('Maria de los Angeles')
    expect(titleCase('DE LA CRUZ')).toBe('De la Cruz')
  })
})
