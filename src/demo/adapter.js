// Adapter axios mode demo: setiap permintaan dijawab dari rekaman, tidak pernah dikirim ke jaringan.
//  - GET: rekaman dengan kunci yang sama; tidak ada berarti 404. Tidak pernah diganti data tanggal atau saringan lain.
//  - Masuk dan keluar: dijawab dari rekaman peran.
//  - Tulisan yang disimulasikan mengubah salinan di memori; tulisan lain ditolak "Mode demo: tidak disimpan".

import axios, { AxiosError, AxiosHeaders, CanceledError } from 'axios';
import { buatKunci, fiturDari, jalurDari, kueriTernormal } from './kunci.js';
import { buatToken, isiToken, peranDariHeader } from './token.js';
import { PENANDA_DEMO } from './penjaga.js';
import { petaBerkasLuar } from './berkasLuar.js';

export const PESAN_TIDAK_ADA = 'Data ini tidak tersedia di demo.';
export const PESAN_TIDAK_DISIMPAN = 'Mode demo: tidak disimpan';
export const PESAN_PILIH_PERAN = 'Mode demo: pilih salah satu tombol "Masuk sebagai".';

const LOGIN_WEB = '/api/v1/login';
const LOGIN_MOBILE = '/api/v1/mobile/auth/login';
// Tandai dibaca (orang tua dan guru): layarnya tidak menampilkan galat, jadi penolakannya diumumkan.
const TANDA_BACA = /\/notifikasi(\/[^/]+)?\/read(-all)?$/;

const jawab = (status, data) => ({ status, data });
export const galatDemo = (status, pesan, lain = {}) => jawab(status, {
  msg: pesan, message: pesan, error: { message: pesan }, ...lain,
});

// FormData (unggahan) diteruskan apa adanya.
const bacaBadan = (data) => {
  if (typeof data !== 'string') return data ?? {};
  try {
    return JSON.parse(data);
  } catch {
    return {};
  }
};

/** Query dari teks, `URLSearchParams`, atau objek biasa. */
const teksKueri = (kueri) => new URLSearchParams(kueri ?? '').toString();

/**
 * Tampilan rekaman satu peran untuk simulasi tulisan (`src/demo/simulasi`). Semua nilai disalin, jadi perubahan hanya
 * terjadi lewat `ganti`, dan hanya di memori.
 *  - `ambil(jalur, query)`: `data` jawaban GET, atau `undefined` bila tidak terekam.
 *  - `ganti(jalur, query, data, fitur)`: mengganti `data` jawaban GET (entri baru dibuat bila belum ada, status 200).
 *  - `semua(awalanJalur)`: `[{ jalur, query, status, data, fitur? }]` jawaban GET yang jalurnya berawalan `awalanJalur`.
 *    `fitur` menandai jawaban khusus header `X-Client-Features`; teruskan ke `ganti` supaya jawaban biasa tidak tertimpa.
 */
export function tokoSimulasi(isi) {
  const kunciGet = (jalur, query, fitur) => buatKunci('GET', jalur, teksKueri(query), fitur);
  return {
    ambil(jalur, query) {
      const entri = isi.peta.get(kunciGet(jalur, query));
      return entri?.data === undefined ? undefined : structuredClone(entri.data);
    },
    ganti(jalur, query, data, fitur) {
      const kunci = kunciGet(jalur, query, fitur);
      const lama = isi.peta.get(kunci) ?? { metode: 'GET', jalur: jalurDari(jalur), query: kueriTernormal(teksKueri(query)) };
      isi.peta.set(kunci, { ...lama, status: 200, data: structuredClone(data) });
    },
    semua(awalanJalur) {
      return [...isi.peta.values()]
        .filter((e) => String(e.metode).toUpperCase() === 'GET' && !e.berkas && jalurDari(e.jalur).startsWith(awalanJalur))
        .map((e) => ({
          jalur: jalurDari(e.jalur), query: kueriTernormal(e.query), status: e.status ?? 200, data: structuredClone(e.data),
          ...(e.fitur ? { fitur: e.fitur } : {}),
        }));
    },
  };
}

/**
 * Penyimpan rekaman yang sudah dimuat. Setiap entri disimpan per kunci dan boleh diubah simulasi (hanya di memori).
 * @param {{ daftarPeran: () => string[], muat: (peran: string) => Promise<object> }} sumber
 */
