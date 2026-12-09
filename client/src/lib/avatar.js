// Profilbilleder: hvor billedet hentes fra, og hvordan et valgt billede gøres lille, før det sendes.

// version er tidspunktet, hvor billedet sidst blev skiftet. Det står med i adressen.
// Når billedet skiftes, får det en ny adresse, så browseren henter det nye billede.
// Ellers bruger browseren det billede, den allerede har gemt.
export function avatarUrl(userId, version) {
  if (!userId || !version) return null;
  return `/api/avatar/${userId}?v=${encodeURIComponent(version)}`;
}

// Klipper billedet til et kvadrat fra midten og gør det 256 × 256 pixels.
// Et foto fra telefonen kan fylde flere MB. Bagefter fylder det typisk 15–30 kB.
export async function shrinkImage(file, size = 256) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  // Hvid baggrund, så gennemsigtige billeder ikke bliver sorte.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, size, size);
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}
