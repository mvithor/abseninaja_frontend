import { createSlice } from '@reduxjs/toolkit';
import {jwtDecode} from 'jwt-decode';
import { normalisasiDaftarPersona } from 'src/portals/registry';
import {
  fiturAktifSama, normalisasiBentukPendidikan, normalisasiFiturAktif, normalisasiSekolahNama,
} from 'src/utils/sekolahSesi';

const initialState = {
  name: '',
  role: '',
  email:'',
  userId: null,
  accessToken: null,
  isLoggedIn: false,
  deviceId: null,
  isKepalaJurusan: false,
  isGuruMapel: false,
  personas: [],
  // Persona lengkap dari server (login dan /konteks). null = belum diketahui, [] = tidak punya.
  daftarPersona: null,
  // Data sekolah dari login dan /konteks. Hanya tiga nilai kecil: nama (null bila tidak ada), kode bentuk pendidikan
  // (null bila belum diisi), dan kunci fitur aktif ([] bila tidak ada sekolah atau server lama; lihat `fiturAktifDiketahui`).
  sekolahNama: null,
  // Id sekolah dari klaim token (login) dan jawaban /konteks (`sekolah_id`). Penanda identitas sekolah selain nama: dua sekolah
  // bernama sama tetap dapat dibedakan. null bila belum diketahui.
  sekolahId: null,
  bentukPendidikan: null,
  fiturAktif: [],
  // Apakah `fiturAktif` DIKETAHUI: true hanya bila server mengirim larik (termasuk [] eksplisit). false = tidak diketahui
  // (bidang hilang, null, atau bukan larik); `fiturAktif` lalu [] dan tidak boleh dibaca sebagai "semua fitur mati".
  fiturAktifDiketahui: false,
  timezone_sekolah: 'Asia/Jakarta',
  aksesTerbatasRefund: false,
};

const normalisasiSekolahId = (nilai) => {
  if (typeof nilai === 'number' && Number.isFinite(nilai)) return nilai;
  if (typeof nilai === 'string' && nilai.trim() !== '') return nilai.trim();
  return null;
};

/** Keadaan awal (sesi kosong); dipakai transform persistensi (store/persistensi.js) untuk mengisi bidang yang tidak disimpan. */
export const keadaanAwalUser = initialState;

/** Persona dari GET /konteks. Diabaikan bila belum login atau bentuknya bukan array. */
const terapkanPersona = (state, payload) => {
  if (!state.isLoggedIn) return;
  const daftar = normalisasiDaftarPersona(payload);
  if (daftar) state.daftarPersona = daftar;
};

/**
 * `fiturAktif` dari GET /konteks. Larik (juga kosong) = diketahui; null atau bukan larik = tidak diketahui. Isi sama tidak
 * mengganti rujukan larik: penyegaran 60 detik tidak membuat menu dirender ulang.
 */
const terapkanFiturAktif = (state, nilai) => {
  if (Array.isArray(nilai)) {
    const fitur = normalisasiFiturAktif(nilai);
    if (!fiturAktifSama(fitur, state.fiturAktif)) state.fiturAktif = fitur;
    if (state.fiturAktifDiketahui !== true) state.fiturAktifDiketahui = true;
    return;
  }
  if (state.fiturAktif.length > 0) state.fiturAktif = [];
  if (state.fiturAktifDiketahui !== false) state.fiturAktifDiketahui = false;
};

/** Data sekolah dari GET /konteks (lihat `setDataSekolah`). */
const terapkanDataSekolah = (state, isi) => {
  if (!state.isLoggedIn) return;
  if (isi === null || typeof isi !== 'object') return;
  if (Object.hasOwn(isi, 'sekolahNama')) {
    const nama = normalisasiSekolahNama(isi.sekolahNama);
    if (nama !== state.sekolahNama) state.sekolahNama = nama;
  }
  // Id sekolah yang diketahui lalu berganti: larik fitur milik sekolah sebelumnya tidak boleh dibawa ke sekolah baru.
  let sekolahBerganti = false;
  if (Object.hasOwn(isi, 'sekolah_id') || Object.hasOwn(isi, 'sekolahId')) {
    const id = normalisasiSekolahId(isi.sekolah_id ?? isi.sekolahId);
    sekolahBerganti = id !== null && state.sekolahId !== null && String(id) !== String(state.sekolahId);
    if (id !== state.sekolahId) state.sekolahId = id;
  }
  if (Object.hasOwn(isi, 'bentukPendidikan')) {
    const bentuk = normalisasiBentukPendidikan(isi.bentukPendidikan);
    if (bentuk !== state.bentukPendidikan) state.bentukPendidikan = bentuk;
  }
  if (Object.hasOwn(isi, 'fiturAktif')) terapkanFiturAktif(state, isi.fiturAktif);
  // Sekolah berganti tanpa larik baru: larik lama dikosongkan dan status kembali tidak diketahui. Id sama dan larik absen:
  // larik dan penanda dipertahankan (server lama, jalur presensi terbatas).
  else if (sekolahBerganti) terapkanFiturAktif(state, null);
};

