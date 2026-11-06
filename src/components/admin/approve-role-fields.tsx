"use client";

import { useState } from "react";

// «Permiso inicial» and «Equipo» for approving an account. The team only means
// something for «Responsable de equipo», so the field appears (and is required)
// only then; otherwise no `teamId` is submitted. Field names stay `role` and
// `teamId`, as `approveMember` reads them.
export function ApproveRoleFields({
  teams,
}: {
  teams: { id: string; name: string }[];
}) {
  const [role, setRole] = useState("member");
  return (
    <>
      <label>
        Permiso inicial{" "}
        <select
          name="role"
          aria-label="Permiso inicial"
          value={role}
          onChange={(event) => setRole(event.target.value)}
        >
          <option value="member">Integrante</option>
          <option value="leader">Responsable de equipo</option>
          <option value="editor">Editor de cronogramas y contenidos</option>
          <option value="planner">Planificador</option>
          <option value="admin">Administrador</option>
        </select>
      </label>
      {role === "leader" && (
        <label>
          Equipo{" "}
          <select name="teamId" aria-label="Equipo" required defaultValue="">
            <option value="" disabled>
              Elegí un equipo
            </option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
