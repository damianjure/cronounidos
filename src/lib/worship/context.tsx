"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { WorshipView } from "./view";

// Alabanza (S9, S10) · la lectura acotada del día llega una sola vez, desde la
// pantalla del programa, y la tarjeta cerrada la busca por el tipo del bloque.
// Va por contexto para que las piezas del editor que ya existen (y sus pruebas)
// sigan recibiendo las mismas props; sin proveedor no hay vista y nada cambia.
const WorshipViewContext = createContext<WorshipView | null>(null);

export function WorshipViewProvider({
  value,
  children,
}: {
  value: WorshipView | null;
  children: ReactNode;
}) {
  return (
    <WorshipViewContext.Provider value={value}>
      {children}
    </WorshipViewContext.Provider>
  );
}

export function useWorshipView() {
  return useContext(WorshipViewContext);
}
