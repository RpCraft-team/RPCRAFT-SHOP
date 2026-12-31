const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBufferSource(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return copy.buffer;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function deriveKey(secret: string, salt: Uint8Array): Promise<CryptoKey> {
  if (secret.length < 32) throw new Error("Backup encryption secret must be at least 32 characters.");
  const material = await crypto.subtle.importKey(
    "raw", encoder.encode(secret), "PBKDF2", false, ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: toBufferSource(salt), iterations: 600000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptBackup(data: Uint8Array, secret: string): Promise<Uint8Array> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(secret, salt);
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: toBufferSource(iv) }, key, toBufferSource(data)
  );
  const header = encoder.encode("RPCRAFT-BACKUP-V1");
  const output = new Uint8Array(header.length + salt.length + iv.length + encrypted.byteLength);
  output.set(header, 0);
  output.set(salt, header.length);
  output.set(iv, header.length + salt.length);
  output.set(new Uint8Array(encrypted), header.length + salt.length + iv.length);
  return output;
}

export async function decryptBackup(data: Uint8Array, secret: string): Promise<Uint8Array> {
  const header = encoder.encode("RPCRAFT-BACKUP-V1");
  if (data.length < header.length + 16 + 12 + 16) throw new Error("Invalid backup file.");
  if (decoder.decode(data.slice(0, header.length)) !== "RPCRAFT-BACKUP-V1") {
    throw new Error("Unsupported backup format.");
  }
  const salt = data.slice(header.length, header.length + 16);
  const iv = data.slice(header.length + 16, header.length + 28);
  const ciphertext = data.slice(header.length + 28);
  const key = await deriveKey(secret, salt);
  try {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: toBufferSource(iv) }, key, toBufferSource(ciphertext));
    return new Uint8Array(plain);
  } catch {
    throw new Error("Backup integrity check failed or encryption key is incorrect.");
  }
}