export function buatToko(sumber) {
  const perPeran = new Map();
  let peranDipilih = null;
  // Tulisan yang berhasil, untuk diterapkan juga pada rekaman peran lain (sudah dimuat maupun belum).
  const jurnal = [];
  const termuat = new Set();

  // Simulasi dijalankan lagi atas gabungan data peran penulis SEBELUM menulis dan data peran sasaran (sasaran didahulukan),
  // lalu hanya entri yang sudah dimiliki sasaran yang diambil.
  const terapkan = async (isi, { asal, sebelum, ulang }) => {
    if (isi.peran === asal) return;
    const tampilan = new Map([...sebelum, ...isi.peta]);
    try {
      await ulang(tokoSimulasi({ peta: tampilan }));
    } catch (galat) {
      console.error('[demo] perubahan tidak diteruskan', galat);
      return;
    }
    for (const [kunci, lama] of isi.peta) {
      if (tampilan.get(kunci) !== lama) isi.peta.set(kunci, tampilan.get(kunci));
    }
  };

  const ambil = (peran) => {
    if (!peran || !sumber.daftarPeran().includes(peran)) return Promise.resolve(null);
    if (!perPeran.has(peran)) {
      const janji = sumber.muat(peran).then(async (rekaman) => {
        await sumber.siapkanBerkas?.(rekaman.berkasLuar);
        const peta = new Map();
        for (const entri of rekaman.jawaban ?? []) {
          peta.set(buatKunci(entri.metode, entri.jalur, entri.query, entri.fitur), structuredClone(entri));
        }
        const luar = petaBerkasLuar(rekaman.berkasLuar, (nama) => sumber.alamatBerkas?.(nama) ?? null);
        const isi = { peran, login: rekaman.login, loginMobile: rekaman.loginMobile, peta, luar, ingatan: {} };
        // Jurnal bisa bertambah selagi diterapkan; perulangan ini ikut memuat tambahannya.
        for (const catatan of jurnal) await terapkan(isi, catatan);
        termuat.add(isi);
        return isi;
      });
      // Gagal memuat potongan rekaman tidak disimpan, supaya percobaan berikutnya memuat lagi.
      janji.catch(() => perPeran.delete(peran));
      perPeran.set(peran, janji);
    }
    return perPeran.get(peran);
  };

  return {
    ambil,
    /**
     * Meneruskan satu tulisan ke peran lain.
     * @param {{ asal: string, sebelum: Map, ulang: (toko) => any }} catatan
     */
    async siarkan(catatan) {
      jurnal.push(catatan);
      for (const isi of termuat) await terapkan(isi, catatan);
    },
    /** Peran dari tombol masuk; dibutuhkan bila dua peran memakai email yang sama (admin sekolah dan admin PMB). */
    pilih: (peran) => { peranDipilih = peran; },
    dipilih: () => peranDipilih,
    async cariEmail(email) {
      const cari = String(email ?? '').trim().toLowerCase();
      const semua = sumber.daftarPeran();
      const urut = [peranDipilih, ...semua.filter((p) => p !== peranDipilih)];
      for (const peran of urut) {
        const isi = await ambil(peran);
        if (cari && isi?.login?.email?.toLowerCase() === cari) return isi;
      }
      return null;
    },
  };
}

async function masuk(toko, jalur, badan) {
  const isi = await toko.cariEmail(badan.email);
  if (!isi) return galatDemo(401, PESAN_PILIH_PERAN);
  toko.pilih(isi.peran);
  const { klaim = {}, badan: asli = {}, email } = isi.login;
  if (jalur === LOGIN_MOBILE) {
    // Hanya wali yang punya `loginMobile`. Rekaman masuk mobile yang gagal (tanpa token) tidak diputar ulang.
    const mobile = isi.loginMobile;
    const token = buatToken(isi.luar.ganti(mobile?.klaim ?? klaim), isi.peran);
    if (mobile?.badan?.accessToken) {
      return jawab(200, { ...isi.luar.ganti(isiToken(mobile.badan, token)), accessToken: token });
    }
    return jawab(200, { accessToken: token, email, sekolahTimezone: klaim.timezone_sekolah ?? 'Asia/Jakarta' });
  }
  const token = buatToken(isi.luar.ganti(klaim), isi.peran);
  return jawab(200, { ...isi.luar.ganti(isiToken(asli, token)), accessToken: token });
}

async function jawabEntri(entri, sumber, token, luar) {
  if (entri.berkas) {
    const blob = await sumber.muatBerkas(entri.berkas);
    if (!blob) return galatDemo(404, PESAN_TIDAK_ADA);
    const nama = entri.nama || entri.berkas;
    return {
      status: entri.status ?? 200,
      data: entri.tipe ? new Blob([blob], { type: entri.tipe }) : blob,
      headers: { 'content-type': entri.tipe || blob.type, 'content-disposition': `attachment; filename="${nama}"` },
    };
  }
  return jawab(entri.status ?? 200, luar.ganti(isiToken(entri.data, token)));
}

/** Data JSON disesuaikan dengan `responseType` permintaan, seperti yang akan diterima dari peramban. */
async function sesuaikan(data, responseType) {
  if (responseType !== 'blob' && responseType !== 'arraybuffer') return data;
  const blob = data instanceof Blob ? data : new Blob([JSON.stringify(data ?? null)], { type: 'application/json' });
  return responseType === 'blob' ? blob : blob.arrayBuffer();
}

