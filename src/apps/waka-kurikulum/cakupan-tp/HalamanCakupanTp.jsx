// Cakupan TP portal Waka Kurikulum: sejauh mana TP tiap mapel kelas sudah dicakup jurnal pengampunya. Baca saja, tanpa
// peringkat atau penilaian guru. Permintaan: dua daftar pemilih, satu per halaman daftar, satu per daftar TP yang dibuka.
// Nama guru tidak pernah masuk URL atau penyimpanan peramban.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Button, Chip, MenuItem, Skeleton, TablePagination, Typography,
} from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import axiosInstance from 'src/utils/axiosInstance';
import { fiturDinyatakanMati } from '../../../utils/sekolahSesi';
import { GalatKartu } from '../../kepala-sekolah/komponen/KartuDashboard';
import { GAYA_KARTU } from '../../kepala-sekolah/komponen/gaya';
import { useArahkanBilaTerlarang } from '../../kepala-sekolah/usePenggunaKepsek';
import {
  OPSI_KUERI_LAPORAN_KALENDER, ambilDaftarSemester, ambilDaftarTingkat, kunciSemesterLaporan, kunciTingkatLaporan,
} from '../../agenda-akademik/apiLaporanKalender';
import { labelSemester } from '../../agenda-akademik/aturanLaporanKalender';
import { PER_HALAMAN, ambilCakupan, kunciCakupan } from './apiCakupanTp';
import {
  CARA_MEMBACA, PESAN_KOSONG, PESAN_LAD_MATI, PESAN_TANPA_SEMESTER, offeringAdaTp,
} from './aturanCakupanTp';
import KartuCakupan from './KartuCakupan';
import DialogRincianTp from './DialogRincianTp';

export const JUDUL_CAKUPAN = 'Cakupan TP';
const PERAN = 'waka-kurikulum';

const Peringatan = ({ teks, onUlang }) => (
  <Alert severity="warning" action={<Button color="inherit" size="small" onClick={onUlang}>Coba lagi</Button>}>{teks}</Alert>
);

Peringatan.propTypes = { teks: PropTypes.string.isRequired, onUlang: PropTypes.func.isRequired };

/** Galat daftar pemilih yang perlu diberitahukan: penolakan akses tidak (halaman dialihkan). */
const perluDiberitahu = (kueri) => kueri.isError && kueri.error?.info?.jenis !== 'akses_ditolak';

