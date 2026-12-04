let currentUserId = 'guest';

export function setStorageUser(id: string | null) {
  currentUserId = id ?? 'guest';
}

export function userKey(base: string) {
  return `${base}__${currentUserId}`;
}