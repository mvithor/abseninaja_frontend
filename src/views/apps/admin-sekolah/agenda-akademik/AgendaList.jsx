// Susunannya meniru HariList; pindah bulan meniru navigasi tanggal JurnalHarianPage.
// Tiga tampilan atas data yang sama: Bulan (kalender), Tahun (12 kartu bulan), dan Tabel. Tambah dan ubah hanya lewat
// dialog yang sama di ketiganya (keputusan pemilik 11 Des 2026).
import {
  useCallback, useEffect, useMemo, useRef, useState,
} from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Typography } from '@mui/material';
import { IconPlus } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import Alerts from 'src/components/alerts/Alerts';
import AddButton from 'src/components/button-group/AddButton';
import SearchButton from 'src/components/button-group/SearchButton';
import DialogKonfirmasi from 'src/components/dialog/DialogKonfirmasi';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import useSimpanTerkunci from 'src/apps/agenda-akademik/useSimpanTerkunci';
import { muatUlangAngkaDasbor } from 'src/apps/admin-sekolah/kunciAngkaDasbor';
import {
  PESAN_MUAT_GAGAL, ambilAgenda, ambilKalender, ambilSasaran, kirimAgenda, kunciAgendaAdmin, kunciKalenderAdmin,
  kunciSasaranAgenda, ulangiMuat,
} from 'src/apps/agenda-akademik/apiAgendaAkademik';
import {
  SASARAN_KOSONG, cocokSaringan, labelCakupan, paramsSaringan, tandaiHariKhusus,
} from 'src/apps/agenda-akademik/aturanCakupan';
import {
  formatTanggal, geserBulan, hariIniDiZona, judulAgendaTampil, labelBulan, liburNasionalDariKalender, menyentuhLampau,
  rentangBulan, susunHasil, teksPeringatanPola, urutkanTanggal,
} from 'src/apps/agenda-akademik/aturanAgenda';
import { namaKunciAgenda } from 'src/apps/agenda-akademik/rute';
import AgendaTable from 'src/apps/admin-sekolah/agenda-akademik/List/AgendaTable';
import DialogAlasanLampau from 'src/apps/admin-sekolah/agenda-akademik/DialogAlasanLampau';
import DialogAgenda from 'src/apps/admin-sekolah/agenda-akademik/Kalender/DialogAgenda';
import DialogDetailKalender from 'src/apps/admin-sekolah/agenda-akademik/Kalender/DialogDetailKalender';
import IkonStatus from 'src/apps/admin-sekolah/agenda-akademik/Kalender/IkonStatus';
import PemilihSaringan from 'src/apps/admin-sekolah/agenda-akademik/Kalender/PemilihSaringan';
import DialogHariTahun from 'src/apps/admin-sekolah/agenda-akademik/Kalender/DialogHariTahun';
import KalenderAgenda from 'src/apps/admin-sekolah/agenda-akademik/Kalender/KalenderAgenda';
import KisiTahun from 'src/apps/admin-sekolah/agenda-akademik/Kalender/KisiTahun';
import LegendaKalender from 'src/apps/admin-sekolah/agenda-akademik/Kalender/LegendaKalender';
import ToolbarKalender from 'src/apps/admin-sekolah/agenda-akademik/Kalender/ToolbarKalender';
import {
  petaSel, rentangKisi, saringBatang, susunBatang,
} from 'src/apps/admin-sekolah/agenda-akademik/Kalender/susunKalender';
import {
  butirHariAgenda, entriDariBatang, namaHariTahun, petaTahun, rentangTahun,
} from 'src/apps/admin-sekolah/agenda-akademik/Kalender/susunTahun';
import {
  cadanganFokusBaris, fokusTerlepas, pemicuYangDicatat, penandaBaris, pulihkanFokus,
} from 'src/apps/admin-sekolah/agenda-akademik/Kalender/fokus';
import { bacaTampilan, simpanTampilan, terimaTampilan } from 'src/apps/admin-sekolah/agenda-akademik/Kalender/tampilan';
import { useLayar } from 'src/portals/konteksLayar';
import DialogAgendaTerkunci from 'src/apps/admin-sekolah/agenda-akademik/Kalender/DialogAgendaTerkunci';
import { PESAN_TAMBAH_LAMPAU, PESAN_UBAH_LAMPAU } from 'src/apps/admin-sekolah/agenda-akademik/Kalender/pesanLampau';

