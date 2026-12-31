// Aturan pencarian bilah atas (hal 6). Murni: tanpa React, tanpa impor selain rute. Uji: pencarian.test.js.
//
// Sumber hanya endpoint yang sudah dipakai web:
//   murid  GET /api/v1/admin-sekolah/siswa?page=1&limit=3&q=...  (berpaginasi, disaring server)
//   guru   GET /api/v1/admin-sekolah/guru                        (daftar penuh, disaring di sini)
//   staf   GET /api/v1/admin-sekolah/staf                        (daftar penuh, disaring di sini)
//   kelas  GET /api/v1/admin-sekolah/kelas                       (daftar penuh, disaring di sini)
//   menu   tanpa jaringan
// Satu permintaan per sumber per kata kunci, tidak pernah satu permintaan per hasil. Data pribadi hanya di cache
// memori TanStack (dikosongkan saat sesi berakhir), tidak di localStorage.
import { AKAR_ADMIN } from '../../theme/admin/rute.js';
import { punyaRute } from './kelompokMenu.js';

export const MIN_HURUF = 2;
export const JEDA_MS = 300;
export const BATAS_PER_GRUP = 3;
const SEGAR_DAFTAR_MS = 2 * 60 * 1000;

export const rapikanKata = (kata) => String(kata ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
export const cukupPanjang = (kata) => rapikanKata(kata).length >= MIN_HURUF;

const larik = (nilai) => (Array.isArray(nilai) ? nilai : []);
const ambilData = async (klien, jalur) => larik((await klien.get(jalur)).data?.data);

/**
 * Opsi kueri keempat sumber data untuk kata kunci yang SUDAH ditunda. Kunci berawalan sama dengan layar daftarnya
 * (invalidasi mutasi ikut berlaku) tetapi tidak sama persis, jadi galat atau bentuk data tidak bercampur.
 */
export function opsiSumber(klien, kataTertunda) {
  const kata = rapikanKata(kataTertunda);
  const enabled = cukupPanjang(kata);
  const bersama = { enabled, retry: false, refetchOnWindowFocus: false };
  const daftar = (queryKey, jalur) => ({
    ...bersama, queryKey, staleTime: SEGAR_DAFTAR_MS, queryFn: () => ambilData(klien, jalur),
  });
  return {
    murid: {
      ...bersama,
      queryKey: ['siswa-paged', 'cari', kata],
      staleTime: 30 * 1000,
      queryFn: () => ambilData(klien, `/api/v1/admin-sekolah/siswa?${new URLSearchParams({ page: '1', limit: String(BATAS_PER_GRUP), q: kata })}`),
    },
    guru: daftar(['pegawaiGuru', 'cari'], '/api/v1/admin-sekolah/guru'),
    staf: daftar(['pegawaiStaf', 'cari'], '/api/v1/admin-sekolah/staf'),
    kelas: daftar(['kelas', 'cari'], '/api/v1/admin-sekolah/kelas'),
  };
}

/** Semua menu yang punya rute, datar, beserta jejak induknya. */
export function menuDatar(menuItems, jejak = []) {
  return larik(menuItems).flatMap((item) => {
    if (item.subheader) return [];
    if (item.children) return menuDatar(item.children, [...jejak, item.title]);
    if (!punyaRute(item) || item.href.includes('#')) return [];
    return [{ id: `menu:${item.id}`, judul: item.title, keterangan: jejak.join(' / '), href: item.href }];
  });
}

const posisi = (teks, kata) => String(teks ?? '').toLowerCase().indexOf(kata);
// Yang diawali kata kunci didahulukan, lalu menurut abjad.
const peringkat = (kata) => (a, b) => (
  Number(posisi(a.judul, kata) !== 0) - Number(posisi(b.judul, kata) !== 0) || a.judul.localeCompare(b.judul, 'id')
);
const saring = (daftar, kata, bidang) => daftar.filter((item) => bidang.some((nama) => posisi(item[nama], kata) >= 0));
const tiga = (daftar) => daftar.slice(0, BATAS_PER_GRUP);
// Menu juga cocok lewat nama induknya ("perizinan" menemukan anak Manajemen Perizinan), sesudah yang cocok judulnya.
const peringkatMenu = (kata) => (a, b) => (
  Number(posisi(a.judul, kata) < 0) - Number(posisi(b.judul, kata) < 0) || peringkat(kata)(a, b)
);
const gabung = (...bagian) => bagian.filter(Boolean).join(', ');
const tujuan = (bagian, id) => `${AKAR_ADMIN}/${bagian}/${encodeURIComponent(id)}`;

// Foto hanya bila server memuat bidangnya (null: inisial); tanpa bidang itu baris tampil seperti biasa.
const foto = (baris) => ('foto_url' in baris ? { fotoUrl: baris.foto_url } : {});
const keMurid = (baris) => ({
  ...foto(baris),
  id: `murid:${baris.id}`,
  judul: baris.User?.name || '-',
  keterangan: gabung(baris.Kelas?.nama_kelas, baris.nis && `NISN ${baris.nis}`),
  href: tujuan('siswa/edit', baris.id),
});
const kePegawai = (jenis, label) => (baris) => ({
  ...foto(baris),
  id: `${jenis}:${baris.id}`,
  judul: baris.User?.name || '-',
  nip: baris.nip ? String(baris.nip) : '',
  keterangan: gabung(label, baris.nip && `NIP ${baris.nip}`),
  href: tujuan(`pegawai/${jenis}/edit`, baris.id),
});
const keKelas = (baris) => ({
  id: `kelas:${baris.id}`, judul: baris.nama_kelas || '-', keterangan: 'Kelas', href: tujuan('kelas/detail', baris.id),
});

/** 'galat' | 'memuat' | 'siap'. Data lama tetap dipakai walau penyegarannya gagal. */
const keadaan = (kueri) => {
  if (kueri?.data !== undefined) return 'siap';
  return kueri?.isError ? 'galat' : 'memuat';
};

/**
 * Hasil berkelompok: Murid, Guru dan pegawai, Kelas, Menu; paling banyak tiga per grup. `sumber.{murid,guru,staf,kelas}`
 * berbentuk hasil useQuery ({ data, isError }). Galat satu sumber tidak menghilangkan hasil sumber lain.
 */
export function susunHasil({ kata, kataTertunda, menu, sumber, hanyaMenu = false }) {
  const cari = rapikanKata(kata);
  if (!cari) return { grup: [], datar: [], memuat: false };

  const grup = [];
  if (!hanyaMenu && cukupPanjang(cari)) {
    // Hasil murid disaring server untuk kata yang ditunda: selama pengguna masih mengetik, hasil lama tidak ditampilkan.
    const muridSelaras = cari === rapikanKata(kataTertunda);
    const keadaanMurid = muridSelaras ? keadaan(sumber.murid) : 'memuat';
    grup.push({
      kunci: 'murid',
      label: 'Murid',
      memuat: keadaanMurid === 'memuat',
      galat: keadaanMurid === 'galat' ? ['Daftar murid gagal dimuat.'] : [],
      item: keadaanMurid === 'siap' ? tiga(larik(sumber.murid.data).map(keMurid)) : [],
    });

    const pegawai = [['guru', 'Guru', 'guru'], ['staf', 'Staf', 'staf']];
    grup.push({
      kunci: 'pegawai',
      label: 'Guru dan pegawai',
      memuat: pegawai.some(([nama]) => keadaan(sumber[nama]) === 'memuat'),
      galat: pegawai.filter(([nama]) => keadaan(sumber[nama]) === 'galat').map(([, , kataNama]) => `Daftar ${kataNama} gagal dimuat.`),
      item: tiga(saring(
        pegawai.flatMap(([nama, label]) => larik(sumber[nama]?.data).map(kePegawai(nama, label))),
        cari,
        ['judul', 'nip'],
      ).sort(peringkat(cari))),
    });

    grup.push({
      kunci: 'kelas',
      label: 'Kelas',
      memuat: keadaan(sumber.kelas) === 'memuat',
      galat: keadaan(sumber.kelas) === 'galat' ? ['Daftar kelas gagal dimuat.'] : [],
      item: tiga(saring(larik(sumber.kelas?.data).map(keKelas), cari, ['judul']).sort(peringkat(cari))),
    });
  }
  grup.push({ kunci: 'menu', label: 'Menu', memuat: false, galat: [], item: tiga(saring(menu, cari, ['judul', 'keterangan']).sort(peringkatMenu(cari))) });

  return {
    grup: grup.filter((g) => g.item.length > 0 || g.galat.length > 0),
    datar: grup.flatMap((g) => g.item),
    memuat: grup.some((g) => g.memuat),
  };
}

/** Indeks berikutnya untuk panah atas dan bawah, melingkar. */
export const geser = (indeks, arah, jumlah) => (jumlah > 0 ? (indeks + arah + jumlah) % jumlah : 0);
