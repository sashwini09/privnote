
const ITERATIONS = 60000;

function toBase64(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

function fromBase64(value) {
  return Uint8Array.from(atob(value), (char) =>
    char.charCodeAt(0)
  );
}

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const hash = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: ITERATIONS,
      hash: "SHA-256",
    },
    key,
    256
  );

  return `${toBase64(salt)}:${toBase64(hash)}`;
}

export async function verifyPassword(password, storedValue) {
  const [saltValue, hashValue] = storedValue.split(":");

  if (!saltValue || !hashValue) return false;

  try {
    const salt = fromBase64(saltValue);
    const expectedHash = fromBase64(hashValue);

    if (salt.length !== 16 || expectedHash.length !== 32) {
      return false;
    }

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(password),
      "PBKDF2",
      false,
      ["deriveBits"]
    );

    const actualHash = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt,
        iterations: ITERATIONS,
        hash: "SHA-256",
      },
      key,
      256
    );

    const actualBytes = new Uint8Array(actualHash);

    let difference = 0;
    for (let i = 0; i < actualBytes.length; i++) {
      difference |= actualBytes[i] ^ expectedHash[i];
    }

    return difference === 0;
  } catch {
    return false;
  }
}
