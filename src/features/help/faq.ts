/**
 * Preguntas frecuentes. Las respuestas describen reglas reales de la app
 * (si cambias una regla, actualiza aquí su respuesta).
 */
export interface Faq {
  q: string
  a: string[]
  link?: { to: string; label: string }
}

export interface FaqGroup {
  id: string
  title: string
  items: Faq[]
}

export const FAQ: FaqGroup[] = [
  {
    id: 'primeros-pasos',
    title: 'Primeros pasos',
    items: [
      {
        q: '¿Cómo creo una cotización?',
        a: [
          'En el inicio toca "Crear cotización". Te guiamos en tres pasos: eliges el cliente, agregas los productos o servicios y revisas el resultado.',
          'Al emitirla recibe su número y queda guardada en tu historial. Desde ahí la descargas en PDF o la compartes por WhatsApp.',
        ],
      },
      {
        q: '¿Qué pasa si salgo a la mitad de una cotización?',
        a: [
          'Tu avance se guarda en este dispositivo y en el inicio verás "Continuar cotización". Ese avance se borra al cerrar sesión.',
          'Si quieres guardarla en tu cuenta sin emitirla, usa "Guardar borrador" en el asistente.',
        ],
      },
      {
        q: '¿Cómo agrego clientes y productos?',
        a: [
          'Desde el inicio ("O puedes agregar") o desde las secciones Clientes y Productos del menú. También puedes registrar un cliente nuevo mientras creas una cotización.',
          'Solo los registras una vez: quedan guardados y en tus próximas cotizaciones solo tienes que elegirlos.',
        ],
      },
      {
        q: '¿Puedo completar los datos de un cliente con su RUC o DNI?',
        a: [
          'Sí. Una persona se registra con su DNI (8 números) y una empresa con su RUC (11 números). Si una persona tiene RUC (por ejemplo, un RUC 10), regístrala como empresa. Al completar el número buscamos su nombre en RENIEC o SUNAT y llenamos los datos. Revisa que sean correctos antes de guardar.',
          'Si la búsqueda no responde, puedes escribir los datos a mano.',
          'Al crear una cotización también puedes escribir el RUC o DNI en el buscador de clientes: si no está entre tus clientes, lo buscamos en SUNAT o RENIEC y lo registras con un toque.',
        ],
      },
      {
        q: '¿Puedo eliminar un cliente o un producto?',
        a: [
          'Sí, si nunca lo usaste en una cotización (ni siquiera en un borrador). Abre su ficha y toca "Eliminar"; te pediremos confirmarlo.',
          'Si ya está en alguna cotización no se puede eliminar, porque esa cotización lo necesita. En ese caso archívalo: deja de aparecer en tus listas y lo puedes restaurar cuando quieras.',
        ],
      },
      {
        q: '¿Puedo registrar un cliente sin DNI ni RUC?',
        a: [
          'Sí. Solo el nombre es obligatorio. En el primer paso de "Agregar cliente" toca "No tengo su DNI" (o "No tengo su RUC" si es una empresa) y escribe el nombre de la persona o empresa como quieres que aparezca en la cotización.',
          'Si después consigues el documento o quieres corregir el nombre, hazlo desde la ficha del cliente ("Agregar DNI", "Agregar RUC" o "Editar"), o desde la misma cotización: al elegir al cliente toca "Editar datos" y volverás a tu cotización sin perder nada.',
        ],
      },
    ],
  },
  {
    id: 'cotizaciones',
    title: 'Cotizaciones',
    items: [
      {
        q: '¿Puedo cotizar sin registrar un cliente ni un producto?',
        a: [
          'Sí. En el inicio toca "Haz una cotización en blanco" y escribe todo a mano: el nombre de tu cliente, lo que vendes y el precio. Se numera, se descarga y se envía igual que las demás.',
          'Esos datos quedan solo en esa cotización. Si vas a volver a cotizarle a la misma persona, te conviene registrarla en Clientes para no escribirlos otra vez.',
        ],
      },
      {
        q: '¿Qué significa cada estado?',
        a: [
          'Borrador: aún no tiene número. Emitida: ya tiene número, pero todavía no marcaste que la enviaste. Enviada: tu cliente ya la recibió. Aceptada o Rechazada: la respuesta de tu cliente. Vencida: pasó su fecha de validez sin respuesta.',
          'El estado lo cambias tú desde el detalle de la cotización. Nunca cambia solo al descargarla o compartirla.',
        ],
      },
      {
        q: '¿Cómo se la envío a mi cliente?',
        a: [
          'Descarga el PDF o compártela por WhatsApp. Si tu equipo no permite adjuntar el archivo automáticamente, abrimos WhatsApp con el mensaje listo y solo adjuntas el PDF con el clip.',
          'Después márcala como "Enviada" para llevar el control.',
        ],
      },
      {
        q: '¿Puedo corregir una cotización que ya emití?',
        a: [
          'Sí, con "Editar cotización" en su detalle. Conserva su número, se recalculan los importes y vuelve a quedar como "Emitida". En el historial queda registrado que fue editada.',
          'Si la cotización está archivada, primero restáurala.',
        ],
      },
      {
        q: '¿Por qué no puedo eliminar algunas cotizaciones?',
        a: [
          'Solo se eliminan los borradores y las emitidas que nunca enviaste. Las que tu cliente ya recibió se archivan: salen de tu lista, conservan su número y su historial, y puedes restaurarlas cuando quieras desde Cotizaciones → Archivadas.',
        ],
        link: { to: '/cotizaciones?ver=archivadas', label: 'Ver archivadas' },
      },
      {
        q: '¿Qué pasa con la numeración si elimino una cotización?',
        a: [
          'La próxima usará el número siguiente al más alto que quede, nunca por debajo de tu número inicial. Las demás cotizaciones no se renumeran.',
          'Eliminar una cotización emitida no devuelve el cupo del mes.',
        ],
      },
      {
        q: '¿Puedo empezar la numeración en otro número?',
        a: [
          'Sí, en Configuración → Mis cotizaciones → Número inicial. Es útil si vienes de otro sistema. No puede ser menor que la última cotización emitida más uno, para que no se repitan números.',
        ],
        link: { to: '/configuracion/cotizaciones', label: 'Ir a Mis cotizaciones' },
      },
      {
        q: '¿Cómo hago una cotización parecida a otra?',
        a: ['Abre la cotización y toca "Duplicar cotización". Se crea una nueva, con su propio número, que puedes modificar.'],
      },
      {
        q: '¿Cómo se calcula el IGV?',
        a: [
          'En cada cotización eliges: "Sumar IGV" (tus precios no lo incluyen y se agrega al total), "Incluido" (tus precios ya lo incluyen) o "Sin IGV". La tasa general es 18%.',
          'Los importes se redondean a 2 decimales en cada línea y en el total, igual en la pantalla, en el PDF y en lo que guardamos.',
        ],
      },
      {
        q: '¿Puedo cotizar en dólares?',
        a: ['Sí, cada cotización puede ir en soles o en dólares. En el inicio los importes de cada moneda se muestran por separado, nunca se suman.'],
      },
    ],
  },
  {
    id: 'negocio',
    title: 'Mi negocio y mi cuenta',
    items: [
      {
        q: '¿Dónde pongo mi logotipo y los datos de mi negocio?',
        a: ['En Configuración → Mi negocio: nombre, RUC, logotipo (PNG o JPG de hasta 1 MB) y datos de pago. Aparecen en tus cotizaciones.'],
        link: { to: '/configuracion/negocio', label: 'Ir a Mi negocio' },
      },
      {
        q: '¿Cómo cambio mi contraseña?',
        a: ['En Configuración → Mi cuenta → Cambiar contraseña. Te enviamos un enlace a tu correo para que crees una nueva.'],
        link: { to: '/configuracion/cuenta', label: 'Ir a Mi cuenta' },
      },
      {
        q: 'La letra se ve pequeña, o quiero menos movimiento o sonidos',
        a: ['En Configuración → Apariencia y accesibilidad puedes agrandar el texto, usar el tema oscuro, reducir las animaciones, apagar las ilustraciones 3D y apagar los sonidos.'],
        link: { to: '/configuracion/apariencia', label: 'Ir a Apariencia' },
      },
    ],
  },
  {
    id: 'plan',
    title: 'Mi plan',
    items: [
      {
        q: '¿Cuántas cotizaciones puedo hacer?',
        a: [
          'Depende de tu plan; en Mi plan ves tu límite y cuánto llevas usado. El mes se cuenta del día 1 al último día, en hora de Lima, y los borradores no se cuentan.',
        ],
        link: { to: '/mi-plan', label: 'Ver Mi plan' },
      },
      {
        q: '¿Qué pasa si mi plan vence?',
        a: ['Puedes seguir consultando y descargando tu información, pero para crear registros nuevos necesitas renovar tu plan.'],
      },
      {
        q: '¿Cómo renuevo mi plan?',
        a: ['Por ahora los pagos se verifican de forma manual: pagas con Yape o transferencia bancaria, nos envías tu constancia y activamos tu plan. Los pasos están en Mi plan.'],
        link: { to: '/mi-plan', label: 'Ver cómo renovar' },
      },
    ],
  },
]

/** Para buscar sin importar tildes ni mayúsculas. */
export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

/** Grupos con las preguntas que contienen todas las palabras buscadas. */
export function searchFaq(query: string, groups: FaqGroup[] = FAQ): FaqGroup[] {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  if (!words.length) return groups
  return groups
    .map((g) => ({ ...g, items: g.items.filter((f) => {
      const text = normalize([f.q, ...f.a].join(' '))
      return words.every((w) => text.includes(w))
    }) }))
    .filter((g) => g.items.length > 0)
}