/**
 * @param {object} p
 * @param {object} p.sumber `daftarPeran`, `muat(peran)`, `muatBerkas(nama)`
 * @param {ReturnType<typeof buatToko>} [p.toko]
 * @param {((permintaan: {metode, jalur, query, badan, peran, toko}) => any)|null} [p.tanganiTulis] simulasi tulisan:
 *   hasil `{status, data}` dipakai; null atau galat berarti "Mode demo: tidak disimpan"
 * @param {() => string|null} [p.tokenSesi] token sesi aktif, untuk permintaan tanpa header Authorization
 * @param {number} [p.jeda] jeda jawaban (ms) supaya keadaan memuat tampil wajar
 * @param {(teks: string) => void} [p.umumkan] pemberitahuan untuk penolakan yang tidak ditampilkan layar
 */
export function buatAdapter({
  sumber, toko = buatToko(sumber), tanganiTulis = null, tokenSesi = () => null, jeda = 120, umumkan = () => {},
}) {
  const tulis = async (permintaan, isi) => {
    if (isi && tanganiTulis) {
      try {
        // Salinan dangkal cukup: `ganti` membuat entri baru, tidak mengubah yang lama.
        const sebelum = new Map(isi.peta);
        const ulang = (tampilan) => tanganiTulis({ ...permintaan, peran: isi.peran, toko: tampilan });
        const hasil = await ulang(tokoSimulasi(isi));
        if (hasil) {
          if (hasil.status < 300) await toko.siarkan({ asal: isi.peran, sebelum, ulang });
          return { ...hasil, data: isi.luar.ganti(hasil.data) };
        }
      } catch (galat) {
        console.error('[demo] simulasi gagal', galat);
      }
    }
    if (TANDA_BACA.test(permintaan.jalur)) umumkan(PESAN_TIDAK_DISIMPAN);
    return galatDemo(422, PESAN_TIDAK_DISIMPAN, { kode: 'MODE_DEMO' });
  };

  const hitung = async (config) => {
    const metode = String(config.method || 'get').toUpperCase();
    const url = new URL(axios.getUri(config), 'http://demo.invalid');
    const jalur = jalurDari(url.href);
    const badan = bacaBadan(config.data);

    if (metode === 'POST' && (jalur === LOGIN_WEB || jalur === LOGIN_MOBILE)) return masuk(toko, jalur, badan);
    if (metode !== 'GET' && /\/logout$/.test(jalur)) return jawab(200, { msg: 'Keluar.' });

    const header = AxiosHeaders.from(config.headers).get('Authorization');
    const sesi = tokenSesi();
    const peran = peranDariHeader(header) ?? peranDariHeader(sesi) ?? toko.dipilih();
    const isi = await toko.ambil(peran);
    if (metode !== 'GET') return tulis({ metode, jalur, query: kueriTernormal(url.search), badan }, isi);

    // Berkas di luar `/api` yang diambil lewat klien HTTP. Alamat `blob:` dicocokkan apa adanya, karena `getUri` menganggap
    // alamat itu relatif terhadap `baseURL`.
    const berkas = isi?.luar.cari(config.url) ?? isi?.luar.cari(axios.getUri(config));
    // Dengan header fitur: jawaban fiturnya, atau jawaban biasa bila server mengabaikan header itu. Tanpa header: hanya
    // jawaban biasa, tidak pernah jawaban fitur.
    const fitur = fiturDari(AxiosHeaders.from(config.headers).get('X-Client-Features'));
    const entri = berkas ?? (fitur ? isi?.peta.get(buatKunci('GET', jalur, url.search, fitur)) : null)
      ?? isi?.peta.get(buatKunci('GET', jalur, url.search));
    if (!entri) return galatDemo(404, PESAN_TIDAK_ADA);
    const token = typeof header === 'string' ? header.replace(/^Bearer\s+/i, '') : sesi;
    return jawabEntri(entri, sumber, token, isi.luar);
  };

  const batalkanBilaPerlu = (config) => {
    if (config.signal?.aborted) throw new CanceledError(undefined, undefined, config);
  };

  return async function adapterDemo(config) {
    batalkanBilaPerlu(config);
    const hasil = await hitung(config);
    if (jeda > 0) await new Promise((selesai) => { setTimeout(selesai, jeda); });
    batalkanBilaPerlu(config);

    const response = {
      data: await sesuaikan(hasil.data, config.responseType),
      status: hasil.status,
      statusText: String(hasil.status),
      headers: AxiosHeaders.from({ 'content-type': 'application/json', ...hasil.headers }),
      config,
      request: { penanda: PENANDA_DEMO },
    };
    if (!config.validateStatus || config.validateStatus(response.status)) return response;
    throw new AxiosError(
      `Request failed with status code ${response.status}`,
      response.status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
      config,
      response.request,
      response,
    );
  };
}
