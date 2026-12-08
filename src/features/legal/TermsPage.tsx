import { Link } from 'react-router'
import { ContactEmail, LegalLayout, LegalSection } from './LegalLayout'
import { LEGAL } from './legalInfo'

export default function TermsPage() {
  return (
    <LegalLayout
      title="Condiciones del Servicio"
      intro={
        <p>
          Estas condiciones explican cómo funciona {LEGAL.product} y qué esperamos de ti y de nosotros. Al crear tu cuenta o usar la app, aceptas estas
          condiciones y nuestra{' '}
          <Link to="/privacidad" className="font-semibold text-primary underline underline-offset-2">
            Política de Privacidad
          </Link>
          .
        </p>
      }
    >
      <LegalSection n={1} title="Qué es Cotiza">
        <p>
          {LEGAL.product} es una herramienta en línea para que negocios y profesionales organicen sus clientes y productos y preparen cotizaciones en PDF.
        </p>
        <p>
          <strong>Una cotización no es un comprobante de pago.</strong> {LEGAL.product} no emite facturas, boletas ni otros comprobantes electrónicos de
          SUNAT.
        </p>
      </LegalSection>

      <LegalSection n={2} title="Tu cuenta">
        <ul>
          <li>Debes tener al menos 18 años y dar datos verdaderos.</li>
          <li>Cuida tu contraseña. Eres responsable de lo que se haga con tu cuenta.</li>
          <li>Si notas un uso que no autorizaste, escríbenos de inmediato.</li>
        </ul>
      </LegalSection>

      <LegalSection n={3} title="Prueba gratuita y planes">
        <ul>
          <li>Al crear tu cuenta empiezas con un período de prueba gratuito. Cuántos días te quedan se ve en “Mi plan”.</li>
          <li>
            Cada plan tiene límites (por ejemplo, de clientes, productos o cotizaciones al mes). Los precios y límites vigentes están en “Mi plan”.
          </li>
          <li>Al terminar la prueba, para seguir usando la app deberás elegir un plan de pago. Te avisaremos antes.</li>
        </ul>
      </LegalSection>

      <LegalSection n={4} title="Uso permitido">
        <p>Te comprometes a no usar {LEGAL.product} para:</p>
        <ul>
          <li>Actividades ilegales, engañosas o que perjudiquen a otras personas.</li>
          <li>Enviar mensajes no deseados (spam) o suplantar a otro negocio.</li>
          <li>Intentar entrar a datos de otros usuarios, dañar la app o sobrecargarla.</li>
        </ul>
      </LegalSection>

      <LegalSection n={5} title="Tu información y tus cotizaciones">
        <ul>
          <li>Lo que registras (tu negocio, clientes, productos y cotizaciones) es tuyo. Solo lo usamos para darte el servicio.</li>
          <li>
            Eres responsable de lo que dicen tus cotizaciones: precios, descuentos, impuestos y condiciones. La app calcula los totales, pero revísalos antes
            de enviarlos.
          </li>
          <li>Eres responsable de tener la autorización de tus clientes para guardar sus datos cuando la ley lo pida.</li>
        </ul>
      </LegalSection>

      <LegalSection n={6} title="Disponibilidad del servicio">
        <p>
          Trabajamos para que {LEGAL.product} funcione siempre, pero puede haber pausas por mantenimiento o problemas técnicos. Te recomendamos descargar el
          PDF de las cotizaciones importantes.
        </p>
      </LegalSection>

      <LegalSection n={7} title="Responsabilidad">
        <p>
          {LEGAL.product} se ofrece tal como está. En la medida que la ley lo permita, no somos responsables por pérdidas indirectas, como negocios que no
          se concretaron, ni por errores en datos que tú ingresaste. Esto no limita los derechos que te da la ley de protección al consumidor.
        </p>
      </LegalSection>

      <LegalSection n={8} title="Suspensión y cierre de la cuenta">
        <ul>
          <li>Puedes dejar de usar {LEGAL.product} cuando quieras y pedirnos que eliminemos tu cuenta y tus datos.</li>
          <li>Podemos suspender una cuenta que incumpla estas condiciones. Salvo casos graves, te avisaremos antes.</li>
        </ul>
      </LegalSection>

      <LegalSection n={9} title="Cambios a estas condiciones">
        <p>
          Si cambiamos estas condiciones, actualizaremos la fecha de arriba y, si el cambio es importante, te avisaremos en la app o por correo. Si sigues
          usando la app después del aviso, aceptas las nuevas condiciones.
        </p>
      </LegalSection>

      <LegalSection n={10} title="Ley aplicable y contacto">
        <p>
          Estas condiciones se rigen por las leyes del Perú. Para cualquier consulta o reclamo escríbenos a <ContactEmail />.
        </p>
      </LegalSection>
    </LegalLayout>
  )
}
