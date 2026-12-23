// Susunannya sama dengan halaman Agenda Akademik admin sekolah. Tiga tampilan atas data yang sama: Bulan (kalender),
// Tahun (12 kartu bulan), dan Tabel; tambah dan ubah hanya lewat dialog yang sama di ketiganya. Data hanya
// `ambilLiburNasional`, satu panggilan per tahun.
import {
  useCallback, useEffect, useMemo, useRef, useState,
} from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Typography } from '@mui/material';
import { IconPlus } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import Alerts from 'src/components/alerts/Alerts';
import AddButton from 'src/components/button-group/AddButton';
import SearchButton from 'src/components/button-group/SearchButton';
import DialogKonfirmasi from 'src/components/dialog/DialogKonfirmasi';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import axiosInstance from 'src/utils/axiosInstance';
import useSimpanTerkunci from 'src/apps/agenda-akademik/useSimpanTerkunci';
import {
  PESAN_MUAT_GAGAL, ambilLiburNasional, kirimLibur, kunciLiburNasional, ulangiMuat,
} from 'src/apps/agenda-akademik/apiAgendaAkademik';
import {
  formatTanggal, geserBulan, hariIniDiZona, labelBulan, ringkasDampak,
} from 'src/apps/agenda-akademik/aturanAgenda';
import {
  ZONA_LIBUR, batasTahun, namaLiburTampil, peringatanTanggal,
} from 'src/apps/agenda-akademik/aturanLiburNasional';
import { URL_LIBUR_NASIONAL, namaKunciLibur } from 'src/apps/agenda-akademik/rute';
import LiburTable from 'src/apps/super-admin/libur-nasional/LiburTable';
import DialogLibur from 'src/apps/super-admin/libur-nasional/Kalender/DialogLibur';
import KalenderLibur from 'src/apps/super-admin/libur-nasional/Kalender/KalenderLibur';
import {
  BUTIR_LEGENDA_LIBUR, KUNCI_TAMPILAN_LIBUR, batasPanahBulan, batasPanahTahun, bulanAwal, bulanSesudahSimpan, bulanSesudahSimpanTahun, butirHariLibur,
  entriDariChip, gabungLibur, namaHariLibur, pindahTahunBulan, petaTanggalLibur, saringEventLibur, susunEventLibur, tahunUntukTampilan,
} from 'src/apps/super-admin/libur-nasional/Kalender/susunLibur';
import DialogAlasanLampau from 'src/apps/admin-sekolah/agenda-akademik/DialogAlasanLampau';
import DialogHariTahun from 'src/apps/admin-sekolah/agenda-akademik/Kalender/DialogHariTahun';
import KisiTahun from 'src/apps/admin-sekolah/agenda-akademik/Kalender/KisiTahun';
import { petaTahun } from 'src/apps/admin-sekolah/agenda-akademik/Kalender/susunTahun';
import LegendaKalender from 'src/apps/admin-sekolah/agenda-akademik/Kalender/LegendaKalender';
import ToolbarKalender from 'src/apps/admin-sekolah/agenda-akademik/Kalender/ToolbarKalender';
import { pemicuYangDicatat, pulihkanFokus } from 'src/apps/admin-sekolah/agenda-akademik/Kalender/fokus';
import { bacaTampilan, simpanTampilan, terimaTampilan } from 'src/apps/admin-sekolah/agenda-akademik/Kalender/tampilan';

const KUNCI_TANPA_TAHUN = 'tanpa-tahun';
const PESAN_BERHASIL = { tambah: 'Libur nasional ditambahkan.', ubah: 'Libur nasional diperbarui.', hapus: 'Libur nasional dihapus.' };
const PERINGATAN_SERVER = (
  'Server meminta konfirmasi untuk tanggal ini. Perubahan langsung berlaku di semua sekolah yang tercakup.'
);

