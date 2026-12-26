// Aturan pencarian bilah atas portal BK. Murni: tanpa React. Uji: pencarianBk.test.js.
//
// Sumber:
//   murid  GET /api/v1/guru-bk/pemetaan/siswa?q=&limit=3&lingkup=semua  (server membatasi ke lingkup akun)
//   kelas  koordinator: GET /api/v1/guru-bk/referensi/kelas; anggota lain: kelas binaan dari GET /konteks
//   murid terakhir dilihat dan menu   tanpa jaringan
// Guru dan pegawai tidak punya endpoint pencarian untuk BK, jadi tidak dicari.
import { AKAR_BK } from '../../theme/admin/rute.js';
import { MEREK, RADIUS, TINTA } from '../../theme/admin/token.js';
import { BATAS_PER_GRUP, cukupPanjang, rapikanKata } from '../admin-sekolah/pencarian.js';

const BK_API = '/api/v1/guru-bk';
const SEGAR_DAFTAR_MS = 2 * 60 * 1000;

const larik = (nilai) => (Array.isArray(nilai) ? nilai : []);

export function opsiSumberBk(klien, { kataTertunda, aktif, koordinator }) {
  const kata = rapikanKata(kataTertunda);
  const cukup = aktif && cukupPanjang(kata);
  const bersama = { retry: false, refetchOnWindowFocus: false };
  return {
    murid: {
      ...bersama,
      enabled: cukup,
      // Berawalan sama dengan daftar pemetaan: penolakan akses dan mutasi ikut membuang atau menyegarkannya.
      queryKey: ['bk-pemetaan-siswa', 'cari', kata],
      staleTime: 30 * 1000,
      queryFn: async () => larik((await klien.get(`${BK_API}/pemetaan/siswa`, {
        params: { q: kata, page: 1, limit: BATAS_PER_GRUP, lingkup: 'semua' },
      })).data?.data),
    },
    kelas: {
      ...bersama,
      enabled: cukup && Boolean(koordinator),
      // Kunci dan bentuk data sama dengan layar Tim BK.
      queryKey: ['bk-referensi-kelas'],
      staleTime: SEGAR_DAFTAR_MS,
      queryFn: async () => (await klien.get(`${BK_API}/referensi/kelas`)).data?.data || [],
    },
  };
}

const keMurid = (murid) => ({
  id: `murid:${murid.id}`,
  judul: murid.nama || '-',
  keterangan: murid.kelas?.nama || '',
  href: `${AKAR_BK}/murid/${encodeURIComponent(murid.id)}`,
});

// Koordinator dapat membuka kelas di luar binaannya, jadi lingkupnya ikut dibawa.
const keKelas = (koordinator) => (kelas) => ({
  id: `kelas:${kelas.id}`,
  judul: kelas.nama || '-',
  keterangan: Number.isFinite(kelas.jumlah_siswa) ? `${kelas.jumlah_siswa} murid` : 'Kelas',
  href: `${AKAR_BK}/pemetaan-siswa?${new URLSearchParams({ kelas: String(kelas.id), ...(koordinator && { lingkup: 'semua' }) })}`,
});

const cocok = (teks, kata) => String(teks ?? '').toLowerCase().includes(kata);
const tiga = (daftar) => daftar.slice(0, BATAS_PER_GRUP);
const grup = (kunci, label, item, lain) => ({ kunci, label, item, memuat: false, galat: [], ...lain });

const keadaan = (kueri) => {
  if (kueri?.data !== undefined) return 'siap';
  return kueri?.isError ? 'galat' : 'memuat';
};

/**
 * Tanpa kata kunci: pintasan (murid terakhir dilihat dan menu). Dengan kata kunci: Murid, Kelas, Menu; paling banyak tiga
 * per grup. `sumber` = { aktif, koordinator, murid, kelas, terakhir }.
 */
export function susunHasilBk({ kata, kataTertunda, menu, sumber }) {
  const cari = rapikanKata(kata);
  const semua = [];
  if (!cari) {
    if (sumber.aktif) semua.push(grup('terakhir', 'Murid terakhir dilihat', tiga(larik(sumber.terakhir).map(keMurid))));
    semua.push(grup('menu', 'Menu', tiga(menu)));
  } else {
    if (sumber.aktif && cukupPanjang(cari)) {
      // Hasil murid disaring server untuk kata yang ditunda: selama masih mengetik, hasil lama tidak ditampilkan.
      // Nama murid: galat mengalahkan salinan yang masih tersimpan.
      const hasilMurid = sumber.murid?.isError ? 'galat' : keadaan(sumber.murid);
      const murid = cari === rapikanKata(kataTertunda) ? hasilMurid : 'memuat';
      semua.push(grup('murid', 'Murid', murid === 'siap' ? tiga(larik(sumber.murid.data).map(keMurid)) : [], {
        memuat: murid === 'memuat', galat: murid === 'galat' ? ['Daftar murid gagal dimuat.'] : [],
      }));
      const kelas = keadaan(sumber.kelas);
      semua.push(grup(
        'kelas',
        'Kelas',
        tiga(larik(sumber.kelas?.data).filter((k) => cocok(k.nama, cari)).map(keKelas(sumber.koordinator))),
        { memuat: kelas === 'memuat', galat: kelas === 'galat' ? ['Daftar kelas gagal dimuat.'] : [] },
      ));
    }
    semua.push(grup('menu', 'Menu', tiga(menu.filter((item) => cocok(item.judul, cari) || cocok(item.keterangan, cari)))));
  }
  return {
    grup: semua.filter((g) => g.item.length > 0 || g.galat.length > 0),
    datar: semua.flatMap((g) => g.item),
    memuat: semua.some((g) => g.memuat),
  };
}

export const teksCariKosong = (kata) => `Tidak ada hasil untuk "${String(kata).trim()}".`;

// Daftar hasil rancangan (.srch): selebar kolom cari, satu baris per hasil dengan keterangan rata kanan.
export const gayaPanelCari = Object.freeze({
  left: -1,
  right: -1,
  width: 'auto',
  maxHeight: 420,
  padding: '8px',
  '& [role="group"] > div[aria-hidden="true"]': { padding: 0, margin: '8px 8px 4px', lineHeight: 1.4 },
  '& [role="option"]': {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: '12px', minHeight: 44, padding: '0 10px',
    borderRadius: `${RADIUS.tag}px`, outline: 'none', color: TINTA[900], backgroundColor: 'transparent',
  },
  '& [role="option"][aria-selected="true"]': { backgroundColor: MEREK[100], color: MEREK[800] },
  '& [role="option"] strong': { fontWeight: 400, color: 'inherit', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  '& [role="option"] span': { marginLeft: 'auto', flexShrink: 0, fontSize: '0.875rem', color: TINTA[500] },
});
