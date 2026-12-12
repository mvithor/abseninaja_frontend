// Murid Perlu Perhatian (K3, paket DK-A): tiga daftar (absen beruntun, absen tinggi, terlambat berulang), satu halaman
// (25 baris) per panggilan, dan dialog Tindak Lanjut. Nama murid hanya tampil di layar ini. Tanpa tombol ekspor.
import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import {
  Alert, Box, Button, Tab, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs, Typography,
} from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import { tanggalKeYMD, ymdKeTanggal } from 'src/components/forms/pemilih/formatPemilih';
import axiosInstance from 'src/utils/axiosInstance';
import { pemicuYangDicatat, pulihkanFokus } from 'src/apps/admin-sekolah/agenda-akademik/Kalender/fokus';
import {
  OPSI_KUERI_NAMA, ambilPerhatian, kunciPerhatian, pesanGalatKueri,
} from 'src/apps/kepala-sekolah/apiKepalaSekolah';
import {
  BATAS_TANGGAL, JENIS_PERHATIAN, LIMIT_PERHATIAN, PESAN_SEMESTER_BELUM_DIATUR, jenisPerhatianAman, pesanRentang, rentangUntukKirim,
  bolehHalamanBerikutnya, semesterBelumDiatur, susunDaftarPerhatian, tanggalTampil,
} from 'src/apps/kepala-sekolah/aturanKepalaSekolah';
import { useArahkanBilaTerlarang, usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import useBuangDaftarBernamaSaatLepas from 'src/apps/kepala-sekolah/useBuangDaftarBernamaSaatLepas';
import DialogTindakLanjut from 'src/apps/kepala-sekolah/DialogTindakLanjut';
import KartuDashboard from 'src/apps/kepala-sekolah/komponen/KartuDashboard';
import ChipTema from 'src/apps/kepala-sekolah/komponen/ChipTema';

const BANTU_PRIVASI = 'Isi kasus BK tidak ditampilkan di sini. Hanya hitungan.';
const KOSONG = 'Tidak ada murid pada daftar ini untuk rentang yang dipilih.';

const StatusTindakLanjut = ({ baris }) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
    <ChipTema label={baris.statusLabel} warna={baris.statusWarna} />
    {baris.tanggalTindakLanjut && (
      <Typography variant="caption" color="text.secondary">{tanggalTampil(baris.tanggalTindakLanjut)}</Typography>
    )}
  </Box>
);

const TombolBuka = ({ baris, onBuka }) => (
  <Button
    size="small"
    variant="outlined"
    onClick={(e) => onBuka(baris, e.currentTarget)}
    aria-label={`Tindak lanjut ${baris.nama}`}
  >
    Tindak lanjut
  </Button>
);

