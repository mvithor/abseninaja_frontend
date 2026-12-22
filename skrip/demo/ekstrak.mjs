// Teks dari berkas biner (PDF, XLSX/DOCX/ZIP, teks) supaya pemeriksa bisa melihat isinya. Tanpa dependensi.
// Keterbatasan: PDF dengan fon tersemat (kode glif) dan isi gambar tidak terbaca.

import { Buffer } from 'node:buffer';
import { inflateRawSync, inflateSync } from 'node:zlib';

const BATAS = 64 * 1024 * 1024;

const dekodePdfString = (teks) => teks.replace(/\\([nrtbf()\\]|[0-7]{1,3})/g, (_, k) => {
  if (/^[0-7]/.test(k)) return String.fromCharCode(parseInt(k, 8));
  return { n: '\n', r: '\r', t: '\t', b: '', f: '' }[k] ?? k;
});

const dekodeHex = (hex) => {
  const bersih = hex.replace(/\s+/g, '');
  const buf = Buffer.from(bersih.length % 2 ? `${bersih}0` : bersih, 'hex');
  if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) {
    return Buffer.from(buf.subarray(2, buf.length - (buf.length % 2))).swap16().toString('utf16le');
  }
  return buf.toString('latin1');
};

/** Gabungan semua string di aliran isi PDF; potongan dalam satu blok teks disambung tanpa spasi (kerning memecah kata). */
function teksAliranPdf(isi) {
  let hasil = '';
  for (const [cocok, literal, hex] of isi.matchAll(/\(((?:\\.|[^\\()])*)\)|<([0-9A-Fa-f\s]{2,})>|\bET\b/g)) {
    if (cocok === 'ET') hasil += '\n';
    else hasil += literal !== undefined ? dekodePdfString(literal) : dekodeHex(hex);
  }
  return hasil;
}

function teksPdf(buf) {
  const mentah = buf.toString('latin1');
  const bagian = [];
  let luarAliran = '';
  let dari = 0;
  for (const cocok of mentah.matchAll(/stream\r?\n([\s\S]*?)\r?\n?endstream/g)) {
    luarAliran += mentah.slice(dari, cocok.index);
    dari = cocok.index + cocok[0].length;
    const data = Buffer.from(cocok[1], 'latin1');
    let isi = data;
    try {
      isi = inflateSync(data, { maxOutputLength: BATAS });
    } catch {
      // aliran tanpa kompresi Flate (atau gambar): dipakai apa adanya bila memuat operator teks
    }
    const teks = isi.toString('latin1');
    if (/\b(Tj|TJ)\b/.test(teks)) bagian.push(teksAliranPdf(teks));
  }
  // Metadata dokumen (judul, pembuat) ada di luar aliran.
  luarAliran += mentah.slice(dari);
  bagian.push(teksAliranPdf(luarAliran));
  return bagian.join('\n');
}

function entriZip(buf) {
  const akhir = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (akhir < 0) return [];
  const jumlah = buf.readUInt16LE(akhir + 10);
  let posisi = buf.readUInt32LE(akhir + 16);
  const hasil = [];
  for (let i = 0; i < jumlah && posisi + 46 <= buf.length; i += 1) {
    if (buf.readUInt32LE(posisi) !== 0x02014b50) break;
    const metode = buf.readUInt16LE(posisi + 10);
    const ukuran = buf.readUInt32LE(posisi + 20);
    const panjangNama = buf.readUInt16LE(posisi + 28);
    const panjangEkstra = buf.readUInt16LE(posisi + 30);
    const panjangKomentar = buf.readUInt16LE(posisi + 32);
    const lokal = buf.readUInt32LE(posisi + 42);
    const nama = buf.toString('utf8', posisi + 46, posisi + 46 + panjangNama);
    const mulai = lokal + 30 + buf.readUInt16LE(lokal + 26) + buf.readUInt16LE(lokal + 28);
    const data = buf.subarray(mulai, mulai + ukuran);
    try {
      hasil.push({ nama, isi: metode === 8 ? inflateRawSync(data, { maxOutputLength: BATAS }) : data });
    } catch {
      hasil.push({ nama, isi: null });
    }
    posisi += 46 + panjangNama + panjangEkstra + panjangKomentar;
  }
  return hasil;
}

const adalahGambar = (buf) => buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))
  || (buf[0] === 0xff && buf[1] === 0xd8)
  || buf.toString('latin1', 8, 12) === 'WEBP';

/** `diperiksa: false` berarti isinya tidak bisa dibaca (gambar atau biner lain). */
export function ekstrakTeks(isi, kedalaman = 0) {
  const buf = Buffer.from(isi);
  if (buf.length === 0) return { teks: '', diperiksa: true };
  if (buf.toString('latin1', 0, 5) === '%PDF-') return { teks: teksPdf(buf), diperiksa: true };
  if (buf.readUInt32LE && buf.length > 4 && buf.readUInt32LE(0) === 0x04034b50 && kedalaman < 3) {
    let diperiksa = true;
    const teks = entriZip(buf).map((e) => {
      if (!e.isi) {
        diperiksa = false;
        return e.nama;
      }
      const anak = ekstrakTeks(e.isi, kedalaman + 1);
      diperiksa = diperiksa && anak.diperiksa;
      // Teks XML bisa terpecah antar tag: versi tanpa tag ikut diperiksa.
      return `${e.nama}\n${anak.teks}${/\.xml$/i.test(e.nama) ? `\n${anak.teks.replace(/<[^>]*>/g, '')}` : ''}`;
    }).join('\n');
    return { teks, diperiksa };
  }
  if (adalahGambar(buf) || buf.subarray(0, 4096).includes(0)) return { teks: '', diperiksa: false };
  return { teks: buf.toString('utf8'), diperiksa: true };
}
