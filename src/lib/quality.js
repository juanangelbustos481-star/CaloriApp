export function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isValidFood(value) {
  if (!isRecord(value)) return false;
  return typeof value.name === 'string' && value.name.trim().length > 0 && value.name.length <= 120 &&
    typeof value.portion === 'string' && value.portion.trim().length > 0 && value.portion.length <= 120 &&
    typeof value.calories === 'number' && Number.isFinite(value.calories) && value.calories >= 0 && value.calories <= 10000 &&
    typeof value.protein === 'number' && Number.isFinite(value.protein) && value.protein >= 0 && value.protein <= 1000 &&
    typeof value.carbs === 'number' && Number.isFinite(value.carbs) && value.carbs >= 0 && value.carbs <= 2000 &&
    typeof value.fat === 'number' && Number.isFinite(value.fat) && value.fat >= 0 && value.fat <= 1000;
}

export function readJsonStorage(storage, key, fallback) {
  try {
    const value = storage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJsonStorage(storage, key, value) {
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function escapeCsvCell(value) {
  let text = String(value ?? '');
  if (/^[\s]*[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

export function serializeCsv(rows) {
  return '\uFEFF' + rows.map(row => row.map(escapeCsvCell).join(',')).join('\r\n');
}


export function readJsonStorageSafely(getStorage, key, fallback) {
  try {
    return readJsonStorage(getStorage(), key, fallback);
  } catch {
    return fallback;
  }
}

export function writeJsonStorageSafely(getStorage, key, value) {
  try {
    return writeJsonStorage(getStorage(), key, value);
  } catch {
    return false;
  }
}
