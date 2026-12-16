// Keadaan absensi satu sesi: muat (roster untuk kiriman pertama, id-list sesudah tersimpan), pilihan guru (draf), dan
// simpan. Draf terpisah dari data server, sehingga kiriman yang gagal tidak menghilangkan isian. Data murid hanya di
// memori (gcTime 0), tidak disimpan di mana pun. Aturan: lebih baik menolak dengan keterangan daripada menulis yang
// belum pasti; yang tidak disentuh guru tidak ditimpa.
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  belumLengkap, entriKirim, gabungDaftar, kecualikanKonflik, muridRoster, petaStatus, pilihanMurid, rencanaUbah, ringkasan,
  saringEntri, saringPengecualian, selisihServer, susunBeda,
} from './aturanAbsensi.js';
import { alasanBacaSaja, jamBlok } from './aturanJam.js';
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
const PESAN_PER_JAM = 'Absensi blok ini tidak dapat dilengkapi dari web karena keadaan tiap jam belum tersedia dari server. '
  + 'Lengkapi lewat aplikasi ponsel.';
const PESAN_SELISIH = 'Ada nilai yang sudah diubah di tempat lain, jadi belum ada yang dikirim. Periksa daftar yang berubah, '
  + 'lalu ketuk Ganti dan simpan untuk menggantinya, atau batalkan perubahan.';
const TANPA_KUNCI = () => '';

