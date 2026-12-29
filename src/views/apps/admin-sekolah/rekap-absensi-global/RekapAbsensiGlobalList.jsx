import { useState, useEffect, useRef } from 'react';
import {
  Dialog,
  DialogContent,
  Button,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  MenuItem,
  Stack,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Typography,
  DialogTitle,
  Alert,
} from '@mui/material';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { DataGrid } from '@mui/x-data-grid'; 
import Grid from "@mui/material/Grid";
import { muatPustakaPdf, galatMuatPdf, galatBuatPdf } from 'src/utils/pustakaPdf';
import { rekamSesi } from 'src/utils/cacheSesi';
import { JALUR_KOP, amankanHtml, ambilKop, ambilKopPdf, htmlKop, kopMemuatNama, siapGambar, tempelKop } from 'src/utils/kopLaporan';
import axiosInstance from 'src/utils/axiosInstance';
import Alerts from 'src/components/alerts/Alerts';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import { format } from 'date-fns';
import { id as localeIndonesia } from 'date-fns/locale/id';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import RekapAbsensiGlobalTable from 'src/apps/admin-sekolah/rekap-absensi-global/RekapAbsensiGlobalTable';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import { LOCALE_TEKS_DATAGRID } from './localeTeksDataGrid';
import { KETERANGAN_HARI_INI_MENUNGGU } from 'src/apps/agenda-akademik/aturanLaporanKalender';
import { opsiRekapKelas } from 'src/apps/admin-sekolah/opsiDropdown';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { sekarangSekolah, tanggalSekolah } from 'src/utils/waktuSekolah';

// Fungsi untuk mendapatkan tanggal awal dan akhir bulan berjalan di sekolah
const awalBulan = (zona) => {
  const now = tanggalSekolah(zona);
  return new Date(now.getFullYear(), now.getMonth(), 1);
};

const akhirBulan = (zona) => {
  const now = tanggalSekolah(zona);
  return new Date(now.getFullYear(), now.getMonth() + 1, 0);
};

const JALUR_MUAT = {
  laporan: '/api/v1/admin-sekolah/rekap/laporan',
  absensi: '/api/v1/admin-sekolah/rekap/generate-absensi-tanggal',
};
// `menunggu`: server menandai hari ini belum dihitung (sampai jam pulang). Server lama tidak mengirim kuncinya.
const LAPORAN_KOSONG = { siswa: [], namaSekolah: '', namaKelas: '', menunggu: false };
const ABSENSI_KOSONG = { tanggalArray: [], rekap: [], menunggu: false };
const catatanMenunggu = <Alert severity="info" sx={{ mb: 2 }}>{KETERANGAN_HARI_INI_MENUNGGU}</Alert>;

// Lebar kop pada PDF (mm): lebar A4 dikurangi tepi 15 mm kiri dan kanan.
const LEBAR_KOP_PDF = 180;

const statusColor = (v) => {
  if (v === '✔') return 'green';     // Hadir
  if (v === 'T')  return '#1976d2';  // Terlambat
  if (v === 'I')  return 'orange';   // Izin
  if (v === 'S')  return 'red';      // Sakit
  return 'gray';                     // Tanpa Keterangan / kosong
};

