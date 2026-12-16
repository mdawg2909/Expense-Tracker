import type { LabelledReceipt } from "./generate";
export const VARIANTS: string[];
export function variantOf(id: string): string;
export function renderAll(receipts: LabelledReceipt[], outDir: string): Promise<{ id: string; file: string; variant: string }[]>;
export function renderText(text: string, variant: string, file: string, seed?: number): Promise<void>;
