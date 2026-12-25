import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Button, MenuItem, Skeleton, TablePagination, Typography,
} from '@mui/material';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import axiosInstance from 'src/utils/axiosInstance';
import KerangkaLaporan, { AngkaRingkas, KartuBagian } from './KerangkaLaporan';
import TabelLaporan from './TabelLaporan';
import {
  OPSI_KUERI_LAPORAN_KALENDER, PER_HALAMAN_MURID, ambilKehadiran, kunciKehadiran,
} from './apiLaporanKalender';
import {
  KETERANGAN_HARI_INI_MENUNGGU, PERAN, cakupanMurid, formatPersen, hadirTepatWaktu, keteranganTanpaPemindaian, namaKelas, pilihanKelas,
} from './aturanLaporanKalender';
import { formatTanggal } from './aturanAgenda';

export const PESAN_KEHADIRAN_KOSONG = 'Belum ada hari wajib yang dapat dihitung pada semester ini.';
export const PESAN_MURID_KOSONG = 'Tidak ada murid pada pilihan ini.';
export const KETERANGAN_HARI_WAJIB = 'Hari wajib adalah hari sekolah yang harus diikuti; di rekap kelas, hari wajib semua muridnya '
  + 'dijumlahkan. Hadir adalah hadir tepat waktu, sedangkan Terlambat dihitung terpisah. Persen hadir = (Hadir + Terlambat) dibagi '
  + 'hari wajib. Murid yang masuk atau keluar di tengah semester hanya dihitung selama ia menjadi murid, jadi hari wajibnya bisa '
  + 'lebih sedikit.';

const KOLOM_ANGKA = [
  { kunci: 'wajib', label: 'Hari wajib', angka: true, isi: (b) => b.hari_wajib },
  { kunci: 'hadir', label: 'Hadir', angka: true, isi: hadirTepatWaktu },
  { kunci: 'terlambat', label: 'Terlambat', angka: true, isi: (b) => b.terlambat },
  { kunci: 'izin', label: 'Izin', angka: true, isi: (b) => b.izin },
  { kunci: 'sakit', label: 'Sakit', angka: true, isi: (b) => b.sakit },
  { kunci: 'alpa', label: 'Alpa', angka: true, isi: (b) => b.alpa },
  { kunci: 'lainnya', label: 'Lainnya', angka: true, isi: (b) => b.lainnya },
  { kunci: 'kosong', label: 'Tanpa catatan', angka: true, isi: (b) => b.tanpa_catatan },
  { kunci: 'persen', label: 'Persen hadir', angka: true, isi: (b) => formatPersen(b.persen_hadir) },
];

const KOLOM_KELAS = [
  { kunci: 'kelas', label: 'Kelas', isi: namaKelas },
  { kunci: 'murid', label: 'Murid', angka: true, isi: (b) => b.jumlah_siswa },
  ...KOLOM_ANGKA,
];
const KOLOM_MURID = [
  { kunci: 'nama', label: 'Nama murid', isi: (b) => b.nama || '-' },
  { kunci: 'kelas', label: 'Kelas', isi: namaKelas },
  ...KOLOM_ANGKA,
];

const angkaTotalKehadiran = (data, murid) => [
  { label: 'Murid', nilai: data.total.jumlah_siswa },
  { label: 'Hari sekolah', nilai: data.hari_sekolah, bantu: `menurut kalender sekolah${keteranganTanpaPemindaian(data)}` },
  { label: 'Alpa', nilai: data.total.alpa, bantu: `jumlah hari, ${murid}` },
  { label: 'Persen hadir', nilai: formatPersen(data.total.persen_hadir), bantu: `${data.total.hadir} dari ${data.total.hari_wajib} hari wajib` },
];

