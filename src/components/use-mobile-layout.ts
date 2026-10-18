"use client";
import { createContext, useContext } from "react";
export const MobileLayoutContext = createContext(false);
export function useMobileLayout() {
  return useContext(MobileLayoutContext);
}
