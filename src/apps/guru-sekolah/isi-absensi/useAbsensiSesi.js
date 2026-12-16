// Keadaan absensi satu sesi. Web hanya untuk isian pertama: dikirim bila semua jam blok belum punya baris absensi;
// selain itu hanya dilihat. Draf terpisah dari data server, sehingga kiriman yang gagal tidak menghilangkan isian. Data
// murid hanya di memori (gcTime 0), tidak disimpan di mana pun. Lebih baik menolak dengan keterangan daripada menulis
// yang belum pasti.
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { bolehIsiBlok } from '../dasbor/jadwalDasbor.js';
import { rekamSesi } from '../../../utils/cacheSesi.js';
import {
  daftarSama, drafBerlaku, entriKirim, muridRoster, petaStatus, ringkasan, susunBlok,
} from './aturanAbsensi.js';
import { alasanBacaSaja, jamBlok } from './aturanJam.js';
import { uraiGalat } from './galatIsi.js';
import { blokSama, kirimIsian, muatDaftarJam } from './kirimAbsensi.js';

export const OPSI_DATA_SESI = Object.freeze({
  gcTime: 0,
  staleTime: Infinity,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  retry: (gagal, galat) => !(galat?.response?.status >= 400 && galat.response.status < 500) && gagal < 2,
});

export const PESAN_PONSEL = 'Koreksi dan melengkapi jam dilakukan lewat aplikasi ponsel.';
export const PESAN_BLOK = 'Susunan jam blok ini berubah, jadi belum ada yang dikirim. Buka lagi sesi ini dari jadwal hari ini.';
const PESAN_SUDAH = 'Absensi sesi ini sudah diisi, jadi tidak ada yang dikirim. Koreksi lewat aplikasi ponsel.';
const PESAN_BERUBAH = 'Daftar murid atau status izin berubah sejak dimuat, jadi belum ada yang dikirim. Periksa daftar, lalu ketuk Simpan absensi lagi.';
const PESAN_JAM = 'Tidak semua jam pada blok ini dapat diisi dari web. Isi lewat aplikasi ponsel.';
const PETA_KOSONG = petaStatus([]);
const TANPA_KUNCI = () => '';

