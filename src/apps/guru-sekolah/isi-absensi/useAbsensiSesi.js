// Keadaan absensi satu sesi: muat (roster untuk kiriman pertama, id-list sesudah tersimpan), pilihan guru (draf), dan
// simpan. Draf terpisah dari data server, sehingga kiriman yang gagal tidak menghilangkan isian. Data murid hanya di
// memori (gcTime 0), tidak disimpan di mana pun. Tolok ukur: tidak lebih ketat daripada aplikasi ponsel; yang ditahan hanya yang
// akan menimpa atau menghapus isian tanpa sepengetahuan guru.
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { rekamSesi } from '../../../utils/cacheSesi.js';
import {
  akanDiubah, belumLengkap, entriKirim, gabungDaftar, kecualikanBerbaris, kecualikanKonflik, muridRoster, petaStatus, pilihanMurid,
  rencanaUbah, ringkasan, saringEntri, saringJam, saringPengecualian, selisihServer, susunBeda, susunBlok, susunSisaBeda,
} from './aturanAbsensi.js';
import { alasanTanpaIsiBaru, jamBlok } from './aturanJam.js';
import {
  PESAN_BLOK_BERUBAH_TERSIMPAN, absensiTanpaAkses, pesanBlokDigantikan, pesanBlokSebagian, raguAkses, uraiGalat,
} from './galatIsi.js';
import { kirimBaru, muatBlok, muatDaftarJam, simpanUbah } from './kirimAbsensi.js';
import { alasanDigantikan, gantiDariDaftar, gantiDariMeta, teksGanti } from '../piket/keteranganGanti.js';

export const OPSI_DATA_SESI = Object.freeze({
  gcTime: 0,
  staleTime: Infinity,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  retry: (gagal, galat) => !(galat?.response?.status >= 400 && galat.response.status < 500) && gagal < 2,
});

const PETA_KOSONG = petaStatus([]);
const daftarNama = (nama = []) => (nama.length ? `: ${nama.join(', ')}` : '');
const PESAN_TERKUNCI = (n, nama) => `${n} isian murid terkunci absensi harian dan tidak diubah${daftarNama(nama)}.`;
const PESAN_SELISIH = 'Ada nilai yang sudah diubah di tempat lain, jadi belum ada yang dikirim. Periksa daftar yang berubah, '
  + 'lalu ketuk Ganti dan simpan untuk menggantinya, atau batalkan perubahan.';
const TANPA_KUNCI = () => '';
const ABSENSI_BACA = 'Absensi ini hanya dapat dilihat karena tidak berada di semester aktif yang masih terbuka.';

const DIAM = () => {};