const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    setUser(state, action) {
      const { name, role, email, userId, accessToken, deviceId, isKepalaJurusan, isGuruMapel, personas, daftarPersona,
        sekolahNama, bentukPendidikan, fiturAktif, aksesTerbatasRefund } = action.payload;
      try {
        const decodedToken = jwtDecode(accessToken);
        const currentTime = Math.floor(Date.now() / 1000);

        if (decodedToken.exp < currentTime) {
          return;
        }

        // Id sekolah dari konteks dipertahankan pada pembaruan token akun yang sama bila token baru tidak membawanya.
        const sekolahLama = state.userId === userId ? state.sekolahId : null;
        state.name = name;
        state.role = role;
        state.email = email || decodedToken.email;
        state.userId = userId;
        state.accessToken = accessToken;
        state.deviceId = deviceId ?? decodedToken.deviceId ?? null;
        state.isLoggedIn = true;
        state.isKepalaJurusan = Boolean(isKepalaJurusan ?? decodedToken.isKepalaJurusan);
        state.isGuruMapel = Boolean(isGuruMapel ?? decodedToken.isGuruMapel);
        state.personas = Array.isArray(personas)
          ? personas
          : Array.isArray(decodedToken.personas)
            ? decodedToken.personas
            : [];
        state.daftarPersona = normalisasiDaftarPersona(daftarPersona);
        state.sekolahNama = normalisasiSekolahNama(sekolahNama);
        state.sekolahId = normalisasiSekolahId(
          action.payload.sekolahId ?? decodedToken.sekolah_id ?? decodedToken.sekolahId ?? decodedToken.idSekolah,
        ) ?? sekolahLama;
        state.bentukPendidikan = normalisasiBentukPendidikan(bentukPendidikan);
        state.fiturAktif = normalisasiFiturAktif(fiturAktif);
        state.fiturAktifDiketahui = Array.isArray(fiturAktif);
        state.timezone_sekolah = decodedToken.timezone_sekolah || 'Asia/Jakarta';
        state.aksesTerbatasRefund = Boolean(aksesTerbatasRefund ?? decodedToken.aksesTerbatasRefund);
      } catch (error) {
        console.error('Error saat decode atau validasi token:', error.message);
      }
    },
    // Pembaruan persona dari GET /konteks tanpa login ulang. Diabaikan bila belum login atau
    // bentuknya bukan array, supaya respons aneh tidak menghapus persona yang sudah diketahui.
    setDaftarPersona(state, action) {
      terapkanPersona(state, action.payload);
    },
    // Data sekolah dari GET /konteks. Dibaca segar server tiap panggilan, jadi hasil terbaru menimpa nilai dari login
    // (sakelar fitur dapat berubah tanpa login ulang). Bidang yang TIDAK ada di jawaban (server lama, jalur presensi
    // terbatas) dibiarkan; bidang yang ada dengan nilai null atau bukan larik dibaca sebagai "tidak ada".
    setDataSekolah(state, action) {
      terapkanDataSekolah(state, action.payload);
    },
    // Satu respons GET /konteks = SATU aksi: persona dan data sekolah berubah dalam satu pembaruan state, jadi pendengar
    // store (penjaga sesi, pembersih cache) menilai lingkup sekali dan tidak memicu dua verifikasi konteks.
    setKonteks(state, action) {
      const isi = action.payload;
      if (isi === null || typeof isi !== 'object') return;
      if (Array.isArray(isi.persona)) terapkanPersona(state, isi.persona);
      terapkanDataSekolah(state, isi);
    },
    clearUser(state) {
      state.name = '';
      state.role = '';
      state.email = '';
      state.userId = null;
      state.accessToken = null;
      state.isLoggedIn = false;
      state.deviceId = null;
      state.isKepalaJurusan = false;
      state.isGuruMapel = false;
      state.personas = [];
      state.daftarPersona = null;
      state.sekolahNama = null;
      state.sekolahId = null;
      state.bentukPendidikan = null;
      state.fiturAktif = [];
      state.fiturAktifDiketahui = false;
      state.timezone_sekolah = 'Asia/Jakarta';
      state.aksesTerbatasRefund = false;
    },
  },
});

export const { setUser, setDaftarPersona, setDataSekolah, setKonteks, clearUser } = userSlice.actions;
export default userSlice.reducer;