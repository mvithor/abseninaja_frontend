// "Murid terakhir dilihat" pada pencarian BK. Data konseling: hanya di memori tab ini, tidak pernah disimpan (localStorage,
// sessionStorage, atau server), dan dikosongkan saat sesi berakhir atau lingkup (sekolah, persona) berganti.
import { daftarkanPendengarGenerasi } from '../../utils/cacheSesi.js';

export const BATAS_MURID_TERAKHIR = 3;
let daftar = [];

/** Dipanggil sesudah profil murid benar-benar dijawab server (akses sudah diperiksa). */
export function catatMuridDilihat({ id, nama, kelas } = {}) {
  if (!id || !nama) return;
  daftar = [{ id, nama, kelas: kelas || null }, ...daftar.filter((murid) => murid.id !== id)].slice(0, BATAS_MURID_TERAKHIR);
}

/** Akses ke murid ini ditolak: namanya tidak boleh muncul lagi. */
export function lupakanMurid(id) {
  daftar = daftar.filter((murid) => murid.id !== id);
}

export const muridTerakhir = () => daftar;

export const kosongkanMuridTerakhir = () => {
  daftar = [];
};

daftarkanPendengarGenerasi(kosongkanMuridTerakhir);