const LaporanKehadiran = ({
  peran, userId, semesterId, tingkatId, namaTingkat,
}) => {
  // Guru hanya melihat kelas walinya (ditentukan server).
  const wali = peran === 'guru';
  const tingkat = wali ? null : tingkatId ?? null;
  const [rincian, setRincian] = useState('kelas');
  const [kelasId, setKelasId] = useState('');
  const [halaman, setHalaman] = useState(0);
  const murid = rincian === 'murid';
  // Akun, peran, semester, atau tingkat berganti: kelas dan halaman lama bukan milik tampilan itu. Nilai efektif dipakai pada
  // render yang sama, sehingga tidak ada kueri untuk pasangan yang lama.
  const identitas = JSON.stringify([userId ?? null, peran, semesterId ?? null, tingkat]);
  const [identitasLama, setIdentitasLama] = useState(identitas);
  const berganti = identitasLama !== identitas;
  if (berganti) {
    setIdentitasLama(identitas);
    setKelasId('');
    setHalaman(0);
  }
  const kelasAktif = berganti ? '' : kelasId;
  const halamanAktif = berganti ? 0 : halaman;
  const pilihan = {
    semesterId, tingkatId: tingkat, rincian, kelasId: murid ? kelasAktif || null : null, halaman: murid ? halamanAktif + 1 : null,
  };
  // Dengan kelas terpilih hanya `kelas_id` yang dikirim, jadi `total` dan `kelas` jawabannya mencakup seluruh sekolah. Ringkasan
  // dan pilihan kelas tingkat diambil dari rekap kelas, dengan kunci yang sama seperti tampilan Per kelas: biasanya sudah ada di
  // tembolok, paling banyak satu permintaan.
  const lepasTingkat = tingkat !== null && pilihan.kelasId !== null;
  const pilihanRekap = { semesterId, tingkatId: tingkat, rincian: 'kelas' };
  const rekap = useQuery({
    queryKey: kunciKehadiran(userId, peran, pilihanRekap),
    queryFn: ({ signal }) => ambilKehadiran(axiosInstance, peran, pilihanRekap, signal),
    enabled: Boolean(userId) && lepasTingkat,
    ...OPSI_KUERI_LAPORAN_KALENDER,
  });
  const kueri = useQuery({
    queryKey: kunciKehadiran(userId, peran, pilihan),
    queryFn: ({ signal }) => ambilKehadiran(axiosInstance, peran, pilihan, signal),
    enabled: Boolean(userId),
    // Saat pindah halaman atau kelas, daftar lama tetap tampil; tidak pernah lintas akun, semester, atau tingkat.
    placeholderData: (lama, kueriLama) => {
      const sejenis = kueriLama && kueriLama.queryKey[1] === userId && kueriLama.queryKey[4] === (semesterId ?? null)
        && kueriLama.queryKey[5] === tingkat && kueriLama.queryKey[6] === rincian;
      if (!sejenis) return undefined;
      // Jawaban satu kelas yang ditahan mencakup seluruh sekolah: ditandai supaya tidak dibaca sebagai ringkasan tingkat.
      return tingkat !== null && kueriLama.queryKey[7] !== null ? { ...lama, seluruhSekolah: true } : lama;
    },
    ...OPSI_KUERI_LAPORAN_KALENDER,
  });

  // Jumlah murid dapat menyusut di server: halaman dijepit ke halaman terakhir yang ada, lalu dimuat ulang.
  const jumlahMurid = kueri.isPlaceholderData ? undefined : kueri.data?.murid?.total_data;
  const halamanTerakhir = jumlahMurid === undefined ? null : Math.max(0, Math.ceil(jumlahMurid / PER_HALAMAN_MURID) - 1);
  if (murid && halamanTerakhir !== null && halamanAktif > halamanTerakhir) setHalaman(halamanTerakhir);

  // Rekap yang gagal atau tanpa angka ditampilkan kerangka seperti pada tampilan Per kelas.
  const kueriTampil = lepasTingkat && (rekap.isError || rekap.data?.total === null) ? rekap : kueri;

  const lihatKelas = () => {
    setRincian('kelas');
    setKelasId('');
    setHalaman(0);
  };
  const lihatMurid = (id) => {
    setRincian('murid');
    setKelasId(id ?? '');
    setHalaman(0);
  };

  return (
    <Box sx={{ display: 'grid', gap: 2, minWidth: 0 }}>
      <Box role="group" aria-label="Tampilan kehadiran" sx={{ display: 'flex', gap: 1 }}>
        <Button variant={murid ? 'outlined' : 'contained'} aria-pressed={!murid} onClick={lihatKelas}>Per kelas</Button>
        <Button variant={murid ? 'contained' : 'outlined'} aria-pressed={murid} onClick={() => lihatMurid(kelasId)}>Per murid</Button>
      </Box>

      <KerangkaLaporan kueri={kueriTampil} peran={peran}>
        {(data) => {
          // Sumber angka tingkat: rekap bila jawaban yang tampil mencakup seluruh sekolah; tanpa rekap tidak ada angka.
          const seluruhSekolah = tingkat !== null && (kueri.isPlaceholderData ? Boolean(data.seluruhSekolah) : lepasTingkat);
          const sumber = seluruhSekolah ? rekap.data : data;
          const ringkas = sumber?.total ? sumber : null;
          const waktu = ringkas ?? data;
          // Selagi rekap belum ada, hanya kelas terpilih yang ditawarkan, supaya isian tetap menyebut namanya.
          const opsiKelas = pilihanKelas(ringkas ? ringkas.kelas : data.kelas.filter((k) => k.kelas_id === kelasId));
          const cakupan = cakupanMurid({
            wali, kelasWali: data.kelas_wali, tingkatId: tingkat, namaTingkat,
          });
          return (
            <>
              {(waktu.sementara || waktu.hari_ini_menunggu === true) && (
                <Alert severity="info">
                  {waktu.hari_ini_menunggu === true
                    ? `Semester masih berjalan dan angka masih dapat berubah. ${KETERANGAN_HARI_INI_MENUNGGU}`
                    : `Semester masih berjalan. Angka dihitung sampai ${formatTanggal(waktu.sampai)} dan masih dapat berubah.`}
                </Alert>
              )}
              {wali && data.kelas_wali && (
                <Typography variant="body2" color="text.secondary">{`Kelas wali: ${namaKelas(data.kelas_wali)}`}</Typography>
              )}
              <KartuBagian judul={cakupan.judul}>
                {ringkas
                  ? <AngkaRingkas butir={angkaTotalKehadiran(ringkas, cakupan.murid)} />
                  : <Skeleton variant="rounded" height={64} aria-label="Memuat ringkasan" />}
              </KartuBagian>
              {!murid && (
                <KartuBagian judul={wali ? 'Rekap kelas' : 'Rekap per kelas'}>
                  {data.kelas.length === 0 ? <Alert severity="info">{PESAN_KEHADIRAN_KOSONG}</Alert> : (
                    <TabelLaporan
                      label="Kehadiran per kelas"
                      kolom={[...KOLOM_KELAS, {
                        kunci: 'aksi',
                        label: 'Rincian',
                        isi: (k) => (k.kelas_id === null ? '-' : (
                          <Button size="small" onClick={() => lihatMurid(wali ? '' : k.kelas_id)} aria-label={`Lihat murid ${namaKelas(k)}`}>Lihat murid</Button>
                        )),
                      }]}
                      baris={data.kelas}
                      kunciBaris={(k, i) => `${k.kelas_id}-${i}`}
                    />
                  )}
                </KartuBagian>
              )}
              {murid && data.murid && (
                <KartuBagian judul="Rincian per murid">
                  {!wali && (
                    <Box sx={{ maxWidth: 260, mb: 1.5 }}>
                      <CustomTextField
                        select
                        fullWidth
                        id="kelas-laporan"
                        label="Kelas"
                        value={kelasId}
                        onChange={(e) => lihatMurid(e.target.value)}
                        slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
                      >
                        <MenuItem value="">Semua kelas</MenuItem>
                        {opsiKelas.map((k) => <MenuItem key={k.id} value={k.id}>{k.nama}</MenuItem>)}
                      </CustomTextField>
                    </Box>
                  )}
                  {data.murid.total_data === 0 ? <Alert severity="info">{PESAN_MURID_KOSONG}</Alert> : (
                    <>
                      <TabelLaporan label="Kehadiran per murid" kolom={KOLOM_MURID} baris={data.murid.data} kunciBaris={(m) => m.siswa_id} />
                      <TablePagination
                        component="div"
                        count={data.murid.total_data}
                        page={Math.min(halaman, halamanTerakhir ?? halaman)}
                        rowsPerPage={PER_HALAMAN_MURID}
                        rowsPerPageOptions={[PER_HALAMAN_MURID]}
                        onPageChange={(_e, baru) => setHalaman(baru)}
                        labelDisplayedRows={({ from, to, count }) => `${from} sampai ${to} dari ${count}`}
                      />
                    </>
                  )}
                </KartuBagian>
              )}
              <Typography variant="caption" color="text.secondary">{KETERANGAN_HARI_WAJIB}</Typography>
            </>
          );
        }}
      </KerangkaLaporan>
    </Box>
  );
};

LaporanKehadiran.propTypes = {
  peran: PropTypes.oneOf(Object.keys(PERAN)).isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  semesterId: PropTypes.string,
  tingkatId: PropTypes.number,
  namaTingkat: PropTypes.string,
};

export default LaporanKehadiran;
