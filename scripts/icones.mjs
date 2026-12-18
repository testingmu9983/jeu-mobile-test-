// Génère les icônes PNG sans dépendance supplémentaire.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}
function bloc(type, data) {
  const nom = Buffer.from(type);
  const taille = Buffer.alloc(4); taille.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([nom, data])));
  return Buffer.concat([taille, nom, data, crc]);
}
for (const n of [192, 512]) {
  const pixels = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const xx = x * 192 / n, yy = y * 192 / n;
    const largeur = (yy - 35) * 55 / 116;
    const forme = yy >= 35 && yy <= 151 && Math.abs(xx - 96) <= largeur;
    const trou = yy >= 80 && yy <= 107 && Math.abs(xx - 96) <= (yy - 80) * 11 / 27;
    const bas = yy > 127 && Math.abs(xx - 96) < 17;
    const couleur = forme && !trou && !bas ? [117, 232, 203] : [16, 21, 34];
    pixels.set(couleur, y * (n * 3 + 1) + 1 + x * 3);
  }
  const entete = Buffer.alloc(13); entete.writeUInt32BE(n, 0); entete.writeUInt32BE(n, 4);
  entete[8] = 8; entete[9] = 2;
  writeFileSync(new URL('../public/icon-' + n + '.png', import.meta.url),
    Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), bloc('IHDR', entete), bloc('IDAT', deflateSync(pixels)), bloc('IEND', Buffer.alloc(0))]));
}
