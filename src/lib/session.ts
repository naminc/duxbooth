import type { Edit, Photo } from "./document";
import type { Filter } from "./filters";

export type Step = "layout" | "capture" | "review" | "edit";
export type Slot = Photo | null;
export type Session = {
  step: Step;
  layoutId: string;
  frameId: string;
  slots: Slot[];
  edit?: Edit;
  filter?: Filter;
  date: number;
};

type PackedImage = { bytes: ArrayBuffer; type: string };
type StoredImage = PackedImage | Blob;
type StoredSession = Omit<Session, "slots" | "edit"> & {
  slots: ((Omit<Photo, "blob"> & { blob: StoredImage }) | null)[];
  edit?: Omit<Edit, "overlay"> & { overlay?: StoredImage };
};
const DB = "duxbooth-session-v1";
const STORE = "sessions";
export const recoveryKey = "duxbooth-recovery";
let inMemory: Session | undefined;
let pendingWrite: Promise<unknown> = Promise.resolve();
const packedImages = new WeakMap<Blob, Promise<PackedImage>>();

export const getMemorySession = () => inMemory;
export const setMemorySession = (session: Session) => {
  inMemory = session;
};

async function db() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
) {
  const database = await db();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = database.transaction(STORE, mode);
      const request = run(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = tx.onerror = () => reject(tx.error ?? request.error);
    });
  } finally {
    database.close();
  }
}

function queue<T>(operation: () => Promise<T>) {
  const next = pendingWrite.catch(() => {}).then(operation);
  pendingWrite = next;
  return next;
}

// WebKit can accept an IndexedDB transaction but reject Blob values in ephemeral contexts.
function pack(image: Blob) {
  const existing = packedImages.get(image);
  if (existing) return existing;
  const packed = image
    .arrayBuffer()
    .then((bytes) => ({ bytes, type: image.type }));
  packedImages.set(image, packed);
  packed.catch(() => packedImages.delete(image));
  return packed;
}

function unpack(image: StoredImage) {
  return image instanceof Blob
    ? image
    : new Blob([image.bytes], { type: image.type });
}

export function readSession(): Promise<Session | undefined> {
  return queue(async () => {
    const stored = await transaction<StoredSession | undefined>(
      "readonly",
      (store) => store.get("current"),
    );
    if (!stored) return undefined;
    return {
      ...stored,
      slots: stored.slots.map(
        (slot) => slot && { ...slot, blob: unpack(slot.blob) },
      ),
      edit: stored.edit && {
        ...stored.edit,
        overlay: stored.edit.overlay && unpack(stored.edit.overlay),
      },
    };
  });
}

export function saveSession(session: Session) {
  return queue(async () => {
    const [slots, overlay] = await Promise.all([
      Promise.all(
        session.slots.map(
          async (slot) => slot && { ...slot, blob: await pack(slot.blob) },
        ),
      ),
      session.edit?.overlay && pack(session.edit.overlay),
    ]);
    const stored: StoredSession = {
      ...session,
      slots,
      edit: session.edit && { ...session.edit, overlay },
    };
    return transaction("readwrite", (store) => store.put(stored, "current"));
  });
}

export const deleteSession = () =>
  queue(() => transaction("readwrite", (store) => store.delete("current")));
