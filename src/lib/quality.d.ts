export function isRecord(value: unknown): value is Record<string, unknown>;
export function isValidFood(value: unknown): boolean;
export function readJsonStorage<T>(storage: Pick<Storage, 'getItem'>, key: string, fallback: T): T;
export function writeJsonStorage(storage: Pick<Storage, 'setItem'>, key: string, value: unknown): boolean;
export function escapeCsvCell(value: unknown): string;
export function serializeCsv(rows: unknown[][]): string;
export function readJsonStorageSafely<T>(getStorage: () => Pick<Storage, 'getItem'>, key: string, fallback: T): T;
export function writeJsonStorageSafely(getStorage: () => Pick<Storage, 'setItem'>, key: string, value: unknown): boolean;
