export type Hallazgo = {
  regla: string;
  selector: string;
  medido: string;
  umbral: string;
  recorte: string;
};
export type Rgba = [number, number, number, number];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function evaluar(foto: any): { fallas: Hallazgo[]; dudas: Hallazgo[] };
export function ratio(a: number[], b: number[]): number;
export function limitar(lista: Hallazgo[], max?: number): Hallazgo[];
export function familiaDeTono(item: {
  tono?: string | null;
  esPill?: boolean;
}): string | null;
