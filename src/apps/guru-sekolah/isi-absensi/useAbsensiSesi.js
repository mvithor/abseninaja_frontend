// Keadaan absensi satu sesi: muat (roster untuk kiriman pertama, id-list sesudah tersimpan), pilihan guru (draf), dan
// simpan. Draf terpisah dari data server, sehingga kiriman yang gagal tidak menghilangkan isian. Data murid hanya di
// memori (gcTime 0), tidak disimpan di mana pun.
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  entriKirim, kecualikanKonflik, muridRoster, petaStatus, pilihanMurid, rencanaUbah, ringkasan, saringEntri, susunBeda,
} from './aturanAbsensi.js';
import { uraiGalat } from './galatIsi.js';
import { kirimBaru, muatBlok, muatDaftarJam, simpanUbah } from './kirimAbsensi.js';

export const OPSI_DATA_SESI = Object.freeze({
  gcTime: 0,
  staleTime: Infinity,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  retry: (gagal, galat) => !(galat?.response?.status >= 400 && galat.response.status < 500) && gagal < 2,
});

const PETA_KOSONG = petaStatus([]);
const PESAN_TERKUNCI = (n) => `${n} isian murid terkunci absensi harian dan tidak diubah.`;

const useAbsensiSesi = ({ api, userId, blok, tanggal, modeAwal, onTersimpan }) => {
  const klien = useQueryClient();
  const [mode, setMode] = useState(modeAwal);
  const [draf, setDraf] = useState({});
  const [kecuali, setKecuali] = useState({});
  const [beda, setBeda] = useState(null);
  const [hasil, setHasil] = useState(null);
  const [mengirim, setMengirim] = useState(false);
  const mengirimRef = useRef(false);
  const periksaRef = useRef(false);

  const status = useQuery({
    ...OPSI_DATA_SESI, queryKey: ['guru-isi-status', userId], queryFn: () => api.status().then(petaStatus), enabled: modeAwal !== null,
  });
  const kunci = ['guru-isi-absensi', userId, blok.id, tanggal, mode];
  const data = useQuery({
    ...OPSI_DATA_SESI,
    queryKey: kunci,
    enabled: mode !== null,
    queryFn: async () => {
      if (mode === 'ubah') return { murid: await muatBlok({ api, jamIds: blok.jadwal_ids, tanggal }), jamIds: blok.jadwal_ids, tanggal };
      const isi = await api.roster(blok.id, tanggal);
      return {
        murid: muridRoster(isi?.data),
        jamIds: isi?.meta?.block_ids ?? [blok.id],
        tanggal: isi?.meta?.tanggal ?? tanggal,
        ditahan: Boolean(isi?.meta?.blocked_by_status),
      };
    },
  });

  const peta = status.data ?? PETA_KOSONG;
  const murid = data.data?.murid ?? [];
  const jamIds = data.data?.jamIds ?? [];
  const siap = Boolean(data.data && status.data);

  const labelTersimpan = (m) => pilihanMurid(m, {}, peta);
  const kotor = siap && (mode === 'ubah'
    ? rencanaUbah(murid, draf, peta).entries.length > 0
    : murid.some((m) => {
      const d = draf[m.id];
      if (!d) return false;
      return (d.label !== undefined && d.label !== labelTersimpan(m)) || (d.catatan !== undefined && d.catatan.trim() !== m.catatan.trim());
    }));

  const ubahDraf = (id, perubahan) => {
    if (mengirimRef.current) return;
    setHasil(null);
    setDraf((lama) => ({ ...lama, [id]: { ...lama[id], ...perubahan } }));
  };
  // Tombol yang tampil terpilih hanya karena nama sejenis (Terlambat) atau nilai jam pertama: ketukan berarti memilih, bukan melepas.
  const tampilBelumPasti = (m, label) => draf[m.id]?.label === undefined && m.statusId != null
    && (m.berbedaAntarJam || String(m.statusId) !== String(peta.id[label]));
  const pilih = (m, label) => ubahDraf(m.id, {
    label: pilihanMurid(m, draf, peta) === label && !tampilBelumPasti(m, label) ? null : label,
  });
  const tulisCatatan = (m, catatan) => ubahDraf(m.id, { catatan });
  const semuaHadir = (kosongkan) => {
    if (mengirimRef.current) return;
    setHasil(null);
    setDraf((lama) => Object.fromEntries(murid.map((m) => [m.id, { ...lama[m.id], label: kosongkan ? null : 'H' }])));
  };

  /** Satu kiriman sekaligus, juga bila tombol diketuk dua kali sebelum layar digambar ulang. */
  const jalankan = async (tugas) => {
    if (mengirimRef.current) return;
    mengirimRef.current = true;
    setMengirim(true);
    setHasil(null);
    try {
      await tugas();
    } catch (galat) {
      await tangani(galat);
    } finally {
      mengirimRef.current = false;
      setMengirim(false);
    }
  };

  const tangani = async (galat) => {
    const g = uraiGalat(galat);
    const sebagian = galat?.tersimpan?.length ? 'Sebagian jam sudah tersimpan. ' : '';
    if (mode === 'ubah') {
      periksaRef.current = true;
      const terkunci = galat?.response?.data?.summary?.locked;
      if (terkunci) await data.refetch();
    }
    if (g.jenis === 'berbeda') {
      const gabung = kecualikanKonflik(kecuali, g.konflik);
      setKecuali(gabung);
      // Nilai tersimpan dibaca per jam untuk ditampilkan. Gagal membacanya tidak membuka jalan menimpa.
      let daftar = [];
      try {
        daftar = await muatDaftarJam({ api, jamIds, tanggal: data.data.tanggal });
      } catch { /* daftar beda tetap menyebut murid, tanpa nilai tersimpan */ }
      setBeda(susunBeda({ konflik: g.konflik, jamIds, daftar, murid, draf, peta }));
      setHasil({ jenis: 'galat', pesan: `${sebagian}${g.pesan} Tidak ada nilai yang ditimpa.` });
      return;
    }
    if (g.jenis === 'roster_berubah') await data.refetch();
    if (g.jenis === 'status') await status.refetch();
    setHasil({ jenis: 'galat', pesan: `${sebagian}${g.pesan}`, detik: g.detik, belumAda: g.jenis === 'belum_ada' });
  };

  const sesudahKirim = async (jam, pesanSebagian) => {
    const semua = jamIds.every((id) => jam.includes(id));
    setKecuali({});
    setBeda(null);
    setMode('ubah');
    onTersimpan(jam, semua);
    setHasil({ jenis: semua ? 'berhasil' : 'info', pesan: semua ? 'Absensi tersimpan.' : pesanSebagian });
  };

  const kirimPertama = () => jalankan(async () => {
    if (!peta.lengkap) {
      setHasil({ jenis: 'galat', pesan: 'Status H, I, S, dan TK belum lengkap. Hubungi admin sekolah.' });
      return;
    }
    const belum = ringkasan(murid, draf, peta).belum;
    if (belum > 0) {
      setHasil({ jenis: 'galat', pesan: `Masih ada ${belum} murid yang belum dipilih statusnya.` });
      return;
    }
    const entri = entriKirim(murid, draf, peta);
    if (entri.length === 0) {
      setHasil({ jenis: 'galat', pesan: 'Tidak ada murid yang dapat dikirim.' });
      return;
    }
    const { jam } = await kirimBaru({ api, jadwalId: blok.id, tanggal: data.data.tanggal, entri, jamIds, kecuali });
    setDraf({});
    await sesudahKirim(jam, 'Absensi tersimpan sebagian. Ada jam yang tidak ikut disimpan.');
  });

  // Sesudah 409: kirim per jam tanpa murid yang berbeda pada jam itu, lalu pilihan guru untuk murid yang berbeda tetap
  // sebagai perubahan yang belum disimpan. Menggantinya perlu ketukan "Simpan perubahan".
  const simpanSisanya = () => jalankan(async () => {
    const entri = entriKirim(murid, draf, peta);
    const adaSisa = jamIds.some((id) => saringEntri(kecuali, id, entri).length > 0);
    const { jam } = adaSisa
      ? await kirimBaru({ api, jadwalId: blok.id, tanggal: data.data.tanggal, entri, jamIds, kecuali })
      : { jam: [] };
    const harian = new Set((beda ?? []).filter((b) => b.harian).map((b) => String(b.id)));
    setDraf((lama) => Object.fromEntries(Object.entries(lama).filter(([id]) => !harian.has(id))));
    setKecuali({});
    setBeda(null);
    setMode('ubah');
    onTersimpan(jam.length ? jam : jamIds, false);
    setHasil({ jenis: 'info', pesan: 'Murid lain sudah tersimpan. Periksa murid yang berbeda, lalu simpan perubahan bila memang perlu diganti.' });
  });

  const simpanPerubahan = () => jalankan(async () => {
    const r = await simpanUbah({
      api, jamIds, tanggal: data.data.tanggal, murid, draf, peta, periksa: periksaRef.current,
    });
    if (r.jenis === 'dikoreksi') {
      periksaRef.current = false;
      klien.setQueryData(kunci, { ...data.data, murid: r.murid });
      const nama = r.murid.filter((m) => r.ids.includes(m.id)).map((m) => m.nama);
      setDraf((lama) => Object.fromEntries(Object.entries(lama).filter(([id]) => !r.ids.some((x) => String(x) === id))));
      setHasil({ jenis: 'info', pesan: `Sudah diubah di tempat lain: ${nama.join(', ')}. Periksa pilihan, lalu simpan lagi.` });
      return;
    }
    if (r.jenis === 'status_hilang') {
      setHasil({ jenis: 'galat', pesan: `Status ${r.belumAda.join(', ')} belum ada di master status. Hubungi admin sekolah.` });
      return;
    }
    if (r.jenis === 'kosong') {
      setHasil({ jenis: 'info', pesan: r.terkunci ? PESAN_TERKUNCI(r.terkunci) : 'Tidak ada perubahan untuk disimpan.' });
      return;
    }
    periksaRef.current = false;
    await data.refetch();
    setDraf({});
    setHasil({ jenis: 'berhasil', pesan: r.terkunci ? `Absensi tersimpan. ${PESAN_TERKUNCI(r.terkunci)}` : 'Absensi tersimpan.' });
    onTersimpan(null, false);
  });

  return {
    mode, data, status, peta, murid, jamIds, draf, siap, kotor, mengirim, hasil, beda,
    ditahan: Boolean(data.data?.ditahan),
    pilih, tulisCatatan, semuaHadir, kirimPertama, simpanSisanya, simpanPerubahan,
    batalkan: () => { if (!mengirimRef.current) { setDraf({}); setHasil(null); } },
  };
};

export default useAbsensiSesi;
