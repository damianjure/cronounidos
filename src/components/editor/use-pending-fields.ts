"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

type Report = (id: string, pending: boolean) => void;

/**
 * A field typed in «Agregar campo personalizado» and not added yet counts as
 * an unsaved change. The inputs live deep inside the editor: each one reports
 * here, and leaves the list when it is unmounted.
 */
export const PendingFields = createContext<Report>(() => {});

export function useReportPendingField(id: string, pending: boolean) {
  const report = useContext(PendingFields);
  useEffect(() => {
    report(id, pending);
    return () => report(id, false);
  }, [report, id, pending]);
}

export function usePendingFields() {
  const [ids, setIds] = useState<readonly string[]>([]);
  const report = useCallback<Report>((id, pending) => {
    setIds((current) => {
      if (current.includes(id) === pending) return current;
      return pending ? [...current, id] : current.filter((x) => x !== id);
    });
  }, []);
  return { pendingField: ids.length > 0, report };
}