const RekapAbsensiList = () => {
  const zona = useSchoolTimezone();
  const getStartOfMonth = () => awalBulan(zona);
  const getEndOfMonth = () => akhirBulan(zona);
  const [modalOpen, setModalOpen] = useState(false);
  const user = useSelector((state) => state.user); 
  const [modalType, setModalType] = useState('');
  // Data tiap jenis dialog terpisah: jawaban satu jenis tidak pernah mengisi yang lain.
  const [laporan, setLaporan] = useState(LAPORAN_KOSONG);
  const [absensi, setAbsensi] = useState(ABSENSI_KOSONG);
  const [startDate, setStartDate] = useState(getStartOfMonth()); 
  const [endDate, setEndDate] = useState(getEndOfMonth()); 
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [kelasId, setKelasId] = useState(null);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState('');
  const [galatMuat, setGalatMuat] = useState('');
  // Nomor permintaan yang berlaku: jawaban bernomor lama (kelas, rentang, atau dialog sebelumnya) dibuang.
  const nomorMuat = useRef(0);
  const [downloadFormat, setDownloadFormat] = useState('pdf');
  // Pustaka PDF dimuat saat tombol ditekan (bukan di entri aplikasi); tombol dinonaktifkan selama memuat.
  const [isMemuatPdf, setIsMemuatPdf] = useState(false);
  // Galat ekspor ditampilkan sebagai alert DI DALAM dialog (halaman di belakang dialog aria-hidden): { tahap, pesan, tawarkanMuatUlang }.
  const [galatEkspor, setGalatEkspor] = useState(null);
  // Ekspor PDF yang sedang berjalan: { dibatalkan }. Dibatalkan saat data diganti atau dimuat ulang, dialog ditutup, atau
  // halaman dilepas; hasil yang terlambat dibuang.
  const eksporAktif = useRef(null);

  const batalkanEkspor = () => {
    if (eksporAktif.current) eksporAktif.current.dibatalkan = true;
    eksporAktif.current = null;
    setIsMemuatPdf(false);
    setGalatEkspor(null);
  };

  useEffect(() => () => {
    nomorMuat.current += 1;
    if (eksporAktif.current) eksporAktif.current.dibatalkan = true;
  }, []);

  // Fetch data kelas
  const { data: kelasRekap = [], isLoading, isError } = useQuery(opsiRekapKelas(axiosInstance));

  // Memuat data dialog yang terbuka saja: satu permintaan, dipanggil dari aksi pengguna.
  const muat = async (jenis, idKelas, mulai, akhir) => {
    const nomor = ++nomorMuat.current;
    setLaporan(LAPORAN_KOSONG);
    setAbsensi(ABSENSI_KOSONG);
    setGalatMuat('');
    // Ekspor dan tawaran "Coba lagi" milik data lama: keduanya gugur begitu data diganti.
    batalkanEkspor();
    const lengkap = Boolean(idKelas && mulai && akhir);
    setIsFetching(lengkap);
    if (!lengkap) return;
    // Nama kelas milik data yang diminta, diambil dari daftar kelas di layar; ikut tersimpan bersama datanya.
    const namaKelas = kelasRekap.find((k) => k.kelas_id === idKelas)?.nama_kelas || '';
    try {
      const params = { kelasId: idKelas, startDate: format(mulai, 'yyyy-MM-dd'), endDate: format(akhir, 'yyyy-MM-dd') };
      const { data } = await axiosInstance.get(JALUR_MUAT[jenis], { params });
      if (nomor !== nomorMuat.current) return;
      const menunggu = data?.hari_ini_menunggu === true;
      if (jenis === 'laporan') {
        setLaporan({ siswa: data.data || [], namaSekolah: data.namaSekolah || 'Nama Sekolah Tidak Diketahui', namaKelas, menunggu });
      } else {
        setAbsensi({ tanggalArray: data?.tanggalArray || [], rekap: data?.rekap || [], menunggu });
      }
    } catch {
      if (nomor !== nomorMuat.current) return;
      setGalatMuat(jenis === 'laporan' ? 'Gagal mengambil data laporan.' : 'Gagal mengambil data absensi.');
    }
    setIsFetching(false);
  };

  const muatUlang = () => muat(modalType, kelasId, startDate, endDate);

  const ubahMulai = (tanggal) => {
    setStartDate(tanggal);
    muat(modalType, kelasId, tanggal, endDate);
  };

  const ubahAkhir = (tanggal) => {
    setEndDate(tanggal);
    muat(modalType, kelasId, startDate, tanggal);
  };

  const handleOpenModal = (type, id) => {
    setModalType(type);
    setKelasId(id);
    setModalOpen(true);
    muat(type, id, startDate, endDate);
  };

  const handleFilter = () => {
    if (!startDate || !endDate) {
      setError('Lengkapi tanggal mulai dan tanggal akhir.');
      setTimeout(() => setError(''), 3000);
      return;
    }
    muatUlang();
  };

  // Unduh laporan
  const handleDownload = () => {
    if (laporan.siswa.length === 0) {
      setGalatEkspor({ tahap: 'data', pesan: 'Tidak ada data untuk diunduh', tawarkanMuatUlang: false });
      return;
    }
    setGalatEkspor(null);
    if (downloadFormat === 'csv') downloadCSV();
    else if (downloadFormat === 'pdf') unduhPDF();
    else if (downloadFormat === 'print') printReport();
  };

  const formatDate = (date) => date ? new Date(date).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" }) : "";

  // CSV
  const downloadCSV = () => {
    const fileName = `Laporan_Absensi_${formatDate(startDate)}_sampai_${formatDate(endDate)}.csv`;
    const header = `No, Nama Murid, Total Hadir, Total Terlambat, Total Sakit, Total Izin, Total Tanpa Keterangan\n`;
    const rows = laporan.siswa.map((siswa, index) => {
      const hadir = siswa.hadir ?? siswa.kehadiran ?? 0;
      const terlambat = siswa.terlambat ?? 0;
      const sakit = siswa.sakit ?? 0;
      const izin = siswa.izin ?? 0;
      const tk = siswa.tanpa_keterangan ?? siswa.alpa ?? 0;
      return `${index + 1},${siswa.nama_siswa},${hadir},${terlambat},${sakit},${izin},${tk}`;
    });
    const csvContent = "data:text/csv;charset=utf-8," + header + rows.join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // PDF: pustaka dimuat sesuai permintaan. Data dan sesi dipotret saat klik; bila dialog ditutup, halaman dilepas, atau sesi
  // berganti selama impor berjalan, hasilnya dibuang diam-diam dan doc.save tidak dipanggil.
  const unduhPDF = async () => {
    if (eksporAktif.current) return;
    const masihSahSesi = rekamSesi();
    const ekspor = { dibatalkan: false };
    eksporAktif.current = ekspor;
    const berlaku = () => !ekspor.dibatalkan && masihSahSesi();
    const potret = {
      siswaData: laporan.siswa, namaSekolah: laporan.namaSekolah, namaKelas: laporan.namaKelas, menunggu: laporan.menunggu,
      startDate, endDate, adminName: user?.name,
    };
    setGalatEkspor(null);
    setIsMemuatPdf(true);
    try {
      // Kop diambil bersamaan dengan pustaka; gagal atau lambat berarti PDF tanpa kop.
      const janjiKop = ambilKopPdf(axiosInstance, JALUR_KOP.admin, LEBAR_KOP_PDF);
      let pustaka;
      try {
        pustaka = await muatPustakaPdf();
      } catch (err) {
        if (berlaku()) {
          console.error(err);
          setGalatEkspor(galatMuatPdf(err));
        }
        return;
      }
      const kopSurat = await janjiKop;
      if (!berlaku()) return;
      try {
        downloadPDF(pustaka.jsPDF, pustaka.autoTable, potret, berlaku, kopSurat);
      } catch (err) {
        console.error(err);
        if (berlaku()) setGalatEkspor(galatBuatPdf());
      }
    } finally {
      if (!ekspor.dibatalkan && eksporAktif.current === ekspor) {
        eksporAktif.current = null;
        setIsMemuatPdf(false);
      }
    }
  };

  const downloadPDF = (jsPDF, autoTable, { siswaData, namaSekolah, namaKelas, menunggu, startDate, endDate, adminName: namaAdmin }, berlaku, kopSurat) => {
    const doc = new jsPDF();
    const adminName = namaAdmin || "Admin Tidak Diketahui";
    const formatTanggalPdf = (tanggal, pola) => format(tanggal, pola, { locale: localeIndonesia });
    const tanggalRekap = `${formatTanggalPdf(startDate, "dd MMMM yyyy")} - ${formatTanggalPdf(endDate, "dd MMMM yyyy")}`;
    const currentDate = formatTanggalPdf(sekarangSekolah(zona), "dd MMMM yyyy HH:mm");

    // Kop hanya di halaman pertama; judul dan isi di bawahnya turun setinggi kop. Tanpa kop geserannya 0.
    const geser = kopSurat ? kopSurat.tinggi + 4 : 0;
    if (kopSurat) tempelKop(doc, kopSurat, 15, 10);

    doc.setFontSize(16);
    doc.text("Laporan Absensi", 105, 15 + geser, { align: "center" });

    doc.setFontSize(12);
    // Nama sekolah yang sudah ada di kop tidak diulang; baris sesudahnya naik tanpa celah.
    const identitas = [
      ...(kopMemuatNama(kopSurat, namaSekolah) ? [] : [`Nama Sekolah: ${namaSekolah}`]),
      ...(namaKelas ? [`Kelas: ${namaKelas}`] : []),
      `Admin: ${adminName}`,
      `Periode Rekap: ${tanggalRekap}`,
      ...(menunggu ? [KETERANGAN_HARI_INI_MENUNGGU] : []),
    ];
    identitas.forEach((teks, i) => doc.text(teks, 15, 25 + geser + 7 * i));

    const tableColumn = ["No", "Nama Murid", "Total Hadir", "Total Terlambat", "Total Sakit", "Total Izin", "Total Tanpa Keterangan"];
    const tableRows = siswaData.map((siswa, index) => {
      const hadir = siswa.hadir ?? siswa.kehadiran ?? 0;
      const terlambat = siswa.terlambat ?? 0;
      const sakit = siswa.sakit ?? 0;
      const izin = siswa.izin ?? 0;
      const tk = siswa.tanpa_keterangan ?? siswa.alpa ?? 0;
      return [index + 1, siswa.nama_siswa, hadir, terlambat, sakit, izin, tk];
    });

    const addFooter = (doc) => {
      doc.setFontSize(10);
      doc.text(`Diunduh pada: ${currentDate}`, 15, doc.internal.pageSize.height - 10);
    };

    let isFirstPage = true;

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 24 + 7 * identitas.length + geser,
      theme: "striped",
      headStyles: { fillColor: [0, 102, 204], textColor: [255, 255, 255], halign: "center" },
      alternateRowStyles: { fillColor: [240, 240, 240] },
      margin: { top: 15 },
      didDrawPage: function (data) {
        if (!isFirstPage) data.settings.startY = 15;
        isFirstPage = false;
        addFooter(doc); 
      },
      columnStyles: {
        0: { halign: "center" }, // No
        2: { halign: "center" }, // Hadir
        3: { halign: "center" }, // Terlambat
        4: { halign: "center" }, // Sakit
        5: { halign: "center" }, // Izin
        6: { halign: "center" }, // TK
      },
    });

    addFooter(doc);
    const fileName = `Laporan_Absensi_${tanggalRekap.replace(/\s/g, "_")}.pdf`;
    if (!berlaku()) return;
    doc.save(fileName);
  };

  // Print
  const printReport = async () => {
    // Jendela dibuka selagi masih di dalam klik (sebelum menunggu kop) supaya tidak diblokir peramban.
    const printWindow = window.open('', '', 'width=800,height=600');
    if (!printWindow) return;
    const masihSahSesi = rekamSesi();
    const kop = await ambilKop(axiosInstance, JALUR_KOP.admin);
    if (printWindow.closed) return;
    // Akun berganti selagi menunggu: data akun lama tidak ditulis.
    if (!masihSahSesi()) {
      printWindow.close();
      return;
    }
    printWindow.document.write('<html><head><title>Laporan Absensi</title></head><body>');
    printWindow.document.write(htmlKop(kop));
    printWindow.document.write('<h2>Laporan Absensi</h2>');
    if (laporan.namaKelas) printWindow.document.write(`<p>Kelas: ${amankanHtml(laporan.namaKelas)}</p>`);
    if (laporan.menunggu) printWindow.document.write(`<p>${KETERANGAN_HARI_INI_MENUNGGU}</p>`);
    printWindow.document.write('<table border="1" cellspacing="0" cellpadding="5">');
    printWindow.document.write('<tr><th>No</th><th>Nama Murid</th><th>Total Hadir</th><th>Total Terlambat</th><th>Total Sakit</th><th>Total Izin</th><th>Total Tanpa Keterangan</th></tr>');

    laporan.siswa.forEach((siswa, index) => {
      const hadir = siswa.hadir ?? siswa.kehadiran ?? 0;
      const terlambat = siswa.terlambat ?? 0;
      const sakit = siswa.sakit ?? 0;
      const izin = siswa.izin ?? 0;
      const tk = siswa.tanpa_keterangan ?? siswa.alpa ?? 0;
      // Semua isian dari server di-escape: jendela cetak berjalan di dalam sesi admin.
      const [nama, ...angka] = [siswa.nama_siswa, hadir, terlambat, sakit, izin, tk].map(amankanHtml);
      printWindow.document.write(`<tr>
        <td>${index + 1}</td>
        <td>${nama}</td>
        ${angka.map((n) => `<td>${n}</td>`).join('\n        ')}
      </tr>`);
    });

    printWindow.document.write('</table></body></html>');
    printWindow.document.close();
    // Logo harus sudah terurai sebelum dialog cetak dibuka.
    if (kop?.logo) await siapGambar(printWindow.document.querySelector('img'));
    printWindow.print();
  };

  // Tutup modal
  const bersihkanModal = () => {
    batalkanEkspor();
    nomorMuat.current += 1;
    setIsFetching(false);
    setGalatMuat('');
    setModalOpen(false);
    setLaporan(LAPORAN_KOSONG);
    setAbsensi(ABSENSI_KOSONG);
  };

  const handleCloseModal = () => {
    bersihkanModal();
    setStartDate(getStartOfMonth());
    setEndDate(getEndOfMonth());
  };

  const closeModal = () => {
    bersihkanModal();
    setStartDate(getStartOfMonth());
    setEndDate(getEndOfMonth());
  };

  // Galat muat tampil di dalam dialog, menggantikan tabel, supaya tidak terbaca sebagai data kosong.
  const galatDialog = (
    <Alert severity="error" role="alert" action={<Button color="inherit" size="small" onClick={muatUlang}>Coba lagi</Button>}>
      {galatMuat}
    </Alert>
  );

  return (
    <PageContainer title="Rekap Absensi" description="Lihat data laporan dan absensi murid berdasarkan kelas.">
      <ParentCard title="Rekap Absensi">
        <Alerts error={error} />
        <RekapAbsensiGlobalTable
          kelasRekap={kelasRekap}
          page={page}
          rowsPerPage={rowsPerPage}
          handleChangePage={(e, newPage) => setPage(newPage)}
          handleChangeRowsPerPage={(e) => setRowsPerPage(parseInt(e.target.value, 10))}
          handleLaporan={(id) => handleOpenModal('laporan', id)}
          handleAbsensi={(id) => handleOpenModal('absensi', id)}
          isLoading={isLoading}
          isError={isError}
        />

        {/* Modal */}
        <Dialog open={modalOpen} onClose={closeModal} maxWidth="xl" fullWidth>
          <DialogTitle align="center">
            {modalType === 'laporan' ? 'Data Laporan Absensi' : 'Data Absensi Per Tanggal'}
          </DialogTitle>
          <DialogContent>
          {modalType === 'laporan' ? (
            <>
              {/* Filter */}
              <Grid container spacing={2} alignItems="center" mb={4} mt={2}>
                <Grid size={{ xs: 12, sm: 3 , md: 3 }}>
                  <CustomFormLabel sx={{ mt: 1 }}>Tanggal Mulai</CustomFormLabel>
                  <PemilihTanggal value={startDate} onChange={ubahMulai} />
                </Grid>
                <Grid size={{ xs: 12, sm: 3 , md: 3 }}>
                  <CustomFormLabel sx={{ mt: 1 }}>Tanggal Akhir</CustomFormLabel>
                  <PemilihTanggal value={endDate} onChange={ubahAkhir} />
                </Grid>
                <Grid size={{ xs: 12, sm: 2 , md: 2 }} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <CustomFormLabel sx={{ mt: 1 }}>Pilih Format</CustomFormLabel>
                  <CustomSelect
                    value={downloadFormat}
                    onChange={(e) => setDownloadFormat(e.target.value)}
                    fullWidth
                    sx={{ '& select': { padding: '8px' } }}
                  >
                    <MenuItem value="csv">CSV</MenuItem>
                    <MenuItem value="pdf">PDF</MenuItem>
                    <MenuItem value="print">Print</MenuItem>
                  </CustomSelect>
                </Grid>
                <Grid size={{ xs: 12, sm: 2 , md: 2 }} mt={4} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <Button variant="contained" color="primary" onClick={handleDownload} loading={isFetching} disabled={isMemuatPdf} fullWidth>
                    {isMemuatPdf ? 'Menyiapkan PDF...' : 'Unduh Laporan'}
                  </Button>
                </Grid>
              </Grid>

              {galatEkspor && (
                <Alert
                  severity="error"
                  role="alert"
                  sx={{ mb: 2 }}
                  action={
                    <Stack direction="row" spacing={1}>
                      {galatEkspor.tahap !== 'data' && (
                        <Button color="inherit" size="small" onClick={unduhPDF}>
                          Coba lagi
                        </Button>
                      )}
                      {galatEkspor.tawarkanMuatUlang && (
                        <Button color="inherit" size="small" onClick={() => window.location.reload()}>
                          Muat ulang halaman
                        </Button>
                      )}
                    </Stack>
                  }
                >
                  {galatEkspor.pesan}
                </Alert>
              )}

              {/* Tabel Laporan */}
              {galatMuat ? (
                galatDialog
              ) : isFetching ? (
                <CircularProgress />
              ) : (
                <>
                  {laporan.menunggu && catatanMenunggu}
                  <TableContainer component={Paper} variant="outlined">
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableCell><Typography variant="h6" sx={{ fontSize: '1rem' }}>No</Typography></TableCell>
                          <TableCell><Typography variant="h6" sx={{ fontSize: '1rem' }}>Nama Murid</Typography></TableCell>
                          <TableCell align='center'><Typography variant="h6" sx={{ fontSize: '1rem' }}>Total Hadir</Typography></TableCell>
                          <TableCell align='center'><Typography variant="h6" sx={{ fontSize: '1rem' }}>Total Terlambat</Typography></TableCell>
                          <TableCell align='center'><Typography variant="h6" sx={{ fontSize: '1rem' }}>Total Sakit</Typography></TableCell>
                          <TableCell align='center'><Typography variant="h6" sx={{ fontSize: '1rem' }}>Total Izin</Typography></TableCell>
                          <TableCell align='center'><Typography variant="h6" sx={{ fontSize: '1rem' }}>Total Tanpa Keterangan</Typography></TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {laporan.siswa.map((siswa, index) => {
                          const hadir = siswa.hadir ?? siswa.kehadiran ?? 0;
                          const terlambat = siswa.terlambat ?? 0;
                          const sakit = siswa.sakit ?? 0;
                          const izin = siswa.izin ?? 0;
                          const tk = siswa.tanpa_keterangan ?? siswa.alpa ?? 0;
                          return (
                            <TableRow key={`laporan-${index}`}>
                              <TableCell><Typography sx={{ fontSize: '1rem' }}>{index + 1}</Typography></TableCell>
                              <TableCell><Typography sx={{ fontSize: '1rem' }}>{siswa.nama_siswa || '-'}</Typography></TableCell>
                              <TableCell align='center'><Typography sx={{ fontSize: '1rem' }}>{hadir}</Typography></TableCell>
                              <TableCell align='center'><Typography sx={{ fontSize: '1rem' }}>{terlambat}</Typography></TableCell>
                              <TableCell align='center'><Typography sx={{ fontSize: '1rem' }}>{sakit}</Typography></TableCell>
                              <TableCell align='center'><Typography sx={{ fontSize: '1rem' }}>{izin}</Typography></TableCell>
                              <TableCell align='center'><Typography sx={{ fontSize: '1rem' }}>{tk}</Typography></TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </TableContainer>

                  <Stack direction="row" spacing={2} justifyContent="flex-start" mt={3}>
                    <Button variant="contained" color="primary" onClick={handleCloseModal}>
                      Kembali
                    </Button>
                  </Stack>
                </>
              )}
            </>
          ) : (
            <>
              {/* Legenda */}
              <Grid container spacing={2} mb={1}>
                <Grid size={{ xs: 12 }}>
                  <Typography variant="body2" sx={{ mb: 1 }}>
                    <strong>Legenda:</strong> ✔ = Hadir, T = Terlambat, I = Izin, S = Sakit, - = Tanpa Keterangan
                  </Typography>
                </Grid>
              </Grid>

              {/* Filter tanggal */}
              <Grid container spacing={2} mb={2}>
                <Grid size={{ xs: 12, md: 4 }}>
                  <CustomFormLabel>Tanggal Mulai</CustomFormLabel>
                  <PemilihTanggal value={startDate} onChange={ubahMulai} />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <CustomFormLabel>Tanggal Akhir</CustomFormLabel>
                  <PemilihTanggal value={endDate} onChange={ubahAkhir} />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <Button
                    variant="contained"
                    color="primary"
                    onClick={handleFilter}
                    disabled={!startDate || !endDate}
                    sx={{ mt: { xs: 3.5, md: 4.5 } }}
                  >
                    Terapkan
                  </Button>
                </Grid>
              </Grid>

              {galatMuat ? (
                galatDialog
              ) : isFetching ? (
                <CircularProgress />
              ) : (
                <>
                {absensi.menunggu && catatanMenunggu}
                <div style={{ height: 500, width: '100%' }}>
                  <DataGrid
                    localeText={LOCALE_TEKS_DATAGRID}
                    rows={absensi.rekap.map((siswa, idx) => {
                      const row = { id: idx, nama_siswa: siswa.nama_siswa };
                      const tanda = Array.isArray(siswa.absensi) ? siswa.absensi : [];
                      absensi.tanggalArray.forEach((tanggal, i) => {
                        // '' = tidak ada catatan (tampil kosong); '-' = Tanpa Keterangan. Selama hari ini menunggu jam pulang, sel
                        // yang null atau tidak dikirim juga kosong.
                        row[`tanggal_${i}`] = tanda[i] ?? (absensi.menunggu ? "" : "-");
                      });
                      return row;
                    })}
                    columns={[
                      {
                        field: 'nama_siswa',
                        headerName: 'Nama Murid',
                        width: 200,
                        renderHeader: () => (
                          <Typography sx={{ fontWeight: 'bold', fontSize: '1rem', textAlign: 'left' }}>
                            Nama Murid
                          </Typography>
                        ),
                      },
                      ...absensi.tanggalArray.map((tanggal, idx) => ({
                        field: `tanggal_${idx}`,
                        headerName: tanggal,
                        width: 100,
                        align: "center",
                        headerAlign: "center",
                        renderHeader: () => (
                          <Typography sx={{ fontWeight: 'bold', fontSize: '1rem', textAlign: 'center' }}>
                            {tanggal}
                          </Typography>
                        ),
                        renderCell: (params) => (
                          <Typography
                            sx={{
                              fontWeight: 'bold',
                              color: statusColor(params.value),
                              textAlign: 'center',
                              width: '100%',
                            }}
                          >
                            {params.value}
                          </Typography>
                        ),
                      })),
                    ]}
                    pageSize={10}
                    rowsPerPageOptions={[10, 20, 50]}
                    disableSelectionOnClick
                    autoHeight
                    sx={{
                      '& .MuiDataGrid-columnHeaders': {
                        backgroundColor: '#f5f5f5',
                        fontWeight: 'bold',
                      },
                      '& .MuiDataGrid-cell': {
                        borderBottom: '1px solid #ddd',
                      },
                      '& .MuiDataGrid-row:nth-of-type(odd)': {
                        backgroundColor: '#f9f9f9',
                      },
                    }}
                  />
                </div>
                </>
              )}
            </>
          )}
        </DialogContent>
        </Dialog>
      </ParentCard>
    </PageContainer>
  );
};

export default RekapAbsensiList;
