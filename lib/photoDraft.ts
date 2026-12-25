export type StoredDraftPhoto = { id: string; blob: Blob; name: string; type: string; size: number; position?: number };
const DB_NAME = "carmart-private-listing-drafts";
const STORE_NAME = "photos";
const DB_VERSION = 1;
const MAXIMUM_PHOTO_BYTES = 480_000;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) return reject(new Error("IndexedDB is unavailable"));
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open draft storage"));
  });
}

async function transaction<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_NAME, mode);
    const request = operation(tx.objectStore(STORE_NAME));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Draft storage failed"));
    tx.oncomplete = () => database.close();
    tx.onerror = () => { reject(tx.error || new Error("Draft storage failed")); database.close(); };
  });
}

export async function syncDraftPhotos(photos: StoredDraftPhoto[]) {
  const database = await openDatabase();
  return new Promise<void>((resolve, reject) => {
    const tx = database.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const existing = store.getAllKeys();
    existing.onsuccess = () => {
      const currentIds = new Set(photos.map((photo) => photo.id));
      (existing.result as IDBValidKey[]).forEach((key) => { if (!currentIds.has(String(key))) store.delete(key); });
      photos.forEach((photo) => store.put(photo));
    };
    tx.oncomplete = () => { database.close(); resolve(); };
    tx.onerror = () => { database.close(); reject(tx.error || new Error("Could not save photos")); };
  });
}

export async function loadDraftPhotos(): Promise<StoredDraftPhoto[]> {
  return transaction<StoredDraftPhoto[]>("readonly", (store) => store.getAll() as IDBRequest<StoredDraftPhoto[]>);
}

export async function clearDraftPhotos() {
  return transaction<undefined>("readwrite", (store) => store.clear());
}

export async function compressPhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error(`${file.name} is not an image.`);
  if (file.size > 20 * 1024 * 1024) throw new Error(`${file.name} is larger than 20 MB.`);
  let source: ImageBitmap | HTMLImageElement;
  let width: number;
  let height: number;
  let objectUrl = "";
  if ("createImageBitmap" in window) {
    const bitmap = await createImageBitmap(file);
    source = bitmap;
    width = bitmap.width;
    height = bitmap.height;
  } else {
    objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.src = objectUrl;
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error(`Could not read ${file.name}.`)); });
    source = image;
    width = image.naturalWidth;
    height = image.naturalHeight;
  }
  // Eight photos have to fit in one 4 MB upload, so step down until each is small enough.
  const attempts = [[1600, 0.82], [1600, 0.7], [1280, 0.72], [1024, 0.68]];
  const canvas = document.createElement("canvas");
  let blob: Blob | null = null;
  try {
    for (const [edge, quality] of attempts) {
      const scale = Math.min(1, edge / Math.max(width, height));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This browser cannot prepare photos. Try another browser.");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
      blob = await encode("image/webp");
      // Safari cannot write WebP and silently returns a very large PNG instead.
      if (blob && blob.type !== "image/webp") blob = await encode("image/jpeg");
      if (blob && blob.size <= MAXIMUM_PHOTO_BYTES) break;
    }
  } finally {
    if ("close" in source) source.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
  if (!blob) throw new Error(`Could not prepare ${file.name}.`);
  return blob;
}
