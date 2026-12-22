// Menulis ulang arsip ZIP (XLSX, DOCX) tanpa dependensi: surel contoh di luar domain demo diganti, supaya templat impor
// dari server tidak membawa alamat yang tampak sungguhan ke situs demo.

import { Buffer } from 'node:buffer';
import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib';

const SUREL = /([A-Za-z0-9._%+-]+)@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/g;
const samarkanTeks = (teks) => teks.replace(SUREL, (utuh, lokal, domain) => (
  domain.toLowerCase().startsWith('demo.example') ? utuh : `${lokal}@demo.example.com`
));

function entri(buf) {
  const akhir = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (akhir < 0) return null;
  const hasil = [];
  let posisi = buf.readUInt32LE(akhir + 16);
  for (let i = 0; i < buf.readUInt16LE(akhir + 10); i += 1) {
    if (buf.readUInt32LE(posisi) !== 0x02014b50) return null;
    const panjang = [28, 30, 32].map((n) => buf.readUInt16LE(posisi + n));
    const lokal = buf.readUInt32LE(posisi + 42);
    const ukuran = buf.readUInt32LE(posisi + 20);
    const mulai = lokal + 30 + buf.readUInt16LE(lokal + 26) + buf.readUInt16LE(lokal + 28);
    hasil.push({
      tajuk: Buffer.from(buf.subarray(posisi, posisi + 46)),
      nama: Buffer.from(buf.subarray(posisi + 46, posisi + 46 + panjang[0])),
      metode: buf.readUInt16LE(posisi + 10),
      crc: buf.readUInt32LE(posisi + 16),
      asli: buf.readUInt32LE(posisi + 24),
      data: buf.subarray(mulai, mulai + ukuran),
    });
    posisi += 46 + panjang[0] + panjang[1] + panjang[2];
  }
  return hasil;
}

function susun(daftar) {
  const badan = [];
  const pusat = [];
  let posisi = 0;
  for (const e of daftar) {
    // Ukuran dan CRC selalu ditulis di tajuk, jadi penanda "data descriptor" (bit 3) dimatikan.
    const bendera = e.tajuk.readUInt16LE(8) & ~0x08;
    const lokal = Buffer.alloc(30);
    lokal.writeUInt32LE(0x04034b50, 0);
    lokal.writeUInt16LE(20, 4);
    lokal.writeUInt16LE(bendera, 6);
    lokal.writeUInt16LE(e.metode, 8);
    e.tajuk.copy(lokal, 10, 12, 16);
    lokal.writeUInt32LE(e.crc, 14);
    lokal.writeUInt32LE(e.data.length, 18);
    lokal.writeUInt32LE(e.asli, 22);
    lokal.writeUInt16LE(e.nama.length, 26);
    badan.push(lokal, e.nama, e.data);
    const c = Buffer.from(e.tajuk);
    c.writeUInt16LE(bendera, 8);
    c.writeUInt32LE(e.crc, 16);
    c.writeUInt32LE(e.data.length, 20);
    c.writeUInt32LE(e.asli, 24);
    c.writeUInt16LE(e.nama.length, 28);
    c.writeUInt16LE(0, 30);
    c.writeUInt16LE(0, 32);
    c.writeUInt32LE(posisi, 42);
    pusat.push(c, e.nama);
    posisi += 30 + e.nama.length + e.data.length;
  }
  const direktori = Buffer.concat(pusat);
  const akhir = Buffer.alloc(22);
  akhir.writeUInt32LE(0x06054b50, 0);
  akhir.writeUInt16LE(daftar.length, 8);
  akhir.writeUInt16LE(daftar.length, 10);
  akhir.writeUInt32LE(direktori.length, 12);
  akhir.writeUInt32LE(posisi, 16);
  return Buffer.concat([...badan, direktori, akhir]);
}

/** Mengembalikan `isi` apa adanya bila bukan ZIP atau tidak ada surel yang perlu diganti. */
export function samarkanSurel(isi) {
  const buf = Buffer.from(isi);
  if (buf.length < 4 || buf.readUInt32LE(0) !== 0x04034b50) return buf;
  const daftar = entri(buf);
  if (!daftar) return buf;
  let berubah = false;
  for (const e of daftar) {
    if (!/\.(xml|rels)$/i.test(e.nama.toString('utf8')) || (e.metode !== 0 && e.metode !== 8)) continue;
    const teks = (e.metode === 8 ? inflateRawSync(e.data) : e.data).toString('utf8');
    const baru = samarkanTeks(teks);
    if (baru === teks) continue;
    const mentah = Buffer.from(baru, 'utf8');
    e.crc = crc32(mentah);
    e.asli = mentah.length;
    e.data = e.metode === 8 ? deflateRawSync(mentah) : mentah;
    berubah = true;
  }
  return berubah ? susun(daftar) : buf;
}
