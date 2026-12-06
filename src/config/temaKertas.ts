import type { TeksturKertasCatatan, TemaLatarCatatan } from '../db/database';

export interface TemaLatarOption {
  id: TemaLatarCatatan;
  label: string;
  bgClass: string;
}

export interface TeksturKertasOption {
  id: TeksturKertasCatatan;
  label: string;
  textureClass: string;
}

export const TEMA_LATAR_OPTIONS: ReadonlyArray<TemaLatarOption> = [
  { id: 'putih', label: 'Putih', bgClass: 'paper-bg-putih' },
  { id: 'warm', label: 'Warm', bgClass: 'paper-bg-warm' },
  { id: 'abu', label: 'Abu-abu', bgClass: 'paper-bg-abu' },
];

export const TEKSTUR_KERTAS_OPTIONS: ReadonlyArray<TeksturKertasOption> = [
  { id: 'polos', label: 'Polos', textureClass: 'paper-tex-polos' },
  { id: 'titik', label: 'Titik', textureClass: 'paper-tex-titik' },
  { id: 'garis', label: 'Garis', textureClass: 'paper-tex-garis' },
  { id: 'kotak', label: 'Kotak', textureClass: 'paper-tex-kotak' },
];

export function resolveTemaLatar(val?: TemaLatarCatatan | null): TemaLatarCatatan {
  return TEMA_LATAR_OPTIONS.some((opt) => opt.id === val) ? (val as TemaLatarCatatan) : 'putih';
}

export function resolveTeksturKertas(val?: TeksturKertasCatatan | null): TeksturKertasCatatan {
  return TEKSTUR_KERTAS_OPTIONS.some((opt) => opt.id === val)
    ? (val as TeksturKertasCatatan)
    : 'polos';
}

export function getPaperThemeClasses(
  tema?: TemaLatarCatatan | null,
  tekstur?: TeksturKertasCatatan | null
): string {
  const bg = TEMA_LATAR_OPTIONS.find((opt) => opt.id === resolveTemaLatar(tema))!.bgClass;
  const tex = TEKSTUR_KERTAS_OPTIONS.find((opt) => opt.id === resolveTeksturKertas(tekstur))!
    .textureClass;
  return `${bg} ${tex}`;
}
