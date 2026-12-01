// Kontak resmi Absenin Aja (WhatsApp dan email sudah resmi).
//  - KONTAK_RESMI true: footer dan kartu ajakan WhatsApp (pengganti formulir)
//    menautkan WhatsApp (wa.me) dan email (mailto) resmi.
//  - Alamat kantor di bawah masih DUMMY dan dipisah dengan bendera ALAMAT_RESMI
//    agar tidak pernah tampil di produksi selama alamat resmi belum ditetapkan.
export const KONTAK_RESMI = true;

// Baris kontak ikut dirender hanya bila kontaknya resmi, atau saat DEV (sebagai teks).
export const KONTAK_TAMPIL = KONTAK_RESMI || import.meta.env.DEV;

export const CONTACT = {
  whatsappNumber: '6285789410532', // format internasional tanpa tanda +
  whatsappDisplay: '0857-8941-0532',
  email: 'halo@abseninaja.com',
};

// Alamat kantor (halaman Tentang Kami): masih DUMMY, dipisah dari KONTAK_RESMI
// agar tidak ikut tayang di produksi. Di produksi (DEV false) ALAMAT_TAMPIL
// bernilai false selama ALAMAT_RESMI false.
export const ALAMAT_RESMI = false;
export const ALAMAT_TAMPIL = ALAMAT_RESMI || import.meta.env.DEV;

// DUMMY wajib diganti sebelum main
export const ALAMAT = 'Jl. Contoh No. 10, Bandar Lampung';

export const WA_PESAN_AWAL = 'Halo Absenin Aja, saya ingin tahu lebih lanjut tentang platform sekolah Anda.';

export const waLink = (pesan = WA_PESAN_AWAL) =>
  KONTAK_RESMI ? `https://wa.me/${CONTACT.whatsappNumber}?text=${encodeURIComponent(pesan)}` : undefined;

export const mailLink = KONTAK_RESMI ? `mailto:${CONTACT.email}` : undefined;
