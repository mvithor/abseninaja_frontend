// Beban Mengajar: jam pelajaran per minggu tiap guru dan yang belum beres. Satu layar untuk Waka Kurikulum dan Admin
// Sekolah; hanya admin yang mendapat tautan ke halaman admin.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { Link as RouterLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Button, Chip, MenuItem, Skeleton, Typography,
} from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import SemesterKosong from 'src/components/semester-kosong/SemesterKosong';
import axiosInstance from 'src/utils/axiosInstance';
import { AngkaRingkas, KartuBagian } from '../agenda-akademik/KerangkaLaporan';
import { GalatKartu } from '../kepala-sekolah/komponen/KartuDashboard';
import { useArahkanBilaTerlarang } from '../kepala-sekolah/usePenggunaKepsek';
import {
  OPSI_KUERI_BEBAN, PENJELASAN_JP, PERAN_BEBAN, PESAN_GAGAL, ambilBeban, ambilSemesterBeban, kunciBeban, kunciSemesterBeban,
} from './apiBebanMengajar';
import DaftarBaris from './DaftarBaris';
import DaftarGuru from './DaftarGuru';

const ADMIN = 'admin-sekolah';
const AKAR_ADMIN = '/dashboard/admin-sekolah';

const TAUTAN_ADMIN = Object.freeze([
  { label: 'Guru mata pelajaran', ke: `${AKAR_ADMIN}/guru-mapel` },
  { label: 'Jadwal pelajaran', ke: `${AKAR_ADMIN}/jadwal-mapel` },
]);

const nilai = (n) => n ?? '-';

export const PESAN_TANPA_RIWAYAT = 'Semester tidak aktif: penugasan ditampilkan menurut data yang tersimpan sekarang, tanpa riwayat perubahan.';

const angkaRingkasan = (r) => [
  { label: 'Guru', nilai: nilai(r.jumlahGuru) },
  { label: 'Total JP per minggu', nilai: nilai(r.totalJp) },
  { label: 'Guru tanpa jam', nilai: nilai(r.guruTanpaJam), bantu: '0 JP pada semester ini' },
  { label: 'Tanpa pengampu', nilai: nilai(r.tanpaPengampu), bantu: 'mapel per kelas' },
  { label: 'Tanpa jadwal', nilai: nilai(r.tanpaJadwal), bantu: 'mapel per kelas dan guru' },
];

const SubBagian = ({ judul, kosong, baris }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography component="h4" variant="subtitle2" fontWeight={600} sx={{ mb: 0.5 }}>{judul}</Typography>
    {baris.length ? <DaftarBaris label={judul} baris={baris} /> : (
      <Typography variant="body2" color="text.secondary">{kosong}</Typography>
    )}
  </Box>
);

SubBagian.propTypes = {
  judul: PropTypes.string.isRequired, kosong: PropTypes.string.isRequired, baris: PropTypes.arrayOf(PropTypes.object).isRequired,
};

const Isi = ({ data }) => (
  <>
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
      <Typography variant="subtitle1" component="h2" fontWeight={600}>{`Semester ${data.semester.label}`}</Typography>
      {data.semester.tidakAktif && <Chip size="small" label="Tidak aktif" />}
    </Box>
    {data.semester.tidakAktif && <Alert severity="info">{PESAN_TANPA_RIWAYAT}</Alert>}
    <KartuBagian judul="Ringkasan">
      <AngkaRingkas butir={angkaRingkasan(data.ringkasan)} />
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>{PENJELASAN_JP}</Typography>
    </KartuBagian>
    {/* `key` semester: pencarian dan baris yang terbuka kembali ke awal saat semester berganti. */}
    <DaftarGuru key={data.semester.id ?? 'aktif'} daftar={data.guru} />
    <KartuBagian judul="Belum beres">
      <Box sx={{ display: 'grid', gap: 2.5, minWidth: 0 }}>
        <SubBagian
          judul="Tanpa pengampu"
          kosong="Tidak ada mapel tanpa pengampu."
          baris={data.tanpaPengampu.map((b) => ({ kunci: b.kunci, utama: b.mapel, keterangan: `Kelas ${b.kelas}` }))}
        />
        <SubBagian
          judul="Tanpa jadwal"
          kosong="Tidak ada mapel tanpa jadwal."
          baris={data.tanpaJadwal.map((b) => ({ kunci: b.kunci, utama: b.mapel, keterangan: `Kelas ${b.kelas}, ${b.guru}` }))}
        />
      </Box>
    </KartuBagian>
  </>
);

Isi.propTypes = { data: PropTypes.object.isRequired };

