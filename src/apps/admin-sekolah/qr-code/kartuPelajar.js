// Keputusan murni unduh dan pratinjau kartu pelajar (ZIP kelas, PNG murid, pratinjau JSON).
// Tanpa impor React/MUI/axios agar dapat diuji langsung di node:test.

import { ekstrakGalatUnduh } from '../../../utils/unduhBerkas.js';

export const BATAS_WAKTU_UNDUH_ZIP_MS = 180_000;
export const BATAS_WAKTU_UNDUH_PNG_MS = 60_000;

const teksTerisi = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : null);

/**
 * Membersihkan nama kelas atau murid untuk nama berkas unduhan kartu pelajar.
 */
export function sanitasiNamaBerkasKartu(nama, cadangan = 'kartu') {
  const bersih = String(nama || '')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9_]/g, '');
  return bersih || cadangan;
}

export function namaBerkasZipKelas(kelasId, kelasOptions = []) {
  const daftar = Array.isArray(kelasOptions) ? kelasOptions : [];
  const kelas = daftar.find((item) => item?.id === kelasId);
  const nama = sanitasiNamaBerkasKartu(kelas?.nama_kelas, 'kelas');
  return `kartu_pelajar_${nama}.zip`;
}

export function namaBerkasPngMurid(namaMurid) {
  const nama = sanitasiNamaBerkasKartu(namaMurid, 'siswa');
  return `kartu_pelajar_${nama}.png`;
}

/**
 * Menentukan murid sasaran untuk tombol "Download Kartu" di dialog pratinjau.
 * Mendahulukan murid yang sedang dipratinjau dari tabel, lalu fallback ke dropdown murid.
 */
export function tentukanSasaranUnduhPratinjau({ previewTarget, selectedSiswa, daftarSiswa = [] } = {}) {
  if (previewTarget?.id) {
    return {
      id: previewTarget.id,
      nama: previewTarget.nama || '',
    };
  }
  if (selectedSiswa) {
    const daftar = Array.isArray(daftarSiswa) ? daftarSiswa : [];
    const ditemukan = daftar.find((s) => s?.id === selectedSiswa);
    return {
      id: selectedSiswa,
      nama: ditemukan?.User?.name || '',
    };
  }
  return null;
}

/**
 * Permintaan unduh kartu satuan dari dialog pratinjau (M8). Sasaran SELALU murid yang sedang dipratinjau
 * (`pratinjau.target`), bukan pilihan dropdown yang dapat berubah di belakang dialog.
 */
export function buatPermintaanUnduhKartuMurid(pratinjau) {
  const sasaran = pratinjau?.target;
  if (!sasaran || typeof sasaran.id !== 'string' || sasaran.id.trim() === '') return null;
  return {
    url: `/api/v1/admin-sekolah/kartu-pelajar/download/siswa/${encodeURIComponent(sasaran.id.trim())}`,
    opsi: { responseType: 'blob', timeout: BATAS_WAKTU_UNDUH_PNG_MS },
    namaBerkas: namaBerkasPngMurid(sasaran.nama),
  };
}

/**
 * Membaca galat unduhan (termasuk Blob JSON) atau pratinjau kartu pelajar.
 * Memprioritaskan `msg` lalu `message` dari server; memberi pesan jelas untuk 409 murid tidak berjalan,
 * 404 kosong/tidak ditemukan, dan batas waktu / putus jaringan.
 */
export async function bacaGalatKartuPelajar(error, konteks = 'siswa') {
  const respons = error?.response;
  const infoUnduh = await ekstrakGalatUnduh(error);
  if (infoUnduh.dibatalkan) return infoUnduh;

  const status = infoUnduh.status;
  if (status === null) {
    const pesan =
      infoUnduh.kode === 'WAKTU_HABIS'
        ? konteks === 'kelas'
          ? 'Pembuatan arsip kartu pelajar kelas melebihi batas waktu. Coba lagi beberapa saat lagi.'
          : 'Permintaan kartu pelajar melebihi batas waktu. Coba lagi.'
        : 'Gagal terhubung ke server. Periksa koneksi internet lalu coba lagi.';
    return {
      status: null,
      kode: infoUnduh.kode,
      pesan,
      dibatalkan: false,
    };
  }

  // Cek apakah respons membawa pesan eksplisit dari server (JSON biasa atau Blob JSON).
  let pesanServer = null;
  let kodeServer = infoUnduh.kode;
  if (respons?.data && typeof respons.data === 'object' && typeof respons.data.text === 'function') {
    try {
      const teks = await respons.data.text();
      const parsed = teks ? JSON.parse(teks) : null;
      if (parsed && typeof parsed === 'object') {
        pesanServer = teksTerisi(parsed.msg) ?? teksTerisi(parsed.message);
        kodeServer = teksTerisi(parsed.kode) ?? kodeServer;
      }
    } catch {
      // Abaikan bila bukan JSON.
    }
  } else if (respons?.data && typeof respons.data === 'object' && !Array.isArray(respons.data)) {
    pesanServer = teksTerisi(respons.data.msg) ?? teksTerisi(respons.data.message);
    kodeServer = teksTerisi(respons.data.kode) ?? kodeServer;
  }

  if (pesanServer) {
    return {
      status,
      kode: kodeServer,
      pesan: pesanServer,
      dibatalkan: false,
    };
  }

  if (status === 409) {
    return {
      status,
      kode: kodeServer || 'SISWA_TIDAK_AKTIF',
      pesan: 'Kartu pelajar tidak dapat dibuat karena status murid tidak aktif.',
      dibatalkan: false,
    };
  }

  if (status === 404) {
    const pesan404 =
      konteks === 'kelas'
        ? 'Kelas tidak ditemukan atau tidak ada murid aktif di kelas ini.'
        : 'Data murid tidak ditemukan.';
    return {
      status,
      kode: kodeServer || 'TIDAK_DITEMUKAN',
      pesan: pesan404,
      dibatalkan: false,
    };
  }

  const pesanBawaan =
    konteks === 'kelas'
      ? 'Gagal mengunduh berkas kartu pelajar kelas. Coba lagi.'
      : konteks === 'preview'
        ? 'Gagal memuat pratinjau kartu pelajar. Coba lagi.'
        : 'Gagal mengunduh berkas kartu pelajar. Coba lagi.';

  return {
    status,
    kode: kodeServer,
    pesan: pesanBawaan,
    dibatalkan: false,
  };
}

/** Teks satu baris tabel kartu pelajar; relasi yang `null` dari server (mis. `Kelas`) tampil sebagai "-". */
export function teksBarisKartu(baris) {
  return {
    nama: baris?.User?.name || '-',
    kelas: baris?.Kelas?.nama_kelas || '-',
    nisn: baris?.nis || '-',
  };
}
