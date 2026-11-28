import Link from "next/link";
import {
  coverageStateLabel,
  type coverageProgress,
} from "@/lib/staffing/coverage";

/** «3 de 5 puestos requeridos confirmados», the bar and the state in words. */
export function PositionsCoverage({
  coverage,
  pendingLeaders,
}: {
  coverage: ReturnType<typeof coverageProgress>;
  pendingLeaders: number;
}) {
  return (
    <section
      className="coverage-summary"
      data-state={coverage.color}
      aria-label="Cobertura de puestos"
    >
      <p>
        <strong>
          {coverage.confirmed} de {coverage.total}
        </strong>{" "}
        puestos requeridos confirmados
      </p>
      <div className="coverage-bar" aria-hidden="true">
        <span style={{ width: `${coverage.percent}%` }} />
      </div>
      <p className="coverage-state">{coverageStateLabel(coverage)}</p>
      {coverage.total === 0 && pendingLeaders > 0 && (
        <p>
          {pendingLeaders === 1
            ? "1 responsable de actividad por confirmar"
            : `${pendingLeaders} responsables de actividades por confirmar`}
          . <Link href="#responsables-actividades">Ver responsables</Link>
        </p>
      )}
    </section>
  );
}