const useAbsensiSesi = ({ api, userId, blok, tanggal, modeAwal, onTersimpan, alasanKunci = TANPA_KUNCI }) => {
  const klien = useQueryClient();
  const [mode, setMode] = useState(modeAwal);
  const [draf, setDraf] = useState({});
  const [kecuali, setKecuali] = useState({});
  const [beda, setBeda] = useState(null);
  const [selisih, setSelisih] = useState(null);
  const [hasil, setHasil] = useState(null);
  const [mengirim, setMengirim] = useState(false);
  const mengirimRef = useRef(false);
  // Jam yang sudah diterima pada pengisian pertama (tidak dikirim ulang) dan yang ditolak bukan KBM.
  const terkirimRef = useRef(new Set());
  const ditolakRef = useRef(new Map());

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
  const jam = jamBlok(blok);
  const keJam = (id) => jam?.find((j) => j.id === id)?.ke ?? jamIds.indexOf(id) + 1;
  const bacaSaja = alasanBacaSaja(blok);
  // Jam yang akan ditulis pada pengisian pertama.
  const sasaran = (jam ? jam.filter((j) => !j.absensi && j.bisa).map((j) => j.id) : jamIds)
    .filter((id) => !terkirimRef.current.has(id) && !ditolakRef.current.has(id));
  let tertutupKarena = '';
  if (mode === 'masuk' && siap) {
    if (jam && sasaran.length === 0) tertutupKarena = 'Tidak ada jam pada blok ini yang dapat diisi dari web.';
    else if (!jam && jamIds.length > 1 && blok.keadaan === 'terlewat_boleh_dilengkapi') tertutupKarena = PESAN_PER_JAM;
  }

  const labelTersimpan = (m) => pilihanMurid(m, {}, peta);
  const kotor = siap && (mode === 'ubah'
    ? rencanaUbah(murid, draf, peta).entries.length > 0
    : murid.some((m) => {
      const d = draf[m.id];
      if (!d) return false;
      return (d.label !== undefined && d.label !== labelTersimpan(m)) || (d.catatan !== undefined && d.catatan.trim() !== m.catatan.trim());
    }));

  const terkunciUbah = () => mengirimRef.current || Boolean(bacaSaja);
  const ubahDraf = (id, perubahan) => {
    if (terkunciUbah()) return;
    setHasil(null);
    setDraf((lama) => {
      const baru = { ...lama[id], ...perubahan };
      Object.keys(baru).forEach((k) => { if (baru[k] === undefined) delete baru[k]; });
      return { ...lama, [id]: baru };
    });
  };
  // Tombol yang tampil terpilih hanya karena nama sejenis (Terlambat) atau nilai jam pertama: ketukan berarti memilih, bukan melepas.
  const tampilBelumPasti = (m, label) => draf[m.id]?.label === undefined && m.statusId != null
    && (m.berbedaAntarJam || String(m.statusId) !== String(peta.id[label]));
  const pilih = (m, label) => ubahDraf(m.id, {
    label: pilihanMurid(m, draf, peta) === label && !tampilBelumPasti(m, label) ? null : label,
  });
  // Catatan yang kembali seperti yang tampil berarti tidak disentuh: catatan jam lain yang berbeda tidak ikut diganti.
  const tulisCatatan = (m, catatan) => ubahDraf(m.id, { catatan: catatan === (m.catatan ?? '') ? undefined : catatan });
  const semuaHadir = (kosongkan) => {
    if (terkunciUbah()) return;
    setHasil(null);
    setDraf((lama) => Object.fromEntries(murid.map((m) => [m.id, { ...lama[m.id], label: kosongkan ? null : 'H' }])));
  };

  const bersihkan = () => {
    setDraf({});
    setKecuali({});
    setBeda(null);
    setSelisih(null);
  };
  const muatKini = (baru) => klien.setQueryData(kunci, { ...data.data, murid: baru });
  const galatKirim = (pesan, lain) => setHasil({ jenis: 'galat', pesan, ...lain });
  const catatJam = (diterima, ditolak) => {
    diterima.forEach((id) => terkirimRef.current.add(id));
    ditolak.forEach((g) => ditolakRef.current.set(g.jam, uraiGalat(g).pesan));
  };
  const jamTidakTersimpan = () => jamIds
    .filter((id) => !terkirimRef.current.has(id) && !jam?.find((j) => j.id === id)?.absensi)
    .map((id) => `Jam ke ${keJam(id)} tidak disimpan${ditolakRef.current.has(id) ? `: ${ditolakRef.current.get(id)}` : '.'}`)
    .join(' ');

  /** Satu kiriman sekaligus, juga bila tombol diketuk dua kali sebelum layar digambar ulang. */
  const jalankan = async (tugas) => {
    if (mengirimRef.current) return;
    mengirimRef.current = true;
    setMengirim(true);
    setHasil(null);
    try {
      const kunciTulis = alasanKunci() || bacaSaja;
      if (kunciTulis) galatKirim(kunciTulis);
      else await tugas();
    } catch (galat) {
      await tangani(galat);
    } finally {
      mengirimRef.current = false;
      setMengirim(false);
    }
  };

  const tangani = async (galat) => {
    const g = uraiGalat(galat);
    const diterima = galat?.tersimpan ?? [];
    catatJam(diterima, galat?.ditolak ?? []);
    if (diterima.length) onTersimpan(diterima, false);
    let sebagian = diterima.length ? `Jam ke ${diterima.map(keJam).join(', ')} sudah tersimpan. ` : '';
    if (galat?.sebagian) sebagian = 'Sebagian jam sudah tersimpan. ';
    if (mode === 'ubah' && (g.jenis === 'usang' || galat?.sebagian || galat?.response?.data?.summary?.locked)) {
      try {
        const kini = await muatBlok({ api, jamIds, tanggal: data.data.tanggal });
        const berubah = selisihServer(murid, kini, draf, peta, keJam);
        muatKini(kini);
        setSelisih(berubah.length ? berubah : null);
      } catch { /* pesan galat tetap tampil; simpan berikutnya membaca ulang */ }
    }
    if (g.jenis === 'berbeda') {
      const gabung = kecualikanKonflik(kecuali, g.konflik);
      setKecuali(gabung);
      // Nilai tersimpan dibaca per jam untuk ditampilkan. Gagal membacanya tidak membuka jalan menimpa.
      let daftar = [];
      try {
        daftar = await muatDaftarJam({ api, jamIds, tanggal: data.data.tanggal });
      } catch { /* daftar beda tetap menyebut murid, tanpa nilai tersimpan */ }
      setBeda(susunBeda({ konflik: g.konflik, jamIds, daftar, murid, draf, peta, keJam }));
      galatKirim(`${sebagian}${g.pesan} Tidak ada nilai yang ditimpa.`);
      return;
    }
    if (g.jenis === 'roster_berubah') await data.refetch();
    if (g.jenis === 'status') await status.refetch();
    const jamGalat = galat?.jam ? `Jam ke ${keJam(galat.jam)}: ` : '';
    galatKirim(`${sebagian}${jamGalat}${g.pesan}`, { detik: g.detik, belumAda: g.jenis === 'belum_ada' });
  };

  const kirimPertama = () => jalankan(async () => {
    if (tertutupKarena) { galatKirim(tertutupKarena); return; }
    if (!peta.lengkap) { galatKirim('Status H, I, S, dan TK belum lengkap. Hubungi admin sekolah.'); return; }
    const belum = ringkasan(murid, draf, peta).belum;
    if (belum > 0) { galatKirim(`Masih ada ${belum} murid yang belum dipilih statusnya.`); return; }
    const entri = entriKirim(murid, draf, peta);
    if (entri.length === 0) { galatKirim('Tidak ada murid yang dapat dikirim.'); return; }
    const r = await kirimBaru({
      api, jadwalId: blok.id, tanggal: data.data.tanggal, entri, jamIds: sasaran, kecuali, utuh: sasaran.length === jamIds.length,
    });
    catatJam(r.jam, r.ditolak);
    const kurang = jamTidakTersimpan();
    bersihkan();
    setMode('ubah');
    onTersimpan(r.jam, !kurang);
    setHasil(kurang ? { jenis: 'info', pesan: `Absensi tersimpan sebagian. ${kurang}` } : { jenis: 'berhasil', pesan: 'Absensi tersimpan.' });
  });

  // Sesudah 409: daftar dimuat ulang, diperiksa lengkap per jam, lalu dikirim per jam tanpa murid yang berbeda pada jam
  // itu. Pilihan guru untuk murid yang berbeda tetap sebagai perubahan yang belum disimpan.
  const simpanSisanya = () => jalankan(async () => {
    let daftar;
    try {
      daftar = await muatDaftarJam({ api, jamIds, tanggal: data.data.tanggal });
    } catch (galat) {
      const g = uraiGalat(galat);
      galatKirim(`Daftar murid belum bisa dimuat ulang, jadi tidak ada yang dikirim. ${g.pesan}`, { detik: g.detik });
      return;
    }
    const kini = gabungDaftar(murid, daftar);
    const kecualiKini = saringPengecualian(kecuali, jamIds, daftar);
    muatKini(kini);
    setKecuali(kecualiKini);
    const entri = entriKirim(kini, draf, peta);
    const belum = belumLengkap({
      murid: kini, entri, jamIds: sasaran, daftar: sasaran.map((id) => daftar[jamIds.indexOf(id)]), kecuali: kecualiKini,
    });
    if (belum.length) {
      galatKirim(`Masih ada ${belum.length} murid yang belum dipilih statusnya: ${belum.map((m) => m.nama).join(', ')}. Belum ada yang dikirim.`);
      return;
    }
    const adaSisa = sasaran.some((id) => saringEntri(kecualiKini, id, entri).length > 0);
    const r = adaSisa
      ? await kirimBaru({ api, jadwalId: blok.id, tanggal: data.data.tanggal, entri, jamIds: sasaran, kecuali: kecualiKini, utuh: false })
      : { jam: [], ditolak: [] };
    catatJam(r.jam, r.ditolak);
    const harian = new Set((beda ?? []).filter((b) => b.harian).map((b) => String(b.id)));
    setDraf((lama) => Object.fromEntries(Object.entries(lama).filter(([id]) => !harian.has(id))));
    setKecuali({});
    setBeda(null);
    setMode('ubah');
    onTersimpan(r.jam.length ? r.jam : jamIds, false);
    const kurang = r.ditolak.length ? ` ${jamTidakTersimpan()}` : '';
    setHasil({ jenis: 'info', pesan: `Murid lain sudah tersimpan. Periksa murid yang berbeda, lalu simpan perubahan bila memang perlu diganti.${kurang}` });
  });

  const simpanPerubahan = () => jalankan(async () => {
    const r = await simpanUbah({ api, jamIds, tanggal: data.data.tanggal, murid, draf, peta, keJam });
    if (r.jenis === 'selisih') {
      muatKini(r.murid);
      setSelisih(r.selisih);
      setHasil({ jenis: 'info', pesan: PESAN_SELISIH });
      return;
    }
    if (r.jenis === 'status_hilang') {
      galatKirim(`Status ${r.belumAda.join(', ')} belum ada di master status. Hubungi admin sekolah.`);
      return;
    }
    setSelisih(null);
    if (r.jenis === 'kosong') {
      muatKini(r.murid);
      setDraf({});
      setHasil({ jenis: 'info', pesan: r.terkunci ? PESAN_TERKUNCI(r.terkunci) : 'Tidak ada perubahan untuk disimpan.' });
      return;
    }
    // Kiriman diterima dan muat ulang adalah dua hal: gagal memuat ulang tidak dinyatakan sama dengan berhasil penuh.
    const muatUlang = await data.refetch();
    const terkunci = r.terkunci ? ` ${PESAN_TERKUNCI(r.terkunci)}` : '';
    if (r.ditolak) galatKirim(`Absensi tersimpan sebagian: ${r.ditolak} isian ditolak server dan belum tersimpan.${terkunci}`);
    else if (muatUlang?.isError) {
      setHasil({ jenis: 'info', pesan: `Perubahan terkirim ke server, tetapi daftar belum bisa dimuat ulang.${terkunci}` });
    } else {
      setDraf({});
      setHasil({ jenis: 'berhasil', pesan: `Absensi tersimpan.${terkunci}` });
    }
    onTersimpan(null, false);
  });

  return {
    mode, data, status, peta, murid, jamIds, draf, siap, kotor, mengirim, hasil, beda, selisih, bacaSaja, tertutupKarena,
    jam, sasaran, keJam,
    ditahan: Boolean(data.data?.ditahan),
    pilih, tulisCatatan, semuaHadir, kirimPertama, simpanSisanya, simpanPerubahan,
    batalkan: () => { if (!mengirimRef.current) { setDraf({}); setSelisih(null); setHasil(null); } },
    /** Berpindah antara melengkapi jam kosong dan mengubah yang tersimpan; ditolak selama ada isian belum dikirim. */
    gantiMode: (baru) => {
      if (mengirimRef.current || kotor) return;
      bersihkan();
      setHasil(null);
      setMode(baru);
    },
  };
};

export default useAbsensiSesi;