export const DaftarLibur = ({ userId }) => {
  const navigate = useNavigate();
  // Hasil yang dititipkan lewat state rute dibaca sekali (nilai awal di bawah) lalu dibuang dari riwayat.
  const lokasi = useLocation();
  const titipan = lokasi.state;
  const hariIni = hariIniDiZona(ZONA_LIBUR);
  const batas = batasTahun(hariIni);
  const bulanIni = hariIni.slice(0, 7);
  const [tampilan, setTampilan] = useState(() => bacaTampilan(undefined, KUNCI_TAMPILAN_LIBUR));
  // Satu penunjuk waktu untuk dua tampilan: Bulan memakai bulannya, Tabel memakai tahunnya.
  const [bulan, setBulan] = useState(() => bulanAwal(hariIni, titipan?.tahun, titipan?.bulan));
  const [cari, setCari] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [hasil, setHasil] = useState(titipan?.hasil ?? null);
  const [galat, setGalat] = useState(titipan?.galat ?? '');
  const [akanDihapus, setAkanDihapus] = useState(null); // { libur, peringatan }; peringatan berarti wajib beralasan
  const [menungguAlasan, setMenungguAlasan] = useState(null); // { permintaan, peringatan } untuk simpan dari dialog
  const [dialog, setDialog] = useState(null); // { libur, awal }: libur null berarti Tambah
  // Daftar libur satu hari yang dibuka dari tampilan Tahun bila harinya berisi lebih dari satu libur: { ymd, butir }.
  const [hariTerbuka, setHariTerbuka] = useState(null);
  // Elemen pemicu dialog (tombol, tanggal, atau chip); fokus dikembalikan ke sana sesudah dialog tertutup.
  const pemicu = useRef(null);
  // Judul toolbar (h2) dan penanda sekali pakai: sesudah membuka Bulan dari kartu Tahun, fokus pindah ke judulnya.
  const judulRef = useRef(null);
  const fokusJudul = useRef(false);
  // Penangan terbaru untuk KisiTahun; pembungkus tetap (useCallback) menjaga kartu bulan tidak dirender ulang.
  const terbaru = useRef({});
  const tahun = Number(bulan.slice(0, 4));
  const tampilanBulan = tampilan === 'bulan';
  const tampilanTahun = tampilan === 'tahun';

  // Satu panggilan per tahun. Kisi bulan yang melewati batas tahun memuat dua tahun (paling banyak), hanya yang
  // dalam batas server; jumlahnya tidak naik per sel, per baris, atau per libur. Tabel dan Tahun memuat satu tahun
  // dengan kunci yang sama.
  const tahunMuat = tahunUntukTampilan({ tampilan, bulan, batas });
  const tahunA = tahunMuat[0] ?? tahun;
  const tahunB = tahunMuat[1];
  const daftarA = useQuery({
    queryKey: kunciLiburNasional(userId, tahunA),
    queryFn: () => ambilLiburNasional(axiosInstance, tahunA),
    retry: ulangiMuat,
    enabled: tahunMuat.length > 0,
  });
  // Saat tahun kedua tidak ada, kuncinya TIDAK boleh sama dengan milik daftarA: dua observer berkunci sama berbagi satu
  // Query, dan queryFn daftarB (tahun undefined) akan menimpa milik daftarA sehingga invalidasi, muat ulang, dan fokus
  // jendela memanggil server tanpa tahun. Kunci cadangan ini nonaktif dan tidak pernah dipanggil.
  const daftarB = useQuery({
    queryKey: kunciLiburNasional(userId, tahunB ?? KUNCI_TANPA_TAHUN),
    queryFn: () => ambilLiburNasional(axiosInstance, tahunB),
    retry: ulangiMuat,
    enabled: tahunB !== undefined,
  });
  // Kueri yang tidak dipakai tampilan ini tetap dapat membawa data cache; hanya yang aktif yang dibaca.
  const kueriAktif = [
    ...(tahunMuat.length > 0 ? [daftarA] : []),
    ...(tahunB !== undefined ? [daftarB] : []),
  ];
  const memuat = kueriAktif.some((q) => !q.data && !q.isError);
  const gagal = kueriAktif.filter((q) => q.isError);
  const pesanGalat = gagal.length > 0 ? (gagal[0].error?.message || PESAN_MUAT_GAGAL) : '';
  const muatUlang = () => gagal.forEach((q) => q.refetch());

  const { kirim, mengirim, kunci } = useSimpanTerkunci({
    namaKunci: namaKunciLibur(userId),
    daftarKunciKueri: [kunciLiburNasional(userId)],
    mutationFn: (permintaan) => kirimLibur(axiosInstance, permintaan),
    onBerhasil: (jawaban, permintaan) => {
      setAkanDihapus(null);
      setMenungguAlasan(null);
      setDialog(null);
      setHasil({ pesan: jawaban.pesan ?? PESAN_BERHASIL[permintaan.aksi], dampak: ringkasDampak(jawaban.dampak) });
      kembaliKePemicu();
      // Libur yang jatuh di luar kisi (atau di tahun lain, pada tampilan Tahun) dicari di bulan tanggalnya.
      if (tampilanBulan && permintaan.aksi !== 'hapus') setBulan((lama) => bulanSesudahSimpan(lama, permintaan.badan.tanggal));
      if (tampilanTahun && permintaan.aksi !== 'hapus') setBulan((lama) => bulanSesudahSimpanTahun(lama, permintaan.badan.tanggal, batas));
    },
    onGagal: (info, permintaan) => {
      if (info.mintaKonfirmasiLampau && !permintaan.alasan) {
        if (permintaan.aksi === 'hapus') {
          setAkanDihapus((lama) => lama && { ...lama, peringatan: 'Server meminta konfirmasi untuk tanggal ini.' });
        } else {
          setMenungguAlasan({ permintaan, peringatan: PERINGATAN_SERVER });
        }
        return;
      }
      setAkanDihapus(null);
      setMenungguAlasan(null);
      // Hasil belum pasti ditampilkan panel kunci; daftar yang usang dimuat ulang. Keduanya menutup dialog.
      // Hapus yang gagal biasa juga: dialog libur sudah ditutup sebelum konfirmasi hapus, jadi fokus dipulihkan di sini.
      // Simpan yang gagal biasa membiarkan dialog terbuka dan galatnya tampil di dalamnya.
      if (info.hasilTidakPasti || info.usang || permintaan.aksi === 'hapus') {
        setDialog(null);
        kembaliKePemicu();
      }
      if (!info.hasilTidakPasti) setGalat(info.pesan);
    },
  });

  const catatPemicu = () => {
    const el = pemicuYangDicatat(typeof document === 'undefined' ? null : document.activeElement);
    if (el) pemicu.current = el;
  };
  // Dialog libur dan dialog alasan tertutup bersamaan; tanpa ini fokus jatuh ke body.
  function kembaliKePemicu() {
    const kembali = pemicu.current;
    pemicu.current = null;
    if (kembali) setTimeout(() => pulihkanFokus(kembali), 0);
  }

  // Titipan dibersihkan sesudah dibaca agar muat ulang peramban (F5) tidak menampilkan ulang banner lama.
  useEffect(() => {
    if (titipan) navigate(`${lokasi.pathname}${lokasi.search ?? ''}`, { replace: true, state: null });
  }, [titipan, lokasi.pathname, lokasi.search, navigate]);

  const pindahBulan = (tujuan) => { setBulan(tujuan); setPage(0); };
  const pindahTahun = (tujuan) => { setBulan((lama) => pindahTahunBulan(lama, tujuan)); setPage(0); };
  const gantiTampilan = (pilihan) => {
    const nilai = terimaTampilan(pilihan);
    if (!nilai) return;
    setTampilan(nilai);
    simpanTampilan(nilai, undefined, KUNCI_TAMPILAN_LIBUR);
    setPage(0);
  };
  // Klik judul kartu bulan di tampilan Tahun: tampilan Bulan pada bulan itu (pilihan tampilan ikut tersimpan).
  const bukaBulan = (tujuan) => {
    fokusJudul.current = true;
    setBulan(tujuan);
    gantiTampilan('bulan');
  };

  const bukaDialog = (libur, awal) => {
    if (kunci.terkunci || mengirim) return;
    catatPemicu();
    setHasil(null);
    setGalat('');
    setDialog({ libur, awal });
  };
  const bukaTambah = (awal) => bukaDialog(null, awal);
  const bukaChip = (chip) => bukaDialog(chip.libur, null);
  // Klik angka hari di tampilan Tahun: hari kosong langsung Tambah, satu libur langsung Ubah, beberapa libur membuka
  // daftarnya. Memakai SEMUA libur (bukan hasil cari): tanggal yang sudah berlibur tidak pernah ditambah ganda.
  const bukaHari = (ymd) => {
    if (kunci.terkunci || mengirim) return;
    const isi = terisi[ymd] ?? [];
    if (isi.length === 0) {
      bukaTambah({ tanggal: ymd });
    } else if (isi.length === 1) {
      bukaChip(isi[0].resource);
    } else {
      catatPemicu();
      setHasil(null);
      setGalat('');
      setHariTerbuka({ ymd, butir: butirHariLibur(isi) });
    }
  };
  // Tombol Tambah Libur membuka dialog di ketiga tampilan (tanggal awal hari ini, atau awal bulan atau tahun yang
  // tampil; di Tabel bulan yang tampil).
  const tambahDariTombol = () => {
    if (tampilanTahun) {
      bukaTambah({ tanggal: hariIni.startsWith(`${tahun}-`) ? hariIni : `${tahun}-01-01` });
      return;
    }
    bukaTambah({ tanggal: hariIni.startsWith(bulan) ? hariIni : `${bulan}-01` });
  };

  const mintaHapus = (libur) => {
    // Hapus dari baris Tabel tidak lewat dialog libur: tanpa ini fokus jatuh ke body saat dialog konfirmasi berganti
    // ke dialog alasan lampau (409). Dari dialog libur, elemen di dalam dialog ditolak sehingga pemicu asli tetap.
    catatPemicu();
    setHasil(null);
    setGalat('');
    setAkanDihapus({ libur, peringatan: peringatanTanggal([libur.tanggal], hariIni) });
  };
  const hapus = (alasan) => kirim({ aksi: 'hapus', id: akanDihapus.libur.id, ...(alasan ? { alasan } : {}) });
  const simpanDariDialog = (permintaan) => {
    setGalat('');
    // Tanggal lama ikut diperiksa: memindahkan libur juga mengubah hari yang ditinggalkan.
    const peringatan = peringatanTanggal([permintaan.badan.tanggal, dialog?.libur?.tanggal], hariIni);
    if (peringatan) setMenungguAlasan({ permintaan, peringatan });
    else kirim(permintaan);
  };
  const sebutan = akanDihapus
    ? `${namaLiburTampil(akanDihapus.libur.nama)}, ${formatTanggal(akanDihapus.libur.tanggal)}.`
    : '';

  const kata = cari.trim().toLowerCase();
  const dataA = tahunMuat.length > 0 ? daftarA.data : undefined;
  const dataB = tahunB === undefined ? undefined : daftarB.data;
  const semuaLibur = useMemo(() => gabungLibur(dataA, dataB), [dataA, dataB]);
  // Daftar tabel hanya dipakai tampilan Tabel; tidak disortir dan disaring di Bulan dan Tahun.
  const tampilanTabel = tampilan === 'tabel';
  const tersaring = useMemo(
    () => (tampilanTabel
      ? [...semuaLibur]
        .sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)))
        .filter((l) => String(l.nama ?? '').toLowerCase().includes(kata))
      : []),
    [tampilanTabel, semuaLibur, kata],
  );
  const semuaChip = useMemo(() => susunEventLibur(semuaLibur), [semuaLibur]);
  const chip = useMemo(() => saringEventLibur(semuaChip, cari), [semuaChip, cari]);
  // Dari SEMUA chip, bukan hasil cari: tanggal yang sudah berlibur tetap tidak dapat ditambah ganda saat pencarian aktif.
  const terisi = useMemo(() => petaTanggalLibur(semuaChip), [semuaChip]);
  const penandaTahun = useMemo(
    () => (tampilanTahun ? petaTahun(entriDariChip(chip), tahun) : { hari: {}, jumlahBulan: {} }),
    [tampilanTahun, chip, tahun],
  );
  const panah = tampilanBulan ? batasPanahBulan(bulan, batas) : batasPanahTahun(tahun, batas);
  const kosongTahunIni = !memuat && !pesanGalat && !semuaLibur.some((l) => String(l.tanggal).startsWith(`${tahun}-`));

  terbaru.current = { bukaHari, bukaBulan };
  const pilihHari = useCallback((ymd) => terbaru.current.bukaHari(ymd), []);
  const pilihBulan = useCallback((tujuan) => terbaru.current.bukaBulan(tujuan), []);
  const namaHari = useCallback((ymd) => namaHariLibur(ymd, penandaTahun.hari[ymd]?.entri), [penandaTahun]);
  // Sekali saja: hanya saat perpindahan lewat bukaBulan, tidak pada perpindahan tampilan lewat segmen atau render biasa.
  useEffect(() => {
    if (tampilan === 'bulan' && fokusJudul.current) {
      fokusJudul.current = false;
      judulRef.current?.focus();
    }
  }, [tampilan]);

  return (
    <PageContainer title="Libur Nasional" description="Libur Nasional">
      <ParentCard title="Libur Nasional">
        {/* Galat simpan dari dialog ditampilkan di dalam dialog, bukan di balik lapisan gelapnya. */}
        <Alerts error={dialog ? '' : galat} />
        {/* Menetap sampai ditutup: ringkasan dampak perlu sempat dibaca. */}
        {hasil ? (
          <Alert
            variant="standard"
            severity={hasil.dampak?.adaCatatan ? 'warning' : 'success'}
            onClose={() => setHasil(null)}
            sx={{ mb: 2 }}
          >
            {hasil.dampak ? `${hasil.pesan} ${hasil.dampak.teks}` : hasil.pesan}
          </Alert>
        ) : null}
        <PanelHasilTidakPasti
          entri={kunci.entri}
          labelDaftar="daftar libur nasional"
          onMuatUlang={kunci.muatUlang}
          dinonaktifkan={mengirim}
          sx={{ mb: 2 }}
        />
        <Alert variant="standard" severity="info" sx={{ mb: 2 }}>
          Perubahan libur nasional langsung berlaku di semua sekolah yang tercakup, termasuk scan gerbang. Sekolah yang
          tetap masuk mengisinya di Agenda Akademik.
        </Alert>

        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 2 }}>
          <SearchButton value={cari} onChange={(e) => { setCari(e.target.value); setPage(0); }} placeholder="Cari Libur" />
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, ml: 'auto' }}>
            <AddButton
              icon={<IconPlus size={20} color="white" aria-hidden="true" />}
              onClick={() => navigate(`${URL_LIBUR_NASIONAL}/tempel`)}
              disabled={kunci.terkunci || mengirim}
            >
              Tempel Massal
            </AddButton>
            <AddButton
              icon={<IconPlus size={20} color="white" aria-hidden="true" />}
              onClick={tambahDariTombol}
              disabled={kunci.terkunci || mengirim}
            >
              Tambah Libur
            </AddButton>
          </Box>
        </Box>

        <ToolbarKalender
          label={tampilanBulan ? labelBulan(bulan) : String(tahun)}
          namaRentang={tampilanBulan ? 'Bulan' : 'Tahun'}
          refJudul={judulRef}
          tampilan={tampilan}
          onTampilan={gantiTampilan}
          onSebelumnya={() => (tampilanBulan ? pindahBulan(geserBulan(bulan, -1)) : pindahTahun(tahun - 1))}
          onBerikutnya={() => (tampilanBulan ? pindahBulan(geserBulan(bulan, 1)) : pindahTahun(tahun + 1))}
          onHariIni={() => pindahBulan(bulanIni)}
          sebelumnyaNonaktif={panah.sebelumnyaNonaktif}
          berikutnyaNonaktif={panah.berikutnyaNonaktif}
        />

        {tampilanTahun ? (
          <>
            <KisiTahun
              tahun={tahun}
              hariIni={hariIni}
              hari={penandaTahun.hari}
              jumlahBulan={penandaTahun.jumlahBulan}
              satuan="libur"
              namaHari={namaHari}
              terkunci={kunci.terkunci || mengirim}
              memuat={memuat && !pesanGalat}
              galat={pesanGalat}
              labelMemuat="Memuat libur nasional"
              onCobaLagi={muatUlang}
              onBukaBulan={pilihBulan}
              onPilihHari={pilihHari}
            />
            <LegendaKalender butir={BUTIR_LEGENDA_LIBUR} />
            {kosongTahunIni && !kata ? (
              <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
                {`Belum ada libur nasional untuk ${tahun}`}
              </Typography>
            ) : null}
            {kata && !memuat && !pesanGalat && chip.length === 0 ? (
              <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
                Tidak ada libur yang cocok
              </Typography>
            ) : null}
          </>
        ) : tampilanBulan ? (
          <>
            <KalenderLibur
              bulan={bulan}
              batang={chip}
              terisi={terisi}
              hariIni={hariIni}
              memuat={memuat && !pesanGalat}
              galat={pesanGalat}
              terkunci={kunci.terkunci || mengirim}
              onCobaLagi={muatUlang}
              onTambah={bukaTambah}
              onPilihBatang={bukaChip}
            />
            <LegendaKalender butir={BUTIR_LEGENDA_LIBUR} />
            {kosongTahunIni && !kata ? (
              <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
                {`Belum ada libur nasional untuk ${tahun}`}
              </Typography>
            ) : null}
            {kata && !memuat && !pesanGalat && chip.length === 0 ? (
              <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
                Tidak ada libur yang cocok
              </Typography>
            ) : null}
          </>
        ) : (
          <LiburTable
            libur={tersaring}
            page={page}
            rowsPerPage={rowsPerPage}
            handleChangePage={(_e, baru) => setPage(baru)}
            handleChangeRowsPerPage={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
            handleEdit={(libur) => bukaDialog(libur, null)}
            handleDelete={mintaHapus}
            isLoading={memuat && !pesanGalat}
            errorMessage={pesanGalat}
            onCobaLagi={muatUlang}
            pesanKosong={kata ? 'Tidak ada libur yang cocok' : `Belum ada libur nasional untuk ${tahun}`}
            nonaktif={kunci.terkunci || mengirim}
          />
        )}
      </ParentCard>

      {dialog ? (
        <DialogLibur
          libur={dialog.libur}
          awal={dialog.awal}
          mengirim={mengirim}
          terkunci={kunci.terkunci}
          galat={galat}
          onSimpan={simpanDariDialog}
          onHapus={(libur) => { setDialog(null); mintaHapus(libur); }}
          // Galat simpan milik dialog; dikosongkan agar tidak muncul di halaman sesudah Batal atau Escape.
          onTutup={() => { setDialog(null); setGalat(''); kembaliKePemicu(); }}
        />
      ) : null}

      {hariTerbuka ? (
        <DialogHariTahun
          ymd={hariTerbuka.ymd}
          butir={hariTerbuka.butir}
          petunjuk="Pilih libur untuk dilihat atau diubah. Untuk menambah jenis atau cakupan lain pada tanggal ini, gunakan tombol Tambah Libur."
          nonaktif={kunci.terkunci || mengirim}
          onPilih={(butir) => { setHariTerbuka(null); bukaChip(butir.ref.resource); }}
          onTutup={() => { setHariTerbuka(null); kembaliKePemicu(); }}
        />
      ) : null}

      {menungguAlasan ? (
        <DialogAlasanLampau
          judul="Simpan perubahan libur nasional pada tanggal ini?"
          isi={menungguAlasan.peringatan}
          sibuk={mengirim}
          onKonfirmasi={(alasan) => kirim({ ...menungguAlasan.permintaan, alasan })}
          onTutup={() => setMenungguAlasan(null)}
        />
      ) : null}

      {akanDihapus?.peringatan ? (
        <DialogAlasanLampau
          hapus
          judul="Hapus libur ini?"
          isi={`${sebutan} ${akanDihapus.peringatan}`}
          sibuk={mengirim}
          onKonfirmasi={hapus}
          onTutup={() => { setAkanDihapus(null); kembaliKePemicu(); }}
        />
      ) : akanDihapus ? (
        <DialogKonfirmasi
          buka
          judul="Hapus libur ini?"
          isi={`${sebutan} Penghapusan berlaku di semua sekolah yang tercakup.`}
          tombol="Hapus"
          sibuk={mengirim}
          onKonfirmasi={() => hapus()}
          onTutup={() => { setAkanDihapus(null); kembaliKePemicu(); }}
        />
      ) : null}
    </PageContainer>
  );
};

DaftarLibur.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
};

const LiburNasionalList = () => {
  const userId = useSelector((state) => state.user.userId);
  // Akun berganti tanpa muat ulang halaman: seluruh keadaan halaman dibuang.
  return <DaftarLibur key={userId} userId={userId} />;
};

export default LiburNasionalList;