const LayarBeban = ({ peran, userId }) => {
  const admin = peran === ADMIN;
  // null = belum dipilih: server memakai semester aktif.
  const [dipilih, setDipilih] = useState(null);
  const semester = useQuery({
    queryKey: kunciSemesterBeban(userId, peran),
    queryFn: ({ signal }) => ambilSemesterBeban(axiosInstance, peran, signal),
    enabled: Boolean(userId),
    ...OPSI_KUERI_BEBAN,
  });
  const kueri = useQuery({
    queryKey: kunciBeban(userId, peran, dipilih),
    queryFn: ({ signal }) => ambilBeban(axiosInstance, peran, dipilih, signal),
    enabled: Boolean(userId),
    ...OPSI_KUERI_BEBAN,
  });
  useArahkanBilaTerlarang(kueri.isError ? kueri.error : null);

  const galat = kueri.isError ? (kueri.error?.info ?? { jenis: 'gagal', pesan: PESAN_GAGAL, bisaCobaLagi: true }) : null;
  const daftar = semester.data ?? [];
  const idTampil = dipilih ?? kueri.data?.semester?.id ?? daftar.find((s) => s.aktif)?.id;
  const nilaiPemilih = daftar.some((s) => s.id === idTampil) ? idTampil : '';
  const judul = admin ? 'Beban mengajar' : 'Beban Mengajar';

  let badan;
  if (galat?.jenis === 'belum_tersedia') {
    badan = (
      <Box role="status" sx={{ py: 5, px: 2, textAlign: 'center', border: '1px dashed', borderColor: 'divider', borderRadius: '8px' }}>
        <Typography variant="body2" color="text.secondary">{galat.pesan}</Typography>
      </Box>
    );
  } else if (galat) {
    badan = <GalatKartu pesan={galat.pesan} onUlang={galat.bisaCobaLagi ? () => kueri.refetch() : undefined} />;
  } else if (!kueri.data) badan = <Skeleton variant="rounded" height={240} aria-label="Memuat beban mengajar" />;
  // Tanpa semester aktif: pemilih di atas tetap dapat membuka semester lain. `guru` = keterangan "tunggu admin".
  else if (!kueri.data.semester) badan = <SemesterKosong peran={admin ? 'admin' : 'guru'} />;
  else badan = <Isi data={kueri.data} />;

  return (
    <PageContainer title={judul} description="Jam pelajaran per minggu tiap guru dalam satu semester">
      <Box
        component="header"
        sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 2, mb: 2.5 }}
      >
        <Box sx={{ minWidth: 0, flex: '1 1 280px' }}>
          <Typography component="h1" variant={admin ? 'h2' : 'h4'} fontWeight={700}>{judul}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Jam pelajaran per minggu tiap guru dalam satu semester
          </Typography>
        </Box>
        {admin && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {TAUTAN_ADMIN.map((t) => (
              <Button key={t.ke} component={RouterLink} to={t.ke} variant="outlined" sx={{ minHeight: 44 }}>{t.label}</Button>
            ))}
          </Box>
        )}
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2, minWidth: 0 }}>
        {galat?.jenis !== 'belum_tersedia' && (
          <Box sx={{ width: { xs: '100%', sm: 320 } }}>
            <CustomTextField
              select
              fullWidth
              id="semester-beban"
              label="Semester"
              value={nilaiPemilih}
              onChange={(e) => setDipilih(e.target.value)}
              disabled={daftar.length === 0}
              slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
            >
              {!nilaiPemilih && <MenuItem value="">Pilih semester</MenuItem>}
              {daftar.map((s) => <MenuItem key={s.id} value={s.id}>{s.aktif ? `${s.label} (aktif)` : s.label}</MenuItem>)}
            </CustomTextField>
          </Box>
        )}
        {semester.isError && galat?.jenis !== 'belum_tersedia' && (
          <Alert severity="warning" action={<Button color="inherit" size="small" onClick={() => semester.refetch()}>Coba lagi</Button>}>
            Daftar semester belum dapat dimuat.
          </Alert>
        )}
        {badan}
      </Box>
    </PageContainer>
  );
};

LayarBeban.propTypes = {
  peran: PropTypes.oneOf(Object.keys(PERAN_BEBAN)).isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
};

const HalamanBebanMengajar = ({ peran }) => {
  const userId = useSelector((state) => state.user?.userId) ?? null;
  // Ganti akun memasang ulang layar: semester, pencarian, dan baris terbuka akun sebelumnya tidak terbawa.
  return <LayarBeban key={`${userId}-${peran}`} peran={peran} userId={userId} />;
};

HalamanBebanMengajar.propTypes = { peran: PropTypes.oneOf(Object.keys(PERAN_BEBAN)).isRequired };

export default HalamanBebanMengajar;