const useAbsensiSesi = ({
  api, userId, blok, tanggal, modeAwal, onTersimpan, alasanKunci = TANPA_KUNCI, onRagu = DIAM, onBlokBerubah = DIAM,
  kunciGanti = '', onDigantikan = DIAM,
}) => {
  const klien = useQueryClient();
  // Guru asal pada blok sebagian jam digantikan: blok sudah dipersempit ke jam sah, dan kiriman tidak membawa `jadwal_ids`
  // blok (server menjawab 409 BLOK_BERUBAH bila memuat id seluruh blok).
  const blokSebagian = Boolean(blok.gantiSebagian);
  const [mode, setMode] = useState(modeAwal);
  const [draf, setDraf] = useState({});
  const [kecuali, setKecuali] = useState({});
  const [beda, setBeda] = useState(null);
  // Sesudah "Simpan murid lain" daftar beda tinggal sebagai keterangan, tanpa tombol kirim lagi.
  const [bedaSelesai, setBedaSelesai] = useState(false);
  const [selisih, setSelisih] = useState(null);
  const [hasil, setHasil] = useState(null);
  const [mengirim, setMengirim] = useState(false);
  // Jam kosong yang sedang dilengkapi menurut id-list, untuk server yang tidak mengirim keadaan per jam.
  const [jamLengkapi, setJamLengkapi] = useState(null);
  const [aksesHilang, setAksesHilang] = useState(false);
  // Satu jam yang dipilih guru pada blok lebih dari satu jam; null = seluruh blok (bawaan).
  const [jamPilih, setJamPilih] = useState(null);
  const mengirimRef = useRef(false);
  // Jam yang sudah diterima pada pengisian pertama (tidak dikirim ulang) dan yang ditolak bukan KBM.
  const terkirimRef = useRef(new Set());
  const ditolakRef = useRef(new Map());
  // Sasaran kiriman pertama: "Simpan murid lain" tidak boleh menulis ke jam di luarnya.
  const sasaranPertamaRef = useRef([]);

  const status = useQuery({
    ...OPSI_DATA_SESI,
    queryKey: ['guru-isi-status', userId],
    queryFn: () => api.status({ sesiMasihSama: rekamSesi() }).then(petaStatus),
    enabled: modeAwal !== null,
  });
  // Susunan jam blok ikut kunci: jadwal yang dimuat ulang dengan jam lain membaca ulang daftarnya.
  const kunci = ['guru-isi-absensi', userId, blok.id, tanggal, mode, String(blok.jadwal_ids), ...(jamLengkapi ?? [])];
  const data = useQuery({
    ...OPSI_DATA_SESI,
    queryKey: kunci,
    enabled: mode !== null,
    queryFn: async () => {
      const konfig = { sesiMasihSama: rekamSesi() };
      if (mode === 'ubah') {
        const daftar = await muatDaftarJam({ api, jamIds: blok.jadwal_ids, tanggal, konfig });
        const susunan = jamBlok(blok);
        const penggantian = gantiDariDaftar(blok.jadwal_ids, daftar, (id) => susunan?.find((j) => j.id === id)?.ke ?? blok.jadwal_ids.indexOf(id) + 1);
        return { murid: susunBlok(blok.jadwal_ids, daftar), jamIds: blok.jadwal_ids, tanggal, penggantian };
      }
      // Roster jam yang akan ditulis: status jam lain yang sudah berisi tidak ikut terpilih di jam kosong.
      const kosong = jamBlok(blok)?.find((j) => !j.absensi && j.bisaAbsensi)?.id ?? jamLengkapi?.[0];
      const isi = await api.roster(kosong ?? blok.id, tanggal, konfig);
      // Blok sebagian: himpunan jam dari roster, dipersempit ke jam sah yang dikenal layar.
      const idRoster = isi?.meta?.block_ids;
      const sahRoster = blokSebagian && Array.isArray(idRoster) ? idRoster.filter((id) => blok.jadwal_ids.includes(id)) : idRoster;
      return {
        murid: muridRoster(isi?.data),
        jamIds: sahRoster?.length ? sahRoster : [blok.id],
        tanggal: isi?.meta?.tanggal ?? tanggal,
        ditahan: Boolean(isi?.meta?.blocked_by_status),
        penggantian: gantiDariMeta(isi?.meta),
      };
    },
  });

  const peta = status.data ?? PETA_KOSONG;
  const muridBlok = data.data?.murid ?? [];
  const murid = mode === 'ubah' ? saringJam(muridBlok, jamPilih) : muridBlok;
  const jamIds = data.data?.jamIds ?? [];
  const siap = Boolean(data.data && status.data);
  const jam = jamBlok(blok);
  const keJam = (id) => jam?.find((j) => j.id === id)?.ke ?? ((blok.jadwal_ids?.indexOf(id) ?? -1) + 1 || jamIds.indexOf(id) + 1);
  // Jam yang boleh ditulis selagi mengisi: hanya yang dilengkapi, selain itu seluruh blok menurut roster.
  const jamBisaKirim = (mode === 'masuk' && jamLengkapi) || jamIds;
  const jamKirim = mode === 'masuk' && jamPilih ? [jamPilih] : jamBisaKirim;
  const tanpaIsiBaru = alasanTanpaIsiBaru(blok);
  // Sesi yang digantikan hanya dapat dilihat, menurut jadwal, daftar murid, atau penolakan server saat menulis.
  const alasanGanti = kunciGanti || alasanDigantikan(data.data?.penggantian, blok.jadwal_ids);
  const alasanBacaSaja = blok.dapat_ubah_absensi === false ? ABSENSI_BACA : '';
  const bacaSaja = alasanGanti || alasanBacaSaja || (mode === 'ubah' ? '' : tanpaIsiBaru);
  // Jam yang akan ditulis pada pengisian pertama.
  const kosongBlok = (jam ? jam.filter((j) => !j.absensi && j.bisaAbsensi).map((j) => j.id) : jamBisaKirim)
    .filter((id) => !terkirimRef.current.has(id));
  const sasaran = kosongBlok.filter((id) => !ditolakRef.current.has(id) && (!jamPilih || id === jamPilih));
  // Pilihan jam: yang masih dapat diisi pada pengisian pertama, atau yang sudah berisi saat mengubah.
  let pilihanJam = [];
  if (siap) pilihanJam = mode === 'masuk' ? kosongBlok : jamIds.filter((id) => muridBlok.some((m) => m.baris?.some((b) => b.jam === id)));
  let tertutupKarena = '';
  // Server tanpa keadaan per jam: sesudah semua sasaran ditolak, tidak ada lagi yang boleh dikirim.
  if (mode === 'masuk' && siap && (jam || ditolakRef.current.size > 0) && sasaran.length === 0) {
    tertutupKarena = jamPilih ? `Jam ke ${keJam(jamPilih)} tidak dapat diisi dari web. Pilih jam lain.` : 'Tidak ada jam pada blok ini yang dapat diisi dari web.';
  }

  const labelTersimpan = (m) => pilihanMurid(m, {}, peta);
  const kotor = siap && (mode === 'ubah'
    ? rencanaUbah(murid, draf, peta).entries.length > 0
    : murid.some((m) => {
      const d = draf[m.id];
      if (!d) return false;
      // Label sama dengan id berbeda (Terlambat diganti Hadir) tetap isian yang belum dikirim.
      const beda = d.label !== undefined && (d.label !== labelTersimpan(m) || Boolean(d.label && String(peta.id[d.label]) !== String(m.statusId)));
      return beda || (d.catatan !== undefined && d.catatan.trim() !== m.catatan.trim());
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
    setDraf((lama) => Object.fromEntries(murid.filter((m) => !m.terkunci).map((m) => [m.id, { ...lama[m.id], label: kosongkan ? null : 'H' }])));
  };

  const bersihkan = () => {
    setDraf({});
    setKecuali({});
    setBeda(null);
    setSelisih(null);
  };
  const muatKini = (baru) => klien.setQueryData(kunci, { ...data.data, murid: baru });
  // Sesi digantikan: isian yang belum terkirim dibuang supaya yang tampil hanya nilai tersimpan, lalu daftar dibaca ulang.
  const muatUlangDigantikan = async (lewatiMuat = false) => {
    bersihkan();
    setJamPilih(null);
    if (!lewatiMuat && mode !== null) await data.refetch();
  };
  // 409 BLOK_BERUBAH karena sebagian jam digantikan: jadwal yang dimuat ulang menjadikan sesi hanya baca. Isian yang belum
  // tersimpan dibuang lewat jalur yang sama dengan SESI_DIGANTIKAN, dan pesannya tidak lagi mengajak menyimpan.
  const adaIsian = Object.keys(draf).length > 0 || Object.keys(kecuali).length > 0 || Boolean(beda) || Boolean(selisih);
  const blokBerubahHasil = Boolean(hasil?.blokBerubah);
  // Pada putaran kirim yang ditolak 409, server sudah menerima sebagian jam (kirim per jam): pesan tidak boleh menyatakan
  // bahwa tidak ada yang disimpan.
  const tersimpanHasil = Boolean(hasil?.tersimpan);
  // Daftar dibaca ulang paling banyak satu kali oleh efek ini, apa pun urutan jadwal dan jawaban 409 tiba.
  const dimuatEfekRef = useRef(false);
  useEffect(() => {
    if (!alasanGanti) { dimuatEfekRef.current = false; return; }
    if (adaIsian) {
      muatUlangDigantikan(dimuatEfekRef.current);
      dimuatEfekRef.current = true;
    }
    if (blokBerubahHasil) setHasil({ jenis: 'galat', pesan: pesanBlokDigantikan('absensi', tersimpanHasil) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alasanGanti, adaIsian, blokBerubahHasil]);
  // Blok sebagian: 409 BLOK_BERUBAH atau SESI_DIGANTIKAN, dan sesudah jadwal dimuat ulang masih ada jam sah (bukan lagi
  // terkunci). Isian yang belum tersimpan dibuang dan pesannya netral; kiriman berikutnya baru dan tanpa `jadwal_ids` blok.
  // Efek menunggu sampai jadwal benar-benar berubah dari potret saat kirim (`sahKirim`): 409 dari layar yang sudah berupa blok
  // sebagian tidak boleh memicunya sebelum jadwal baru tiba.
  const perubahanBlok = Boolean(hasil?.blokBerubah || hasil?.digantikan);
  const sahKini = String(blok.jadwal_ids);
  useEffect(() => {
    if (!blokSebagian || !perubahanBlok || alasanGanti || hasil?.sahKirim === sahKini) return;
    bersihkan();
    setJamPilih(null);
    // Tidak ada lagi jam sah yang dapat diisi: pesan tidak menjanjikan formulir.
    // Tidak bergantung pada `siap`: data roster sedang dimuat ulang pada saat ini.
    const formulir = !(mode === 'masuk' && (jam || ditolakRef.current.size > 0) && sasaran.length === 0);
    setHasil({ jenis: 'galat', pesan: pesanBlokSebagian('absensi', { tersimpan: tersimpanHasil, formulir }) });
    // Nilai lain dibaca saat efek berjalan; perubahannya sendiri tidak boleh mengulang pesan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blokSebagian, perubahanBlok, alasanGanti, sahKini]);
  const pesanTersimpan = () => (jamPilih ? `Absensi jam ke ${keJam(jamPilih)} tersimpan.` : 'Absensi tersimpan.');
  const galatKirim = (pesan, lain) => setHasil({ jenis: 'galat', pesan, ...lain });
  const catatJam = (diterima, ditolak) => {
    diterima.forEach((id) => terkirimRef.current.add(id));
    ditolak.forEach((g) => ditolakRef.current.set(g.jam, uraiGalat(g).pesan));
  };
  const jamTidakTersimpan = () => jamKirim
    .filter((id) => !terkirimRef.current.has(id) && !jam?.find((j) => j.id === id)?.absensi)
    .map((id) => `Jam ke ${keJam(id)} tidak disimpan${ditolakRef.current.has(id) ? `: ${ditolakRef.current.get(id)}` : '.'}`)
    .join(' ');

  /** Satu kiriman sekaligus, juga bila tombol diketuk dua kali sebelum layar digambar ulang. */
  const jalankan = async (tugas) => {
    if (mengirimRef.current) return;
    mengirimRef.current = true;
    setMengirim(true);
    setHasil(null);
    // Generasi sesi direkam di awal: sesudah akun berganti tidak ada permintaan lagi dan hasilnya diabaikan.
    const masihSah = rekamSesi();
    const konfig = { sesiMasihSama: masihSah };
    // Susunan jam sah dipotret saat permintaan tulis dimulai: 409 yang tiba sesudah jadwal berubah dibandingkan dengan
    // susunan ini, bukan dengan susunan jadwal terbaru.
    const sahKirim = String(blok.jadwal_ids);
    try {
      const kunciTulis = alasanKunci() || bacaSaja;
      if (kunciTulis) galatKirim(kunciTulis);
      else await tugas(konfig, masihSah, sahKirim);
    } catch (galat) {
      if (masihSah()) await tangani(galat, konfig, sahKirim);
    } finally {
      mengirimRef.current = false;
      setMengirim(false);
    }
  };

  /** Sisa sesudah 409 menurut daftar terbaru: jam sasaran, murid yang belum dipilih, dan apakah ada yang masih dikirim. */
  const susunSisa = (daftar, kecualiLama) => {
    const kini = gabungDaftar(muridBlok, daftar);
    const kecualiKini = saringPengecualian(kecualiLama, jamKirim, daftar);
    const entri = entriKirim(kini, draf, peta);
    // Sisa dihitung per murid dan jam: sasaran yang baru sebagian berbaris tetap dilengkapi.
    const tujuan = jamKirim.filter((id) => {
      const j = jam?.find((x) => x.id === id);
      return sasaranPertamaRef.current.includes(id) && !ditolakRef.current.has(id) && (!j || j.absensi || j.bisaAbsensi);
    });
    const daftarTujuan = tujuan.map((id) => daftar[jamKirim.indexOf(id)]);
    const belum = belumLengkap({ murid: kini, entri, jamIds: tujuan, daftar: daftarTujuan, kecuali: kecualiKini });
    const lewati = kecualikanBerbaris(kecualiKini, tujuan, daftarTujuan);
    const adaSisa = tujuan.some((id) => saringEntri(lewati, id, entri).length > 0);
    return { kini, kecualiKini, entri, tujuan, daftarTujuan, belum, lewati, adaSisa };
  };

  /**
   * Menutup pengisian pertama sesudah 409. Tidak ada isian yang dibawa: baris menampilkan nilai tersimpan, dan yang
   * berbeda tetap terdaftar supaya penggantian hanya terjadi lewat pilihan baru. Hasilnya kalimat tentang daftar itu.
   */
  const tutupSisa = (s, bedaLama, jamTertulis = []) => {
    const sisa = susunSisaBeda({ kecuali: s.kecualiKini, beda: bedaLama, jamIds: s.tujuan, daftar: s.daftarTujuan, murid: s.kini, draf, peta, keJam });
    setDraf({});
    setKecuali({});
    setBeda(sisa.length ? sisa : null);
    setBedaSelesai(true);
    setJamLengkapi(null);
    setMode('ubah');
    setJamPilih(null);
    onTersimpan(jamTertulis.length ? jamTertulis : s.tujuan, false, ...(jamPilih ? [jamPilih] : []));
    return sisa.length ? ' Murid yang berbeda tidak diubah; pilih lagi pada barisnya bila memang perlu diganti.' : '';
  };

  const tangani = async (galat, konfig, sahKirim = String(blok.jadwal_ids)) => {
    const g = uraiGalat(galat);
    const diterima = galat?.tersimpan ?? [];
    catatJam(diterima, galat?.ditolak ?? []);
    if (diterima.length) onTersimpan(diterima, false);
    if (absensiTanpaAkses(galat)) { setAksesHilang(true); return; }
    const ragu = raguAkses(galat);
    if (ragu) onRagu();
    let sebagian = diterima.length ? `Jam ke ${diterima.map(keJam).join(', ')} sudah tersimpan. ` : '';
    if (galat?.sebagian) sebagian = 'Sebagian jam sudah tersimpan. ';
    if (g.jenis === 'digantikan') {
      onDigantikan(g.pesan, sahKirim);
      onBlokBerubah();
      await muatUlangDigantikan();
      galatKirim(`${sebagian}${g.pesan}`, { digantikan: true, tersimpan: diterima.length > 0 || Boolean(galat?.sebagian), sahKirim });
      return;
    }
    if (mode === 'ubah' && (ragu || g.jenis === 'usang' || galat?.sebagian || galat?.response?.data?.summary?.locked)) {
      try {
        const kini = await muatBlok({ api, jamIds, tanggal: data.data.tanggal, konfig });
        const berubah = selisihServer(murid, saringJam(kini, jamPilih), draf, peta, keJam);
        muatKini(kini);
        setSelisih(berubah.length ? berubah : null);
      } catch (e) {
        // Pesan galat tetap tampil; simpan berikutnya membaca ulang.
        if (absensiTanpaAkses(e)) setAksesHilang(true);
      }
    }
    if (g.jenis === 'berbeda') {
      const gabung = kecualikanKonflik(kecuali, g.konflik);
      setKecuali(gabung);
      // Nilai tersimpan dibaca per jam untuk ditampilkan. Gagal membacanya tidak membuka jalan menimpa.
      let daftar = null;
      try {
        daftar = await muatDaftarJam({ api, jamIds: jamKirim, tanggal: data.data.tanggal, konfig });
      } catch (e) {
        // Daftar beda tetap menyebut murid, tanpa nilai tersimpan.
        if (absensiTanpaAkses(e)) { setAksesHilang(true); return; }
      }
      const daftarBeda = susunBeda({ konflik: g.konflik, jamIds: jamKirim, daftar: daftar ?? [], murid, draf, peta, keJam });
      const s = daftar && susunSisa(daftar, gabung);
      // Tidak ada yang bisa dikirim: "Simpan murid lain" tidak ditawarkan, layar langsung menampilkan yang tersimpan.
      if (s && !s.adaSisa && s.belum.length === 0 && konfig.sesiMasihSama()) {
        muatKini(s.kini);
        const lanjut = tutupSisa(s, daftarBeda);
        const kurang = galat?.ditolak?.length ? ` ${jamTidakTersimpan()}` : '';
        setHasil({ jenis: 'info', pesan: `${sebagian}${g.pesan} Tidak ada nilai yang ditimpa. Tidak ada murid lain yang perlu dikirim.${lanjut}${kurang}` });
        return;
      }
      setBedaSelesai(false);
      setBeda(daftarBeda);
      galatKirim(`${sebagian}${g.pesan} Tidak ada nilai yang ditimpa.`);
      return;
    }
    if (g.jenis === 'blok_berubah') onBlokBerubah();
    if (g.jenis === 'roster_berubah' || g.jenis === 'blok_berubah') await data.refetch();
    if (g.jenis === 'status') await status.refetch();
    const jamGalat = galat?.jam ? `Jam ke ${keJam(galat.jam)}: ` : '';
    const tersimpan = diterima.length > 0 || Boolean(galat?.sebagian);
    const pesan = g.jenis === 'blok_berubah' && tersimpan ? PESAN_BLOK_BERUBAH_TERSIMPAN : g.pesan;
    galatKirim(`${sebagian}${jamGalat}${pesan}`, {
      detik: g.detik, belumAda: g.jenis === 'belum_ada', blokBerubah: g.jenis === 'blok_berubah', tersimpan, sahKirim,
    });
  };

  const kirimPertama = () => jalankan(async (konfig, masihSah) => {
    if (tertutupKarena) { galatKirim(tertutupKarena); return; }
    if (!peta.lengkap) { galatKirim('Status H, I, S, dan TK belum lengkap. Hubungi admin sekolah.'); return; }
    const belum = ringkasan(murid, draf, peta).belum;
    if (belum > 0) { galatKirim(`Masih ada ${belum} murid yang belum dipilih statusnya.`); return; }
    const entri = entriKirim(murid, draf, peta);
    if (entri.length === 0) { galatKirim('Tidak ada murid yang dapat dikirim.'); return; }
    sasaranPertamaRef.current = sasaran;
    const r = await kirimBaru({
      api, jadwalId: blok.id, tanggal: data.data.tanggal, entri, jamIds: sasaran, kecuali, konfig,
      jadwalIds: blokSebagian ? null : jamIds.filter((id) => blok.jadwal_ids?.includes(id)),
      // Kiriman blok hanya bila sasarannya memang blok jam pertama; selain itu per jam.
      utuh: !jamPilih && sasaran.includes(blok.id) && sasaran.length === jamIds.length,
    });
    if (!masihSah()) return;
    catatJam(r.jam, r.ditolak);
    const kurang = jamTidakTersimpan();
    bersihkan();
    setJamLengkapi(null);
    setMode('ubah');
    setJamPilih(null);
    onTersimpan(r.jam, !kurang, ...(jamPilih ? [jamPilih] : []));
    setHasil(kurang ? { jenis: 'info', pesan: `Absensi tersimpan sebagian. ${kurang}` } : { jenis: 'berhasil', pesan: pesanTersimpan() });
  });

  // Sesudah 409: daftar dimuat ulang, diperiksa lengkap per jam, lalu dikirim per jam tanpa murid yang berbeda pada jam
  // itu. Pilihan guru untuk murid yang berbeda tetap sebagai perubahan yang belum disimpan.
  const simpanSisanya = () => jalankan(async (konfig, masihSah) => {
    let daftar;
    try {
      daftar = await muatDaftarJam({ api, jamIds: jamKirim, tanggal: data.data.tanggal, konfig });
    } catch (galat) {
      if (!masihSah()) return;
      if (absensiTanpaAkses(galat)) { setAksesHilang(true); return; }
      const g = uraiGalat(galat);
      galatKirim(`Daftar murid belum bisa dimuat ulang, jadi tidak ada yang dikirim. ${g.pesan}`, { detik: g.detik });
      return;
    }
    if (!masihSah()) return;
    const s = susunSisa(daftar, kecuali);
    muatKini(s.kini);
    setKecuali(s.kecualiKini);
    if (s.belum.length) {
      galatKirim(`Masih ada ${s.belum.length} murid yang belum dipilih statusnya: ${s.belum.map((m) => m.nama).join(', ')}. Belum ada yang dikirim.`);
      return;
    }
    const r = s.adaSisa
      ? await kirimBaru({ api, jadwalId: blok.id, tanggal: data.data.tanggal, entri: s.entri, jamIds: s.tujuan, kecuali: s.lewati, utuh: false, konfig })
      : { jam: [], ditolak: [] };
    if (!masihSah()) return;
    catatJam(r.jam, r.ditolak);
    const lanjut = tutupSisa(s, beda, r.jam);
    const kurang = r.ditolak.length ? ` ${jamTidakTersimpan()}` : '';
    const awal = r.jam.length ? 'Murid lain sudah tersimpan.' : 'Tidak ada murid lain yang perlu dikirim.';
    setHasil({ jenis: 'info', pesan: `${awal}${lanjut}${kurang}` });
  });

  const simpanPerubahan = () => jalankan(async (konfig, masihSah, sahKirim) => {
    const r = await simpanUbah({ api, jamIds, jam: jamPilih, tanggal: data.data.tanggal, murid, draf, peta, keJam, konfig });
    if (!masihSah()) return;
    if (r.jenis === 'digantikan') {
      onDigantikan(teksGanti(r.penggantian, blok.jadwal_ids), sahKirim);
      onBlokBerubah();
      await muatUlangDigantikan();
      galatKirim('Sesi ini sudah digantikan oleh guru lain, jadi tidak ada yang dikirim.', { digantikan: true, sahKirim });
      return;
    }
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
      setHasil({ jenis: 'info', pesan: r.terkunci ? PESAN_TERKUNCI(r.terkunci, r.namaTerkunci) : 'Tidak ada perubahan untuk disimpan.' });
      return;
    }
    // Kiriman diterima dan muat ulang adalah dua hal: gagal memuat ulang tidak dinyatakan sama dengan berhasil penuh.
    const muatUlang = await data.refetch();
    if (!masihSah()) return;
    if (muatUlang?.isError && absensiTanpaAkses(muatUlang.error)) { setAksesHilang(true); return; }
    setBeda(null);
    const terkunci = r.terkunci ? ` ${PESAN_TERKUNCI(r.terkunci, r.namaTerkunci)}` : '';
    if (r.ditolak) galatKirim(`Absensi tersimpan sebagian: ${r.ditolak} isian ditolak server dan belum tersimpan${daftarNama(r.namaDitolak)}.${terkunci}`);
    else if (muatUlang?.isError) {
      setHasil({ jenis: 'info', pesan: `Perubahan terkirim ke server, tetapi daftar belum bisa dimuat ulang.${terkunci}` });
    } else {
      setDraf({});
      setHasil({ jenis: 'berhasil', pesan: `${pesanTersimpan()}${terkunci}` });
    }
    onTersimpan(null, false);
  });

  return {
    mode, data, status, peta, murid, muridBlok, jamPilih, pilihanJam, jamIds, draf, siap, kotor, mengirim, hasil, beda, bedaSelesai, selisih, bacaSaja, alasanBacaSaja, tertutupKarena,
    jam, sasaran, keJam, tanpaIsiBaru: Boolean(tanpaIsiBaru || alasanGanti), riwayat: Boolean(blok.riwayat), melengkapi: Boolean(jamLengkapi),
    alasanGanti, digantikan: Boolean(alasanGanti), penggantian: data.data?.penggantian ?? null,
    akanBerubah: mode === 'ubah' && siap ? akanDiubah(murid, draf, peta, keJam) : [],
    aksesHilang: aksesHilang || absensiTanpaAkses(data.error),
    ditahan: Boolean(data.data?.ditahan),
    pilih, tulisCatatan, semuaHadir, kirimPertama, simpanSisanya, simpanPerubahan, muatUlangDigantikan,
    batalkan: () => { if (!mengirimRef.current) { setDraf({}); setSelisih(null); if (bedaSelesai) setBeda(null); setHasil(null); } },
    /** Berganti jam membuang draf, jadi ditolak selama ada isian belum dikirim. */
    gantiJam: (id) => {
      if (mengirimRef.current || kotor || id === jamPilih) return;
      bersihkan();
      setHasil(null);
      setJamPilih(id);
    },
    /** Berpindah antara melengkapi jam kosong dan mengubah yang tersimpan; ditolak selama ada isian belum dikirim. */
    gantiMode: (baru, kosong = []) => {
      if (mengirimRef.current || kotor) return;
      bersihkan();
      setHasil(null);
      setJamPilih(null);
      setJamLengkapi(baru === 'masuk' && !jam ? kosong : null);
      setMode(baru);
    },
  };
};

export default useAbsensiSesi;
