import { ContactEmail, LegalLayout, LegalSection } from './LegalLayout'
import { LEGAL } from './legalInfo'

export default function PrivacyPage() {
  return (
    <LegalLayout
      title="Política de Privacidad"
      intro={
        <p>
          En {LEGAL.product} cuidamos tus datos. Aquí te explicamos, con palabras sencillas, qué información guardamos, para qué la usamos y qué puedes hacer
          con ella. Esta política sigue la Ley N.° 29733, Ley de Protección de Datos Personales del Perú, y su reglamento.
        </p>
      }
    >
      <LegalSection n={1} title="Quién es responsable de tus datos">
        <p>
          El responsable del tratamiento de tus datos es {LEGAL.owner}. Para cualquier consulta sobre tus datos escríbenos a <ContactEmail />.
        </p>
      </LegalSection>

      <LegalSection n={2} title="Qué datos guardamos">
        <ul>
          <li>
            <strong>Datos de tu cuenta:</strong> tu nombre y tu correo. Si entras con Google, recibimos de Google solo tu nombre y tu correo. Tu contraseña
            se guarda cifrada y nadie puede leerla, ni siquiera nosotros.
          </li>
          <li>
            <strong>Datos de tu negocio:</strong> nombre comercial, razón social, RUC, dirección, teléfono, correo, logotipo, cuentas bancarias y la
            configuración de tus cotizaciones, si decides registrarlos.
          </li>
          <li>
            <strong>Datos que registras de tus clientes:</strong> nombre, DNI o RUC, teléfono, correo, dirección y notas.
          </li>
          <li>
            <strong>Tu trabajo en la app:</strong> productos, servicios, precios, cotizaciones y su historial.
          </li>
          <li>
            <strong>En tu dispositivo:</strong> guardamos tu sesión, tus preferencias (por ejemplo, sonidos o animaciones) y la cotización que estás
            armando, para que no la pierdas. No usamos cookies de publicidad ni de seguimiento.
          </li>
        </ul>
      </LegalSection>

      <LegalSection n={3} title="Para qué usamos tus datos">
        <ul>
          <li>Para darte el servicio: crear tu cuenta, guardar tu información y generar tus cotizaciones y sus PDF.</li>
          <li>
            Para completar datos de un DNI o RUC cuando tú lo pides: consultamos fuentes públicas (RENIEC y SUNAT) a través de un proveedor de consultas.
            Solo enviamos el número que escribiste.
          </li>
          <li>Para escribirte sobre tu cuenta: confirmar tu correo, recuperar tu contraseña o avisarte de cambios importantes.</li>
          <li>Para mantener la app segura y corregir errores.</li>
        </ul>
        <p>
          <strong>No vendemos ni alquilamos tus datos</strong>, ni los usamos para publicidad.
        </p>
      </LegalSection>

      <LegalSection n={4} title="Inicio de sesión con Google">
        <p>
          Si eliges “Continuar con Google”, Google nos comparte tu nombre y tu correo solo para crear tu cuenta e iniciar tu sesión. No accedemos a tus
          correos, contactos, archivos ni a ningún otro dato de tu cuenta de Google. El uso que hacemos de esa información cumple la Política de Datos de
          Usuario de los Servicios de API de Google, incluidos sus requisitos de uso limitado.
        </p>
      </LegalSection>

      <LegalSection n={5} title="Dónde se guardan y quién nos ayuda">
        <p>Para funcionar usamos proveedores que tratan los datos solo por encargo nuestro:</p>
        <ul>
          <li>
            <strong>Supabase:</strong> base de datos, cuentas y archivos (como tu logotipo). Sus servidores están en Estados Unidos.
          </li>
          <li>
            <strong>Vercel:</strong> aloja la página de la app.
          </li>
          <li>
            <strong>Proveedor de consultas de DNI y RUC:</strong> solo recibe el número que consultas.
          </li>
          <li>
            <strong>Servicio de envío de correos:</strong> para los correos de tu cuenta.
          </li>
        </ul>
        <p>Como algunos están fuera del Perú, al usar {LEGAL.product} aceptas que tus datos se guarden en esos servidores.</p>
      </LegalSection>

      <LegalSection n={6} title="Cómo protegemos tus datos">
        <p>
          Toda la comunicación viaja cifrada (HTTPS). Cada negocio solo puede ver sus propios datos: la base de datos lo exige en cada consulta. Ningún otro
          usuario de {LEGAL.product} puede ver tus clientes, productos ni cotizaciones.
        </p>
      </LegalSection>

      <LegalSection n={7} title="Los datos de tus clientes">
        <p>
          Cuando registras datos de tus clientes, tú decides qué guardar y eres responsable de contar con su autorización cuando la ley lo pida. Nosotros
          solo guardamos esa información para que la uses en tus cotizaciones; no la usamos para nada más.
        </p>
      </LegalSection>

      <LegalSection n={8} title="Cuánto tiempo los guardamos">
        <p>
          Guardamos tus datos mientras tengas tu cuenta. Si pides eliminarla, borraremos tus datos en un plazo máximo de 30 días, salvo lo que la ley nos
          obligue a conservar.
        </p>
      </LegalSection>

      <LegalSection n={9} title="Tus derechos">
        <p>
          Puedes pedir en cualquier momento <strong>ver</strong> tus datos, <strong>corregirlos</strong>, <strong>eliminarlos</strong> u{' '}
          <strong>oponerte</strong> a su uso (derechos ARCO). Escríbenos a <ContactEmail /> desde el correo de tu cuenta; te responderemos dentro de los
          plazos de la ley. Muchos datos también puedes corregirlos tú mismo desde la app.
        </p>
        <p>
          Si crees que no atendimos bien tu pedido, puedes presentar un reclamo ante la Autoridad Nacional de Protección de Datos Personales del Ministerio
          de Justicia y Derechos Humanos.
        </p>
      </LegalSection>

      <LegalSection n={10} title="Menores de edad">
        <p>{LEGAL.product} es una herramienta para negocios y no está dirigida a menores de 18 años.</p>
      </LegalSection>

      <LegalSection n={11} title="Cambios a esta política">
        <p>
          Si cambiamos esta política, actualizaremos la fecha de arriba y, si el cambio es importante, te avisaremos en la app o por correo.
        </p>
      </LegalSection>
    </LegalLayout>
  )
}