export const IsiCakupanTp = ({ userId }) => {
  const ladMati = useSelector((state) => fiturDinyatakanMati(state.user, 'lad'));
  // null = belum dipilih: server memakai semester aktif.
  const [dipilih, setDipilih] = useState(null);
  const [tingkatPilihan, setTingkatPilihan] = useState('');
  const [halaman, setHalaman] = useState(0);
  const [dibuka, setDibuka] = useState(null);
  const tingkatId = tingkatPilihan === '' ? null : tingkatPilihan;

  const semester = useQuery({
    queryKey: kunciSemesterLaporan(userId, PERAN),
    queryFn: ({ signal }) => ambilDaftarSemester(axiosInstance, PERAN, signal),
    enabled: Boolean(userId),
    ...OPSI_KUERI_LAPORAN_KALENDER,
  });
  const tingkat = useQuery({
    queryKey: kunciTingkatLaporan(userId, PERAN),
    queryFn: ({ signal }) => ambilDaftarTingkat(axiosInstance, PERAN, signal),
    enabled: Boolean(userId),
    ...OPSI_KUERI_LAPORAN_KALENDER,
  });
  const pilihan = { semesterId: dipilih, tingkatId, halaman };
  const kueri = useQuery({
    queryKey: kunciCakupan(userId, pilihan),
    queryFn: ({ signal }) => ambilCakupan(axiosInstance, pilihan, signal),
    enabled: Boolean(userId),
    // Saat pindah halaman, daftar lama tetap tampil; tidak pernah lintas akun, semester, atau tingkat.
    placeholderData: (lama, kueriLama) => (
      kueriLama && kueriLama.queryKey[1] === userId && kueriLama.queryKey[3] === dipilih && kueriLama.queryKey[4] === tingkatId
        ? lama : undefined),
    ...OPSI_KUERI_LAPORAN_KALENDER,
  });
  useArahkanBilaTerlarang(semester.error, tingkat.error, kueri.isError ? kueri.error : null);

  // Jumlah mapel kelas dapat menyusut di server: halaman dijepit ke halaman terakhir yang ada, lalu dimuat ulang.
  const total = kueri.isPlaceholderData || kueri.isError ? undefined : kueri.data?.meta.total;
  if (total !== undefined && halaman > 0 && halaman * PER_HALAMAN >= total) {
    setHalaman(Math.max(0, Math.ceil(total / PER_HALAMAN) - 1));
  }

  const pilihanSemester = semester.data ?? [];
  const nilaiPemilih = dipilih ?? pilihanSemester.find((s) => s.aktif)?.id ?? '';
  const galat = kueri.isError ? (kueri.error?.info ?? { pesan: kueri.error?.message, bisaCobaLagi: true }) : null;
  const data = galat ? null : kueri.data;
  const semesterTampil = data?.meta.semester ?? null;

  return (
    // Ruang bawah: tombol pengaturan yang melayang tidak menutupi tombol halaman di ujung gulir.
    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2, minWidth: 0, pb: 9 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
        <Box sx={{ width: { xs: '100%', sm: 320 } }}>
          <CustomFormLabel htmlFor="semester-cakupan" sx={{ mt: 0 }}>Semester</CustomFormLabel>
          <CustomSelect
            fullWidth
            displayEmpty
            id="semester-cakupan"
            value={nilaiPemilih}
            onChange={(e) => { setDipilih(e.target.value); setHalaman(0); }}
            disabled={pilihanSemester.length === 0}
          >
            {!nilaiPemilih && <MenuItem value="">Pilih semester</MenuItem>}
            {pilihanSemester.map((s) => <MenuItem key={s.id} value={s.id}>{s.aktif ? `${s.label} (aktif)` : s.label}</MenuItem>)}
          </CustomSelect>
        </Box>
        <Box sx={{ width: { xs: '100%', sm: 220 } }}>
          <CustomFormLabel htmlFor="tingkat-cakupan" sx={{ mt: 0 }}>Tingkat</CustomFormLabel>
          <CustomSelect
            fullWidth
            displayEmpty
            id="tingkat-cakupan"
            value={tingkatPilihan}
            onChange={(e) => { setTingkatPilihan(e.target.value); setHalaman(0); }}
          >
            <MenuItem value="">Semua tingkat</MenuItem>
            {(tingkat.data ?? []).map((t) => <MenuItem key={t.id} value={t.id}>{t.nama}</MenuItem>)}
          </CustomSelect>
        </Box>
      </Box>
      {perluDiberitahu(semester) && (
        <Peringatan teks="Daftar semester belum dapat dimuat. Angka memakai semester aktif." onUlang={() => semester.refetch()} />
      )}
      {perluDiberitahu(tingkat) && <Peringatan teks="Daftar tingkat belum dapat dimuat." onUlang={() => tingkat.refetch()} />}

      <Box component="section" aria-label="Cara membaca angka" sx={GAYA_KARTU}>
        <Typography component="h2" variant="subtitle1" fontWeight={600} sx={{ mb: 0.5 }}>Cara membaca angka</Typography>
        <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
          {CARA_MEMBACA.map((teks) => (
            <Typography component="li" variant="body2" color="text.secondary" key={teks}>{teks}</Typography>
          ))}
        </Box>
      </Box>

      {galat && <GalatKartu pesan={galat.pesan} onUlang={galat.bisaCobaLagi ? () => kueri.refetch() : undefined} />}
      {!galat && !data && <Skeleton variant="rounded" height={160} aria-label="Memuat cakupan TP" />}
      {data && (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2 }} aria-busy={kueri.isFetching || undefined}>
          {semesterTampil && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
              <Typography variant="subtitle1" component="h2" fontWeight={600}>{`Semester ${labelSemester(semesterTampil)}`}</Typography>
              <Typography variant="body2" color="text.secondary">{`${data.meta.total} mapel kelas`}</Typography>
              {!semesterTampil.is_aktif && <Chip size="small" label="Bukan semester aktif" />}
            </Box>
          )}
          {!semesterTampil && <Alert severity="info">{PESAN_TANPA_SEMESTER}</Alert>}
          {ladMati && !data.data.some(offeringAdaTp) && <Alert severity="info">{PESAN_LAD_MATI}</Alert>}
          {semesterTampil && data.meta.total === 0 && <Alert severity="info">{PESAN_KOSONG}</Alert>}
          {data.data.map((o) => (
            <KartuCakupan key={o.offering_id} offering={o} onLihatTp={setDibuka} terkunci={kueri.isPlaceholderData} />
          ))}
          {data.meta.total > PER_HALAMAN && (
            <TablePagination
              component="div"
              count={data.meta.total}
              page={Math.min(halaman, Math.ceil(data.meta.total / PER_HALAMAN) - 1)}
              rowsPerPage={PER_HALAMAN}
              rowsPerPageOptions={[PER_HALAMAN]}
              onPageChange={(_e, baru) => setHalaman(baru)}
              labelDisplayedRows={({ from, to, count }) => `${from} sampai ${to} dari ${count}`}
            />
          )}
        </Box>
      )}
      {dibuka && semesterTampil && (
        <DialogRincianTp userId={userId} semesterId={semesterTampil.id} offering={dibuka} onTutup={() => setDibuka(null)} />
      )}
    </Box>
  );
};

IsiCakupanTp.propTypes = { userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]) };

const HalamanCakupanTp = () => {
  const userId = useSelector((state) => state.user?.userId) ?? null;
  return (
    <PageContainer title={JUDUL_CAKUPAN} description="Cakupan tujuan pembelajaran tiap mapel kelas dari jurnal guru">
      <Box component="header" sx={{ mb: 2.5 }}>
        <Typography component="h1" variant="h4" fontWeight={700}>{JUDUL_CAKUPAN}</Typography>
        <Typography variant="body2" color="text.secondary">
          Tujuan pembelajaran tiap mapel kelas yang sudah muncul di jurnal guru pengampu
        </Typography>
      </Box>
      {/* `key` akun: saringan, halaman, dan daftar TP yang terbuka tidak terbawa saat akun berganti. */}
      <IsiCakupanTp key={userId} userId={userId} />
    </PageContainer>
  );
};

export default HalamanCakupanTp;