export const MuridPerluPerhatianPage = () => {
  const { userId, hariIni, jabatanKecil } = usePenggunaKepsek();
  const aktif = Boolean(userId);
  // Nama murid hanya hidup selama layar ini terbuka: dibuang saat dilepas (kembali, POP, pindah portal, /forbidden).
  useBuangDaftarBernamaSaatLepas(userId);
  const awal = new URLSearchParams(useLocation().search).get('jenis');
  const [jenis, setJenis] = useState(() => jenisPerhatianAman(awal));
  const [halaman, setHalaman] = useState(1);
  const [draf, setDraf] = useState({ dari: null, sampai: null });
  const [rentang, setRentang] = useState(null);
  // Murid dipertahankan selama dialog menutup supaya isinya tidak berkedip; `terbuka` yang menentukan tampil.
  const [murid, setMurid] = useState(null);
  const [terbuka, setTerbuka] = useState(false);
  const [berhasil, setBerhasil] = useState('');
  const pemicu = useRef(null);
  const judulRef = useRef(null);

  const galatRentang = pesanRentang(draf, hariIni);
  const rentangSiapTerapkan = draf.dari && draf.sampai && galatRentang === null;

  const masukan = { jenis, halaman, limit: LIMIT_PERHATIAN, ...(rentang ?? {}) };
  const daftar = useQuery({
    queryKey: kunciPerhatian(userId, masukan),
    queryFn: ({ signal }) => ambilPerhatian(axiosInstance, masukan, signal),
    enabled: aktif,
    ...OPSI_KUERI_NAMA,
  });
  useArahkanBilaTerlarang(daftar.error);
  // Daftar lama tidak dirender bersama pesan galat (mis. audit akses gagal): nama tidak ditampilkan.
  const isi = daftar.data && !daftar.isError ? susunDaftarPerhatian(daftar.data) : null;

  const buka = (baris, pemicuEl) => {
    pemicu.current = pemicuYangDicatat(pemicuEl);
    setBerhasil('');
    setMurid({ siswaId: baris.siswaId, nama: baris.nama, kelas: baris.kelas });
    setTerbuka(true);
  };
  // Dialog sudah tertutup sepenuhnya (berhasil, ditutup, atau galat): fokus kembali ke pemicu, atau ke judul bila baris hilang.
  const pulihkan = () => {
    if (!pulihkanFokus(pemicu.current)) judulRef.current?.focus();
    pemicu.current = null;
    // Murid dibersihkan setelah transisi tutup selesai, bukan saat tombol ditekan (isi dialog tidak berkedip).
    setMurid(null);
  };

  const ubahJenis = (_e, nilai) => { setJenis(jenisPerhatianAman(nilai)); setHalaman(1); };
  const ubahDraf = (kunci) => (nilai) => setDraf((lama) => ({ ...lama, [kunci]: tanggalKeYMD(nilai) }));
  const terapkan = () => {
    const siap = rentangUntukKirim(draf, hariIni);
    if (!siap) return;
    setRentang(siap);
    setHalaman(1);
  };
  const hapusRentang = () => { setDraf({ dari: null, sampai: null }); setRentang(null); setHalaman(1); };

  const kartuHasil = (
      <KartuDashboard
        judul={JENIS_PERHATIAN.find((j) => j.nilai === jenis)?.label ?? 'Daftar'}
        meta={daftar.data?.meta}
        memuat={daftar.isLoading}
        galat={pesanGalatKueri(daftar)}
        onUlang={() => daftar.refetch()}
        tinggiMuat={200}
      >

        {isi && semesterBelumDiatur(daftar.data.meta) && (
          <Alert severity="info" sx={{ mb: 2 }}>{PESAN_SEMESTER_BELUM_DIATUR}</Alert>
        )}
        {isi && isi.baris.length === 0 && <Typography variant="body2">{KOSONG}</Typography>}

        {isi && isi.baris.length > 0 && (
          <>
            {/* Lebar sempit: kartu bertumpuk, tanpa gulir mendatar. */}
            <Box component="ul" sx={{ display: { xs: 'grid', md: 'none' }, gap: 1.5, m: 0, p: 0, listStyle: 'none' }}>
              {isi.baris.map((b) => (
                <Box component="li" key={b.siswaId} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '8px', p: 1.5, display: 'grid', gap: 0.75 }}>
                  <Typography variant="subtitle2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>{b.nama}</Typography>
                  <Typography variant="body2">{b.kelas}</Typography>
                  <Typography variant="body2">
                    {b.keteranganJumlah}
                    {b.persenAlpa ? `, alpa ${b.persenAlpa}` : ''}
                    {b.bulan ? `, bulan ${b.bulan}` : ''}
                  </Typography>
                  <StatusTindakLanjut baris={b} />
                  <Box><TombolBuka baris={b} onBuka={buka} /></Box>
                </Box>
              ))}
            </Box>
            <TableContainer sx={{ display: { xs: 'none', md: 'block' } }}>
              <Table size="small" aria-label={JENIS_PERHATIAN.find((j) => j.nilai === jenis)?.label}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Nama</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Kelas</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Jumlah</TableCell>
                    {jenis === 'tinggi' && <TableCell sx={{ fontWeight: 600 }}>Persen alpa</TableCell>}
                    <TableCell sx={{ fontWeight: 600 }}>Tindak lanjut</TableCell>
                    <TableCell><Box component="span" sx={{ position: 'absolute', left: -9999 }}>Aksi</Box></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {isi.baris.map((b) => (
                    <TableRow key={b.siswaId}>
                      <TableCell sx={{ overflowWrap: 'anywhere' }}>{b.nama}</TableCell>
                      <TableCell>{b.kelas}</TableCell>
                      <TableCell>{b.keteranganJumlah}{b.bulan ? `, ${b.bulan}` : ''}</TableCell>
                      {jenis === 'tinggi' && <TableCell>{b.persenAlpa}</TableCell>}
                      <TableCell><StatusTindakLanjut baris={b} /></TableCell>
                      <TableCell align="right"><TombolBuka baris={b} onBuka={buka} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </>
        )}

        {isi && (halaman > 1 || isi.adaHalamanBerikutnya) && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 2 }}>
            <Button variant="outlined" size="small" disabled={halaman <= 1 || daftar.isFetching} onClick={() => setHalaman((n) => Math.max(1, n - 1))}>
              Sebelumnya
            </Button>
            <Typography variant="body2">{`Halaman ${halaman}`}</Typography>
            <Button variant="outlined" size="small" disabled={!bolehHalamanBerikutnya(isi.adaHalamanBerikutnya, halaman) || daftar.isFetching} onClick={() => setHalaman((n) => n + 1)}>
              Berikutnya
            </Button>
          </Box>
        )}
      </KartuDashboard>
  );

  return (
    <PageContainer title="Murid Perlu Perhatian" description={`Daftar murid yang perlu perhatian ${jabatanKecil}`}>
      <Box component="header" sx={{ mb: 2.5 }}>
        <Typography component="h1" variant="h4" fontWeight={700} tabIndex={-1} ref={judulRef} sx={{ outline: 'none' }}>
          Murid Perlu Perhatian
        </Typography>
        <Typography variant="body2" color="text.secondary">{BANTU_PRIVASI}</Typography>
      </Box>

      {berhasil && <Alert severity="success" role="status" sx={{ mb: 2 }} onClose={() => setBerhasil('')}>{berhasil}</Alert>}

      <Tabs
        value={jenis}
        onChange={ubahJenis}
        variant="scrollable"
        scrollButtons="auto"
        aria-label="Jenis daftar murid perlu perhatian"
        sx={{ mb: 2, borderBottom: '1px solid', borderColor: 'divider' }}
      >
        {JENIS_PERHATIAN.map((j) => (
          <Tab
            key={j.nilai}
            value={j.nilai}
            label={j.label}
            id={`tab-perhatian-${j.nilai}`}
            aria-controls={`panel-perhatian-${j.nilai}`}
            sx={{ fontWeight: 500 }}
          />
        ))}
      </Tabs>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 1.5, mb: 2 }}>
        <Box sx={{ width: { xs: '100%', sm: 200 } }}>
          <PemilihTanggal
            id="perhatian-dari"
            name="dari"
            label="Dari"
            value={ymdKeTanggal(draf.dari) ?? null}
            onChange={ubahDraf('dari')}
            minDate={ymdKeTanggal(BATAS_TANGGAL.min)}
            maxDate={ymdKeTanggal(hariIni)}
          />
        </Box>
        <Box sx={{ width: { xs: '100%', sm: 200 } }}>
          <PemilihTanggal
            id="perhatian-sampai"
            name="sampai"
            label="Sampai"
            value={ymdKeTanggal(draf.sampai) ?? null}
            onChange={ubahDraf('sampai')}
            minDate={ymdKeTanggal(BATAS_TANGGAL.min)}
            maxDate={ymdKeTanggal(hariIni)}
          />
        </Box>
        <Box sx={{ display: 'flex', gap: 1, pt: { sm: 0.5 } }}>
          <Button variant="contained" onClick={terapkan} disabled={!rentangSiapTerapkan}>Terapkan rentang</Button>
          <Button variant="outlined" color="inherit" onClick={hapusRentang} disabled={!rentang && !draf.dari && !draf.sampai}>
            Hapus rentang
          </Button>
        </Box>
      </Box>
      {(draf.dari || draf.sampai) && galatRentang && (
        <Alert severity="warning" sx={{ mb: 2 }}>{galatRentang}</Alert>
      )}
      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 2 }}>
        Rentang tanggal opsional: isi keduanya atau kosongkan keduanya, paling lama 400 hari, tidak melewati hari ini.
        Tanpa rentang, server memakai rentang bawaan.
      </Typography>

      {/* Tiga wadah panel dengan id tetap supaya setiap aria-controls punya target; isi hanya panel aktif. */}
      {JENIS_PERHATIAN.map((j) => (
        <Box
          key={j.nilai}
          role="tabpanel"
          id={`panel-perhatian-${j.nilai}`}
          aria-labelledby={`tab-perhatian-${j.nilai}`}
          hidden={j.nilai !== jenis}
        >
          {j.nilai === jenis && kartuHasil}
        </Box>
      ))}

      <DialogTindakLanjut
        userId={userId}
        buka={terbuka}
        murid={murid}
        onTutup={() => setTerbuka(false)}
        onBerhasil={(pesan) => { setBerhasil(pesan); setTerbuka(false); }}
        onSelesaiTutup={pulihkan}
      />
    </PageContainer>
  );
};

export default MuridPerluPerhatianPage;