export const DaftarAgenda = ({ userId }) => {
  const navigate = useNavigate();
  const layar = useLayar('agenda-akademik');
  // Hasil yang dititipkan lewat state rute dibaca sekali (nilai awal di bawah) lalu dibuang dari riwayat.
  const lokasi = useLocation();
  const titipan = lokasi.state;
  const hariIni = hariIniDiZona(useSchoolTimezone());
  const bulanIni = hariIni.slice(0, 7);
  // Portal Waka tidak boleh menambah, mengubah, atau menghapus apa pun yang menyentuh tanggal lampau.
  const bolehLampau = layar.boleh('ubah-lampau');
  const terkunciLampau = (agenda) => !bolehLampau && menyentuhLampau(hariIni, agenda);
  const [tampilan, setTampilan] = useState(() => bacaTampilan());
  const [bulan, setBulan] = useState(titipan?.bulan ?? bulanIni);
  const [cari, setCari] = useState('');
  // null = seluruh sekolah; selain itu satu tingkat atau kelas (opsi dari `opsiSaringan`).
  const [saringan, setSaringan] = useState(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [hasil, setHasil] = useState(titipan?.hasil ?? null);
  const [galat, setGalat] = useState(titipan?.galat ?? '');
  const [akanDihapus, setAkanDihapus] = useState(null);
  const [menungguAlasan, setMenungguAlasan] = useState(null);
  // Dialog kalender: { jenis: 'agenda', agenda, awal } untuk Tambah atau Ubah, { jenis: 'detail', batang } hanya baca,
  // { jenis: 'hari', ymd, butir } daftar isi satu hari dari tampilan Tahun.
  const [dialog, setDialog] = useState(null);
  // Elemen pemicu dialog (tombol atau batang); fokus dikembalikan ke sana sesudah simpan berhasil.
  const pemicu = useRef(null);
  // Letak baris pemicu (urutan dan jenis aksi) dan wadah daftar: tujuan cadangan fokus bila pemicu lepas sesudah hapus
  // atau pindah. Pemulihan fokus dijadwalkan lewat timer; satu timer pemulihan dan satu penjaga yang dibersihkan saat lepas.
  const barisPemicu = useRef(null);
  const wadahDaftar = useRef(null);
  const timerPulih = useRef(null);
  const penjagaFokus = useRef(null);
  // Judul toolbar (h2) dan penanda sekali pakai: sesudah membuka Bulan dari kartu Tahun, fokus pindah ke judulnya.
  const judulRef = useRef(null);
  const fokusJudul = useRef(false);
  // Penangan terbaru untuk KisiTahun; pembungkus tetap (useCallback) menjaga kartu bulan tidak dirender ulang.
  const terbaru = useRef({});
  const namaBulan = labelBulan(bulan);
  const tampilanBulan = tampilan === 'bulan';
  const tampilanTahun = tampilan === 'tahun';
  const tahun = Number(bulan.slice(0, 4));

  // Bulan meminta seluruh kisi (paling banyak 42 hari), Tabel hanya bulannya, Tahun 1 Januari sampai 31 Desember
  // (365 atau 366 hari, di bawah batas 400 server). Dua panggilan per rentang, tidak per bulan, per sel, atau per
  // agenda. Kunci berawalan sama dengan kunci tulis agar penyegaran sesudah simpan mengenai ketiga tampilan; kunci
  // Tahun memuat kata 'tahun' sehingga tidak pernah sama dengan kunci bulan.
  const jangkauan = tampilanTahun ? rentangTahun(tahun) : tampilanBulan ? rentangKisi(bulan) : rentangBulan(bulan);
  const rentang = { ...jangkauan, ...paramsSaringan(saringan) };
  const sisaKunci = [
    ...(tampilanTahun ? ['tahun', tahun] : tampilanBulan ? [bulan, 'kisi'] : [bulan]),
    ...(saringan ? [saringan.kunci] : []),
  ];
  // Daftar tingkat dan kelas: dua permintaan tetap, dipakai lencana, saringan, dan formulir.
  const sasaranKueri = useQuery({
    queryKey: kunciSasaranAgenda(userId),
    queryFn: () => ambilSasaran(axiosInstance),
    retry: ulangiMuat,
    staleTime: 60000,
  });
  const sasaran = sasaranKueri.data?.tingkat ? sasaranKueri.data : SASARAN_KOSONG;
  // Daftar yang dimuat ulang sesudah server menolak sasaran; objek baru tiap penolakan.
  const [sasaranHilang, setSasaranHilang] = useState(null);
  const daftar = useQuery({
    queryKey: kunciAgendaAdmin(userId, ...sisaKunci),
    queryFn: () => ambilAgenda(axiosInstance, rentang),
    retry: ulangiMuat,
  });
  const kalender = useQuery({
    queryKey: kunciKalenderAdmin(userId, ...sisaKunci),
    queryFn: () => ambilKalender(axiosInstance, rentang),
    retry: ulangiMuat,
  });

  const queryClient = useQueryClient();
  const { kirim, mengirim, kunci } = useSimpanTerkunci({
    namaKunci: namaKunciAgenda(userId),
    daftarKunciKueri: [kunciAgendaAdmin(userId), kunciKalenderAdmin(userId)],
    mutationFn: (permintaan) => kirimAgenda(axiosInstance, permintaan),
    onBerhasil: (jawaban, permintaan) => {
      // Agenda dapat mengubah absensi, jadi angka dan peta dasbor ikut usang.
      muatUlangAngkaDasbor(queryClient);
      setAkanDihapus(null);
      setMenungguAlasan(null);
      setDialog(null);
      setHasil(susunHasil(jawaban, permintaan.aksi));
      // Agenda yang baru disimpan tidak boleh hilang dari layar hanya karena saringan.
      if (jawaban.data && !cocokSaringan(jawaban.data, saringan, sasaran)) setSaringan(null);
      kembaliKePemicu();
      // Agenda baru atau yang dipindah ke luar kisi (atau luar tahun di tampilan Tahun) dicari di bulan mulainya,
      // seperti halaman form.
      if ((tampilanBulan || tampilanTahun) && permintaan.aksi !== 'hapus') {
        const { dari, sampai } = tampilanTahun ? rentangTahun(tahun) : rentangKisi(bulan);
        const { tanggal_mulai: mulai, tanggal_selesai: selesai } = permintaan.badan;
        if (mulai > sampai || selesai < dari) setBulan(mulai.slice(0, 7));
      }
    },
    onGagal: (info, permintaan) => {
      setAkanDihapus(null);
      if (info.kode === 'DATA_TIDAK_DITEMUKAN') {
        // Muat ulang yang gagal membawa daftar lama: tidak dipakai untuk membuang pilihan.
        sasaranKueri.refetch().then((jawab) => {
          if (!jawab.isError && jawab.data) setSasaranHilang({ sasaran: jawab.data });
        });
      }
      if (info.mintaKonfirmasiLampau && !permintaan.alasan && bolehLampau) {
        setMenungguAlasan(permintaan);
        return;
      }
      setMenungguAlasan(null);
      // Hasil belum pasti ditampilkan panel kunci; daftar yang usang dimuat ulang. Keduanya menutup dialog.
      // Hapus yang gagal biasa juga: dialog agenda sudah ditutup sebelum konfirmasi hapus, jadi fokus dipulihkan di sini.
      // Simpan yang gagal biasa membiarkan dialog terbuka dan galatnya tampil di dalamnya.
      if (info.hasilTidakPasti || info.usang || permintaan.aksi === 'hapus') {
        setDialog(null);
        kembaliKePemicu();
      }
      if (!info.hasilTidakPasti) setGalat(info.pesan);
    },
  });

  // Dialog agenda, daftar hari, dan dialog alasan lampau tertutup bersamaan atau bergantian; tanpa ini fokus jatuh ke body.
  function kembaliKePemicu() {
    const kembali = pemicu.current;
    const baris = barisPemicu.current;
    pemicu.current = null;
    barisPemicu.current = null;
    if (!kembali) return;
    clearTimeout(timerPulih.current);
    // Tujuan cadangan dihitung saat dibutuhkan (sesudah hasil terbaru dirender): baris berikutnya, atau judul daftar.
    const cadangan = () => cadanganFokusBaris(wadahDaftar.current, baris, judulRef.current);
    // Sesudah hapus atau pindah, daftar dimuat ulang SESUDAH fokus kembali ke pemicu; penjaga memeriksa ulang saat data
    // baru tiba dan memindahkan fokus ke cadangan bila pemicu ikut lenyap (fokus jatuh ke body); selesai sesudah muat ulang.
    penjagaFokus.current = { kembali, cadangan };
    timerPulih.current = setTimeout(() => {
      timerPulih.current = null;
      pulihkanFokus(kembali, cadangan);
    }, 0);
  }

  // Timer pemulihan fokus dibatalkan saat halaman dilepas.
  // Pemicu dikosongkan juga: respons hapus atau simpan yang tiba SESUDAH halaman dilepas (mis. tombol Kembali) memanggil
  // kembaliKePemicu, yang tanpa pemicu tidak memasang timer apa pun.
  useEffect(() => () => {
    clearTimeout(timerPulih.current);
    timerPulih.current = null;
    penjagaFokus.current = null;
    pemicu.current = null;
    barisPemicu.current = null;
  }, []);

  const mintaHapus = (agenda) => {
    // Hapus dari baris Tabel tidak lewat dialog agenda: tanpa ini fokus jatuh ke body saat dialog konfirmasi berganti
    // ke dialog alasan lampau (409). Dari dialog agenda, elemen di dalam dialog ditolak sehingga pemicu asli tetap.
    catatPemicu();
    setHasil(null);
    setGalat('');
    if (terkunciLampau(agenda)) setGalat(PESAN_UBAH_LAMPAU);
    else if (menyentuhLampau(hariIni, agenda)) setMenungguAlasan({ aksi: 'hapus', id: agenda.id });
    else setAkanDihapus(agenda);
  };

  // Titipan dibersihkan sesudah dibaca agar muat ulang peramban (F5) tidak menampilkan ulang banner lama.
  useEffect(() => {
    if (titipan) navigate(`${lokasi.pathname}${lokasi.search ?? ''}`, { replace: true, state: null });
  }, [titipan, lokasi.pathname, lokasi.search, navigate]);

  const pindahBulan = (tujuan) => {
    setBulan(tujuan);
    setPage(0);
  };

  const pindahTahun = (jumlah) => pindahBulan(geserBulan(bulan, jumlah * 12));

  const gantiTampilan = (pilihan) => {
    const nilai = terimaTampilan(pilihan);
    if (!nilai) return;
    setTampilan(nilai);
    simpanTampilan(nilai);
    setPage(0);
  };

  // Klik judul kartu bulan di tampilan Tahun: tampilan Bulan pada bulan itu (pilihan tampilan ikut tersimpan).
  const bukaBulan = (tujuan) => {
    fokusJudul.current = true;
    setBulan(tujuan);
    gantiTampilan('bulan');
  };

  const catatPemicu = () => {
    const el = pemicuYangDicatat(typeof document === 'undefined' ? null : document.activeElement);
    if (el) {
      pemicu.current = el;
      barisPemicu.current = penandaBaris(el);
    }
  };
  const bukaDialogAgenda = (agenda, awal) => {
    if (kunci.terkunci || mengirim) return;
    catatPemicu();
    setHasil(null);
    setGalat('');
    setSasaranHilang(null);
    if (terkunciLampau(agenda ?? awal)) {
      if (agenda) setDialog({ jenis: 'terkunci', agenda });
      else setGalat(PESAN_TAMBAH_LAMPAU);
      return;
    }
    setDialog({ jenis: 'agenda', agenda, awal });
  };
  const bukaTambah = (awal) => bukaDialogAgenda(null, awal);
  const bukaBatang = (batang) => {
    if (kunci.terkunci || mengirim) return;
    catatPemicu();
    if (batang.terkunci) setDialog({ jenis: 'detail', batang });
    else bukaDialogAgenda(batang.agenda, null);
  };
  // Klik angka hari di tampilan Tahun: hari kosong langsung Tambah, hari berisi membuka daftar isinya.
  const bukaHari = (ymd) => {
    if (kunci.terkunci || mengirim) return;
    const isi = penandaTahun.hari[ymd];
    if (!isi) {
      bukaTambah({ tanggal_mulai: ymd, tanggal_selesai: ymd });
      return;
    }
    catatPemicu();
    setHasil(null);
    setGalat('');
    setDialog({ jenis: 'hari', ymd, butir: butirHariAgenda(isi.entri) });
  };
  const bukaTetapMasuk = (tanggal) => {
    setDialog(null);
    bukaDialogAgenda(null, { jenis: 'TETAP_MASUK', tanggal_mulai: tanggal, tanggal_selesai: tanggal });
  };
  // Tombol Tambah Agenda membuka dialog di ketiga tampilan (tanggal awal hari ini, atau awal bulan atau tahun yang
  // tampil; di Tabel bulan yang tampil).
  const tambahDariTombol = () => {
    const sedangTampil = tampilanTahun ? `${tahun}-` : bulan;
    const tampil = hariIni.startsWith(sedangTampil) ? hariIni : `${tampilanTahun ? `${tahun}-01` : bulan}-01`;
    const awal = !bolehLampau && tampil < hariIni ? hariIni : tampil;
    bukaTambah({ tanggal_mulai: awal, tanggal_selesai: awal });
  };

  // Bila kalender ikut gagal, banner galatnya tersembunyi di balik layar galat agenda; muat ulang keduanya.
  const muatUlangDaftar = () => {
    daftar.refetch();
    if (kalender.isError) kalender.refetch();
  };

  const simpanDariDialog = (permintaan) => {
    setGalat('');
    if (!menyentuhLampau(hariIni, dialog?.agenda, permintaan.badan)) kirim(permintaan);
    else if (bolehLampau) setMenungguAlasan(permintaan);
    else setGalat(PESAN_TAMBAH_LAMPAU);
  };

  const kata = cari.trim().toLowerCase();
  const tampilanTabel = tampilan === 'tabel';
  // Daftar tabel dan banner libur nasional hanya dipakai tampilan Tabel; tidak dihitung di Bulan dan Tahun.
  const tersaring = useMemo(
    () => (tampilanTabel ? urutkanTanggal(daftar.data ?? []).filter((a) => String(a.judul ?? '').toLowerCase().includes(kata)) : []),
    [tampilanTabel, daftar.data, kata],
  );
  const peringatanPola = teksPeringatanPola(kalender.data?.peringatan);
  const liburNasional = useMemo(
    () => (tampilanTabel ? liburNasionalDariKalender(kalender.data?.hari) : []),
    [tampilanTabel, kalender.data],
  );

  const semuaBatang = useMemo(
    () => susunBatang({ agenda: daftar.data, hari: kalender.data?.hari, labelAgenda: (a) => labelCakupan(a, sasaran) }),
    [daftar.data, kalender.data, sasaran],
  );
  const batang = useMemo(() => saringBatang(semuaBatang, cari), [semuaBatang, cari]);
  const { dari: awalTampil, sampai: akhirTampil } = jangkauan;
  const sel = useMemo(
    () => tandaiHariKhusus(petaSel(kalender.data?.hari), daftar.data, { dari: awalTampil, sampai: akhirTampil }),
    [kalender.data, daftar.data, awalTampil, akhirTampil],
  );
  const memuatKalender = (!daftar.data && !daftar.isError) || (!kalender.data && !kalender.isError);
  const penandaTahun = useMemo(
    () => (tampilanTahun ? petaTahun(entriDariBatang(batang), tahun) : { hari: {}, jumlahBulan: {} }),
    [tampilanTahun, batang, tahun],
  );

  terbaru.current = { bukaHari, bukaBulan };
  const pilihHari = useCallback((ymd) => terbaru.current.bukaHari(ymd), []);
  const pilihBulan = useCallback((tujuan) => terbaru.current.bukaBulan(tujuan), []);
  const namaHari = useCallback(
    (ymd) => namaHariTahun(ymd, penandaTahun.hari[ymd]?.entri.length ?? 0, sel[ymd]),
    [penandaTahun, sel],
  );
  // Sekali saja: hanya saat perpindahan lewat bukaBulan, tidak pada perpindahan tampilan lewat segmen atau render biasa.
  useEffect(() => {
    if (tampilan === 'bulan' && fokusJudul.current) {
      fokusJudul.current = false;
      judulRef.current?.focus();
    }
  }, [tampilan]);

  // Hasil terbaru sudah dirender: bila pemicu ikut lenyap (agenda dihapus atau pindah keluar rentang) dan fokus jatuh ke
  // body, pindahkan ke baris berikutnya atau judul daftar. Hanya bertindak bila pemicunya benar-benar lepas DAN fokus
  // terlepas; selama muat ulang masih berjalan menunggu, dan sesudahnya penjaga dilepas. Fokus pengguna tidak disentuh.
  useEffect(() => {
    const penjaga = penjagaFokus.current;
    if (!penjaga || typeof document === 'undefined') return;
    if (penjaga.kembali.isConnected !== false) {
      if (!daftar.isFetching && !kalender.isFetching) penjagaFokus.current = null;
      return;
    }
    penjagaFokus.current = null;
    if (fokusTerlepas(document)) pulihkanFokus(null, penjaga.cadangan);
  }, [daftar.dataUpdatedAt, kalender.dataUpdatedAt, daftar.data, daftar.isFetching, kalender.isFetching]);

  return (
    <PageContainer title="Agenda Akademik" description="Agenda Akademik">
      <ParentCard title="Agenda Akademik">
        {/* Galat simpan dari dialog ditampilkan di dalam dialog, bukan di balik lapisan gelapnya. */}
        <Alerts error={dialog ? '' : galat} />
        <PanelHasilTidakPasti
          entri={kunci.entri}
          labelDaftar="daftar agenda"
          onMuatUlang={kunci.muatUlang}
          dinonaktifkan={mengirim}
          sx={{ mb: 2 }}
        />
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
        {peringatanPola ? (
          <Alert
            variant="standard"
            severity="warning"
            icon={<IkonStatus nama="IconAlertTriangle" warna="warning" ukuran={20} />}
            sx={{ mb: 2 }}
            action={layar.ada('hari') && <Button color="inherit" size="small" component={Link} to={layar.alamat('hari')}>Buka Menu Hari</Button>}
          >
            {peringatanPola}
          </Alert>
        ) : null}
        {kalender.isError && !daftar.isError ? (
          <Alert
            variant="standard"
            severity="warning"
            icon={<IkonStatus nama="IconAlertTriangle" warna="warning" ukuran={20} />}
            sx={{ mb: 2 }}
            action={<Button color="inherit" size="small" onClick={() => kalender.refetch()}>Coba lagi</Button>}
          >
            Libur nasional dan pemeriksaan pola mingguan belum dapat dimuat.
          </Alert>
        ) : null}

        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 2 }}>
          <SearchButton
            value={cari}
            onChange={(e) => { setCari(e.target.value); setPage(0); }}
            placeholder="Cari Agenda"
          />
          <AddButton
            icon={<IconPlus size={20} color="white" aria-hidden="true" />}
            onClick={tambahDariTombol}
            disabled={kunci.terkunci || mengirim}
          >
            Tambah Agenda
          </AddButton>
        </Box>

        {sasaranKueri.isError ? (
          <Alert
            variant="standard"
            severity="warning"
            icon={<IkonStatus nama="IconAlertTriangle" warna="warning" ukuran={20} />}
            sx={{ mb: 2 }}
            action={<Button color="inherit" size="small" onClick={() => sasaranKueri.refetch()}>Coba lagi</Button>}
          >
            Daftar tingkat dan kelas belum dapat dimuat.
          </Alert>
        ) : null}
        {sasaran.tingkat.length > 0 ? (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, mb: 2 }}>
            <PemilihSaringan sasaran={sasaran} saringan={saringan} onUbah={(pilih) => { setSaringan(pilih); setPage(0); }} />
            {saringan ? (
              <Typography variant="caption" color="text.secondary" role="status">
                {saringan.jenis === 'tingkat'
                  ? `Menampilkan agenda untuk tingkat ${saringan.label}. Agenda khusus satu kelas tidak ikut; pilih kelasnya.`
                  : `Menampilkan agenda untuk kelas ${saringan.label}.`}
              </Typography>
            ) : null}
          </Box>
        ) : null}

        <ToolbarKalender
          label={tampilanTahun ? String(tahun) : namaBulan}
          namaRentang={tampilanTahun ? 'Tahun' : 'Bulan'}
          refJudul={judulRef}
          tampilan={tampilan}
          onTampilan={gantiTampilan}
          onSebelumnya={() => (tampilanTahun ? pindahTahun(-1) : pindahBulan(geserBulan(bulan, -1)))}
          onBerikutnya={() => (tampilanTahun ? pindahTahun(1) : pindahBulan(geserBulan(bulan, 1)))}
          onHariIni={() => pindahBulan(bulanIni)}
        />

        {tampilanTahun ? (
          <>
            <KisiTahun
              tahun={tahun}
              hariIni={hariIni}
              hari={penandaTahun.hari}
              jumlahBulan={penandaTahun.jumlahBulan}
              sel={sel}
              satuan="agenda"
              namaHari={namaHari}
              terkunci={kunci.terkunci || mengirim}
              memuat={memuatKalender && !daftar.isError}
              galat={daftar.isError ? (daftar.error?.message || PESAN_MUAT_GAGAL) : ''}
              labelMemuat="Memuat agenda"
              onCobaLagi={muatUlangDaftar}
              onBukaBulan={pilihBulan}
              onPilihHari={pilihHari}
            />
            <LegendaKalender />
            {daftar.data && daftar.data.length === 0 && !kata && !memuatKalender ? (
              <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
                {`Belum ada agenda pada ${tahun}.`}
              </Typography>
            ) : null}
            {kata && daftar.data && !memuatKalender && batang.length === 0 ? (
              <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
                Tidak ada agenda yang cocok.
              </Typography>
            ) : null}
          </>
        ) : tampilanBulan ? (
          <>
            <KalenderAgenda
              bulan={bulan}
              batang={batang}
              sel={sel}
              hariIni={hariIni}
              memuat={memuatKalender && !daftar.isError}
              galat={daftar.isError ? (daftar.error?.message || PESAN_MUAT_GAGAL) : ''}
              terkunci={kunci.terkunci || mengirim}
              teksPola={peringatanPola ?? undefined}
              onCobaLagi={muatUlangDaftar}
              onTambah={bukaTambah}
              onPilihBatang={bukaBatang}
            />
            <LegendaKalender />
            {daftar.data && daftar.data.length === 0 && !kata && !memuatKalender ? (
              <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
                {`Belum ada agenda pada ${namaBulan}.`}
              </Typography>
            ) : null}
            {kata && daftar.data && !memuatKalender && batang.length === 0 ? (
              <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
                Tidak ada agenda yang cocok.
              </Typography>
            ) : null}
          </>
        ) : (
          <>
            {liburNasional.length > 0 ? (
              <Alert severity="info" sx={{ mb: 2 }}>
                {`Libur nasional ${namaBulan}: `
                  + `${liburNasional.map((l) => `${formatTanggal(l.tanggal)} (${l.judul ?? 'Libur nasional'})`).join('; ')}. `
                  + 'Bila sekolah tetap masuk, tambah agenda berjenis "Tetap masuk pada hari libur".'}
              </Alert>
            ) : null}

            <Box ref={wadahDaftar}>
            <AgendaTable
              agenda={tersaring}
              page={page}
              rowsPerPage={rowsPerPage}
              handleChangePage={(_e, baru) => setPage(baru)}
              handleChangeRowsPerPage={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
              handleEdit={(butir) => bukaDialogAgenda(butir, null)}
              handleDelete={mintaHapus}
              isLoading={!daftar.data && !daftar.isError}
              errorMessage={daftar.isError ? (daftar.error?.message || PESAN_MUAT_GAGAL) : ''}
              onCobaLagi={muatUlangDaftar}
              pesanKosong={kata ? 'Tidak ada agenda yang cocok' : `Belum ada agenda pada ${namaBulan}`}
              nonaktif={kunci.terkunci || mengirim}
              sasaran={sasaran}
              bisaUbah={(butir) => !terkunciLampau(butir)}
            />
            </Box>
          </>
        )}
      </ParentCard>

      {dialog?.jenis === 'agenda' ? (
        <DialogAgenda
          agenda={dialog.agenda}
          awal={dialog.awal}
          mengirim={mengirim}
          terkunci={kunci.terkunci}
          galat={galat}
          sasaran={sasaran}
          memuatSasaran={!sasaranKueri.data && !sasaranKueri.isError}
          galatSasaran={sasaranKueri.isError ? (sasaranKueri.error?.message || PESAN_MUAT_GAGAL) : ''}
          sasaranHilang={sasaranHilang}
          onMuatSasaran={() => sasaranKueri.refetch()}
          onSimpan={simpanDariDialog}
          onHapus={(agenda) => { setDialog(null); mintaHapus(agenda); }}
          // Galat simpan milik dialog; dikosongkan agar tidak muncul di halaman sesudah Batal atau Escape.
          onTutup={() => { setDialog(null); setGalat(''); kembaliKePemicu(); }}
        />
      ) : null}

      {dialog?.jenis === 'terkunci' ? (
        <DialogAgendaTerkunci
          agenda={dialog.agenda}
          sasaran={sasaran}
          onTutup={() => { setDialog(null); kembaliKePemicu(); }}
        />
      ) : null}

      {dialog?.jenis === 'detail' ? (
        <DialogDetailKalender
          batang={dialog.batang}
          nonaktif={kunci.terkunci || mengirim}
          onTetapMasuk={bukaTetapMasuk}
          onTutup={() => { setDialog(null); kembaliKePemicu(); }}
        />
      ) : null}

      {dialog?.jenis === 'hari' ? (
        <DialogHariTahun
          ymd={dialog.ymd}
          butir={dialog.butir}
          petunjuk={terkunciLampau({ tanggal_mulai: dialog.ymd })
            ? 'Pilih agenda untuk dilihat.'
            : 'Pilih agenda untuk dilihat atau diubah, atau tambah agenda baru pada hari ini.'}
          labelTambah={terkunciLampau({ tanggal_mulai: dialog.ymd }) ? undefined : 'Tambah agenda'}
          nonaktif={kunci.terkunci || mengirim}
          onPilih={(butir) => bukaBatang(butir.ref.resource)}
          onTambah={() => bukaTambah({ tanggal_mulai: dialog.ymd, tanggal_selesai: dialog.ymd })}
          onTutup={() => { setDialog(null); kembaliKePemicu(); }}
        />
      ) : null}

      {akanDihapus ? (
        <DialogKonfirmasi
          buka
          judul="Hapus agenda ini?"
          isi={`${judulAgendaTampil(akanDihapus.judul)}. Sesudah dihapus, tanggalnya kembali mengikuti pola mingguan dan libur nasional.`}
          tombol="Hapus"
          sibuk={mengirim}
          onKonfirmasi={() => kirim({ aksi: 'hapus', id: akanDihapus.id })}
          onTutup={() => { setAkanDihapus(null); kembaliKePemicu(); }}
        />
      ) : null}

      {menungguAlasan ? (
        <DialogAlasanLampau
          hapus={menungguAlasan.aksi === 'hapus'}
          sibuk={mengirim}
          onKonfirmasi={(alasan) => kirim({ ...menungguAlasan, alasan })}
          // Dialog agenda yang memintanya tetap terbuka di bawah; fokus kembali ke pemicu hanya bila tidak ada dialog lagi.
          onTutup={() => { setMenungguAlasan(null); if (!dialog) kembaliKePemicu(); }}
        />
      ) : null}
    </PageContainer>
  );
};

DaftarAgenda.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
};

const AgendaList = () => {
  const userId = useSelector((state) => state.user.userId);
  // Akun berganti tanpa muat ulang halaman: seluruh keadaan halaman dibuang.
  return <DaftarAgenda key={userId} userId={userId} />;
};

export default AgendaList;
