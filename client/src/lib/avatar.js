// Profilbilleder: adressen til et billede, og at gøre et valgt billede lille, før det sendes.

// version er tidspunktet, hvor billedet sidst blev skiftet. Adressen skifter derfor med billedet,
// så browseren henter det nye billede og ellers kan bruge det, den har gemt.
export function avatarUrl(userId, version) {
  if (!userId || !version) return null;
  return `/api/avatar/${userId}?v=${encodeURIComponent(version)}`;
}

// Skærer billedet til et kvadrat fra midten og gør det 256 × 256 px som JPEG.
// Et foto fra telefonen kan fylde flere MB. Bagefter fylder det typisk 15–30 kB.
export async function shrinkImage(file, size = 256) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  // Hvid bund, så gennemsigtige PNG-billeder ikke bliver sorte som JPEG.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, size, size);
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}