const useAbsensiSesi = ({ api, userId, blok, tanggal, jamIds, onTersimpan, alasanKunci = TANPA_KUNCI }) => {
  const klien = useQueryClient();
  const jam = jamBlok(blok);
  const terisi = Boolean(blok.absensi_sudah_diisi || jam?.some((j) => j.absensi));
  // 'isi' = isian pertama, 'lihat' = sudah ada yang tersimpan, null = tidak dapat diisi dan belum ada isian.
  const [mode, setMode] = useState(() => {
    if (terisi) return 'lihat';
    return bolehIsiBlok(blok) ? 'isi' : null;
  });
  const [draf, setDraf] = useState({});
  const [hasil, setHasil] = useState(null);
  const [mengirim, setMengirim] = useState(false);
  const mengirimRef = useRef(false);

  const status = useQuery({
    ...OPSI_DATA_SESI, queryKey: ['guru-isi-status', userId], queryFn: () => api.status().then(petaStatus), enabled: mode !== null,
  });
  const kunci = ['guru-isi-absensi', userId, blok.id, tanggal, mode];
  const data = useQuery({
    ...OPSI_DATA_SESI,
    queryKey: kunci,
    enabled: mode !== null,
    queryFn: async () => {
      if (mode === 'lihat') return { murid: susunBlok(jamIds, await muatDaftarJam({ api, jamIds, tanggal })) };
      const isi = await api.roster(blok.id, tanggal);
      return { murid: muridRoster(isi?.data), ditahan: Boolean(isi?.meta?.blocked_by_status) };
    },
  });

  const peta = status.data ?? PETA_KOSONG;
  const murid = data.data?.murid ?? [];
  const siap = Boolean(data.data && status.data);
  const keJam = (id) => jam?.find((j) => j.id === id)?.ke ?? jamIds.indexOf(id) + 1;
  // Semua jam sudah berbaris: dasar untuk mengisi jurnal.
  const lengkap = mode === 'lihat' && siap && jamIds.every((id) => murid.some((x) => x.baris?.some((b) => b.jam === id)));
  let tertutupKarena = '';
  if (mode === 'isi') {
    if (jam && !blokSama(jam.map((j) => j.id), jamIds)) tertutupKarena = PESAN_BLOK;
    else if (jam && !jam.every((j) => j.bisaAbsensi)) tertutupKarena = PESAN_JAM;
    // Server lama sesudah jam selesai hanya menerima sebagian jam, dan web tidak dapat melengkapi sisanya.
    else if (!jam && jamIds.length > 1 && blok.keadaan === 'terlewat_boleh_dilengkapi') tertutupKarena = PESAN_JAM;
  }

  const kotor = mode === 'isi' && murid.some((x) => {
    const d = draf[x.id];
    if (!d || x.terkunci) return false;
    return d.catatan !== undefined || Boolean(d.label);
  });

  const tidakBolehDiubah = () => mengirimRef.current || mode !== 'isi' || Boolean(alasanBacaSaja(blok));
  const ubahDraf = (id, perubahan) => {
    if (tidakBolehDiubah()) return;
    setHasil(null);
    setDraf((lama) => {
      const baru = { ...lama[id], ...perubahan };
      Object.keys(baru).forEach((k) => { if (baru[k] === undefined) delete baru[k]; });
      return { ...lama, [id]: baru };
    });
  };
  const pilih = (x, label) => ubahDraf(x.id, { label: draf[x.id]?.label === label ? null : label });
  const tulisCatatan = (x, catatan) => ubahDraf(x.id, { catatan: catatan === (x.catatan ?? '') ? undefined : catatan });
  // Murid yang terkunci izin atau sakit harian tidak diberi pilihan, supaya pilihan itu tidak terbawa bila izinnya batal.
  const semuaHadir = (kosongkan) => {
    if (tidakBolehDiubah()) return;
    setHasil(null);
    setDraf((lama) => Object.fromEntries(murid.filter((x) => !x.terkunci).map((x) => [x.id, { ...lama[x.id], label: kosongkan ? null : 'H' }])));
  };

  const galatKirim = (pesan, lain) => setHasil({ jenis: 'galat', pesan, ...lain });
  const jadiLihat = (pesan, jenis = 'info') => {
    setDraf({});
    setMode('lihat');
    setHasil({ jenis, pesan });
  };
  const pesanSebagian = (tersimpan, sebab) => `Jam ke ${tersimpan.map(keJam).join(', ')} sudah tersimpan. Jam ke ${
    jamIds.filter((id) => !tersimpan.includes(String(id))).map(keJam).join(', ')} tidak tersimpan${sebab} Lengkapi lewat aplikasi ponsel.`;

  const tangani = async (galat) => {
    const g = uraiGalat(galat);
    if (galat?.tersimpan?.length) {
      jadiLihat(pesanSebagian(galat.tersimpan, `: ${g.pesan}`), 'galat');
      onTersimpan(false);
      return;
    }
    if (g.jenis === 'sudah_diisi') { jadiLihat(PESAN_SUDAH); onTersimpan(false); return; }
    if (g.jenis === 'blok') { galatKirim(PESAN_BLOK); onTersimpan(false); return; }
    if (g.jenis === 'roster_berubah') await data.refetch();
    if (g.jenis === 'status') await status.refetch();
    galatKirim(g.pesan, { detik: g.detik, belumAda: g.jenis === 'belum_ada', akses: g.jenis === 'akses' });
  };

  /**
   * Satu kiriman sekaligus, juga bila tombol diketuk dua kali sebelum layar digambar ulang. Generasi sesi dicatat di awal:
   * permintaan sesudah sesi berganti tidak dikirim, dan hasilnya diabaikan.
   */
  const kirimPertama = async () => {
    if (mengirimRef.current || mode !== 'isi') return;
    const masihSah = rekamSesi();
    const konfig = { sesiMasihSama: masihSah };
    const kunciTulis = () => alasanKunci() || alasanBacaSaja(blok);
    if (kunciTulis()) { galatKirim(kunciTulis()); return; }
    if (tertutupKarena) { galatKirim(tertutupKarena); return; }
    if (!peta.lengkap) { galatKirim('Status H, I, S, dan TK belum lengkap. Hubungi admin sekolah.'); return; }
    const belum = ringkasan(murid, draf, peta).belum;
    if (belum > 0) { galatKirim(`Masih ada ${belum} murid yang belum dipilih statusnya.`); return; }
    mengirimRef.current = true;
    setMengirim(true);
    setHasil(null);
    try {
      // Dibaca ulang tepat sebelum kirim: status dan kunci dari server, dari guru hanya pilihannya.
      const [isiRoster, daftar] = await Promise.all([
        api.roster(blok.id, tanggal, konfig), muatDaftarJam({ api, jamIds, tanggal, konfig }),
      ]);
      if (!masihSah()) return;
      if (daftar.some((d) => d?.data?.some((r) => r.absensi_mapel_id))) { jadiLihat(PESAN_SUDAH); onTersimpan(false); return; }
      if (!blokSama(isiRoster?.meta?.block_ids ?? [blok.id], jamIds)) { galatKirim(PESAN_BLOK); onTersimpan(false); return; }
      const kini = muridRoster(isiRoster?.data);
      const ditahan = Boolean(isiRoster?.meta?.blocked_by_status);
      if (ditahan || !daftarSama(murid, kini)) {
        setDraf((lama) => drafBerlaku(lama, murid, kini));
        klien.setQueryData(kunci, { murid: kini, ditahan });
        if (!ditahan) galatKirim(PESAN_BERUBAH);
        return;
      }
      const entri = entriKirim(kini, draf, peta);
      if (entri.length === 0) { galatKirim('Tidak ada murid yang dapat dikirim.'); return; }
      if (kunciTulis()) { galatKirim(kunciTulis()); return; }
      const r = await kirimIsian({
        kirim: (isi) => api.submit(isi, konfig), jadwalId: blok.id, jamIds, kirimBlok: Boolean(jam?.every((j) => j.terpisah)),
        isi: { tanggal, entries: entri },
      });
      if (!masihSah()) return;
      const semua = jamIds.every((id) => r.tersimpan.includes(String(id)));
      if (semua) jadiLihat('Absensi tersimpan.', 'berhasil');
      else jadiLihat(pesanSebagian(r.tersimpan, '.'));
      onTersimpan(semua);
    } catch (galat) {
      if (masihSah()) await tangani(galat);
    } finally {
      mengirimRef.current = false;
      setMengirim(false);
    }
  };

  return {
    mode, data, status, peta, murid, jamIds, jam, keJam, draf, siap, lengkap, kotor, mengirim, hasil, tertutupKarena,
    bacaSaja: mode === 'lihat' || Boolean(alasanBacaSaja(blok)),
    ditahan: Boolean(data.data?.ditahan),
    pilih, tulisCatatan, semuaHadir, kirimPertama,
  };
};

export default useAbsensiSesi;
