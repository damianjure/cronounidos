import Link from "next/link";
export function SetupNotice() {
  return (
    <div className="notice" role="status">
      <strong>Falta configurar el servicio</strong>
      <p>
        La aplicación base está lista. Para usar cuentas y reuniones, configurá
        el proyecto independiente de Crono Us. No se muestran datos de
        demostración como si fueran reales.
      </p>
      <Link href="/cuenta" className="button button-ghost">
        Ver configuración pendiente
      </Link>
    </div>
  );
}
