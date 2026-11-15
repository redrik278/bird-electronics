// Bird Electronics v19 type declarations for request-only cart.
export type RequestCartItem = { slug: string; title: string; quantity: number };
export const CART_KEY: string;
export const CART_EVENT: string;
export const MAX_DIFFERENT: number;
export const MAX_QUANTITY: number;
export function normalizeItem(item: unknown): RequestCartItem | null;
export function normalizeCart(items: unknown): RequestCartItem[];
export function parseCart(raw: string | null | undefined): RequestCartItem[];
export function addItem(items: unknown, item: { slug: string; title: string }): RequestCartItem[];
export function setQuantity(items: unknown, slug: string, qty: number): RequestCartItem[];
export function countItems(items: unknown): number;
export function whatsappText(items: unknown): string;
export function readCart(storage: Pick<Storage, 'getItem'>): RequestCartItem[];
export function writeCart(storage: Pick<Storage, 'setItem'>, items: unknown): RequestCartItem[];
