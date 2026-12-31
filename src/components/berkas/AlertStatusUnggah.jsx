import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, Stack, Typography } from '@mui/material';
import { IconListCheck, IconRefresh, IconSend } from '@tabler/icons-react';
import AlertOtomatis from '../alerts/AlertOtomatis';
import { pesanGalatMuatUlang, tentukanAksiHasilTidakPasti } from './muatUlangDaftar';

/**
 * Menampilkan status proses ulang otomatis (`onStatus` dari `kirimUnggah`) dan galat unggahan
 * hasil `analisisGalatUnggah` / `ekstrakInfoGalatUnggah`.
 *
 * - Untuk `hasilTidakPasti` (jaringan putus, batas waktu, 500/504/524/5xx non-JSON):
 *   - Di halaman dengan daftar aktif (`daftarAktifDiHalaman={true}`): meminta memuat ulang daftar
 *     sungguhan (galat tidak ditelan) sebelum membuka "Kirim Ulang".
 *   - Di halaman tanpa daftar aktif (`daftarAktifDiHalaman={false}`): meminta membuka halaman daftar
 *     terlebih dahulu agar tidak mengklaim data sudah dimuat ulang.
 * - Untuk `perluMuatUlang` (409 `SEMESTER_BERUBAH`): menampilkan tombol muat ulang data bila
 *   `onMuatUlang` diberikan; tanpa itu hanya meminta mengirim kembali. Halaman tidak pernah dimuat
 *   ulang seluruhnya, agar isian dan berkas yang belum tersimpan tidak hilang.
 * - Pesan galat muat ulang memakai teks Indonesia tetap (`pesanGalatMuatUlang`).
 */
export default function AlertStatusUnggah({
  statusUnggah = null,
  galatUnggah = null,
  labelDaftar = 'daftar',
  daftarAktifDiHalaman = false,
  sedangMengirim = false,
  onTutup,
  onPeriksaDaftar,
  onMuatUlang,
  onCobaLagi,
  onStatusPeriksaBerubah,
  sx,
}) {
  const [sudahMuatUlang, setSudahMuatUlang] = useState(false);
  const [sedangMuatUlang, setSedangMuatUlang] = useState(false);
  const [galatMuatUlang, setGalatMuatUlang] = useState('');

  useEffect(() => {
    setSudahMuatUlang(false);
    setSedangMuatUlang(false);
    setGalatMuatUlang('');
    onStatusPeriksaBerubah?.(false);
  }, [galatUnggah, onStatusPeriksaBerubah]);

  const tampilStatus =
    sedangMengirim &&
    statusUnggah &&
    (statusUnggah.tahap === 'menunggu_ulang' ||
      (statusUnggah.tahap === 'mengirim' && statusUnggah.percobaan > 1)) &&
    statusUnggah.pesan;

  const tampilGalat = Boolean(galatUnggah && !galatUnggah.dibatalkan && galatUnggah.pesan);

  if (!tampilStatus && !tampilGalat) return null;

  const labelKapital = labelDaftar.charAt(0).toUpperCase() + labelDaftar.slice(1);
  const sibuk = sedangMengirim || sedangMuatUlang;

  const adaOnMuatUlang = typeof onMuatUlang === 'function';

  // Tidak pernah memuat ulang seluruh halaman: isian dan berkas yang belum tersimpan akan hilang.
  const tanganiMuatUlang = async () => {
    if (!adaOnMuatUlang) return;
    setSedangMuatUlang(true);
    setGalatMuatUlang('');
    try {
      await onMuatUlang();
      setSudahMuatUlang(true);
      onStatusPeriksaBerubah?.(true);
    } catch (err) {
      setSudahMuatUlang(false);
      onStatusPeriksaBerubah?.(false);
      setGalatMuatUlang(pesanGalatMuatUlang(err));
    } finally {
      setSedangMuatUlang(false);
    }
  };

  const aksiTidakPasti = tentukanAksiHasilTidakPasti({
    daftarAktifDiHalaman,
    sudahMuatUlang,
    adaGalatMuatUlang: Boolean(galatMuatUlang),
    adaOnPeriksaDaftar: typeof onPeriksaDaftar === 'function',
    adaOnMuatUlang,
    adaOnCobaLagi: typeof onCobaLagi === 'function',
  });

  return (
    <Stack spacing={1.5} sx={{ mb: 2, ...sx }}>
      {tampilStatus ? (
        <AlertOtomatis severity="info" durasi={0} onTutup={() => {}}>
          {statusUnggah.pesan}
        </AlertOtomatis>
      ) : null}

      {tampilGalat ? (
        <AlertOtomatis
          severity={galatUnggah.hasilTidakPasti || galatUnggah.perluMuatUlang ? 'warning' : 'error'}
          durasi={0}
          tombolTutup={Boolean(onTutup)}
          onTutup={onTutup || (() => {})}
        >
          <Typography variant="body2">{galatUnggah.pesan}</Typography>

          {galatUnggah.hasilTidakPasti ? (
            <Box sx={{ mt: 1 }}>
              <Typography variant="caption" display="block" sx={{ mb: 1 }}>
                {aksiTidakPasti.klaimSudahMuatUlang
                  ? `Data sudah dimuat ulang. Jika belum tercatat di ${labelDaftar}, kirim ulang unggahan.`
                  : daftarAktifDiHalaman
                    ? `Periksa ${labelDaftar} dan muat ulang data terlebih dahulu sebelum mengirim ulang agar tidak terjadi duplikasi.`
                    : `Daftar tidak tampil di halaman ini. Buka ${labelDaftar} terlebih dahulu untuk memastikan data belum tersimpan agar tidak terjadi duplikasi.`}
              </Typography>
              {galatMuatUlang ? (
                <Typography variant="caption" color="error" display="block" sx={{ mb: 1 }}>
                  {galatMuatUlang}
                </Typography>
              ) : null}
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {aksiTidakPasti.tampilTombolBukaDaftar ? (
                  <Button
                    size="small"
                    variant={daftarAktifDiHalaman ? 'outlined' : 'contained'}
                    color={daftarAktifDiHalaman ? 'inherit' : 'warning'}
                    startIcon={<IconListCheck size={15} />}
                    onClick={onPeriksaDaftar}
                    disabled={sibuk}
                  >
                    {daftarAktifDiHalaman ? `Periksa ${labelKapital}` : `Buka ${labelKapital}`}
                  </Button>
                ) : null}
                {aksiTidakPasti.tampilTombolMuatUlang ? (
                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    startIcon={<IconRefresh size={15} />}
                    onClick={tanganiMuatUlang}
                    disabled={sibuk}
                  >
                    {sedangMuatUlang ? 'Memuat Ulang...' : 'Muat Ulang Data'}
                  </Button>
                ) : null}
                {aksiTidakPasti.tampilTombolKirimUlang ? (
                  <Button
                    size="small"
                    variant="contained"
                    color="warning"
                    startIcon={<IconSend size={15} />}
                    onClick={onCobaLagi}
                    disabled={sibuk}
                  >
                    Kirim Ulang
                  </Button>
                ) : null}
              </Stack>
            </Box>
          ) : galatUnggah.perluMuatUlang && !adaOnMuatUlang ? (
            <Typography variant="caption" display="block" sx={{ mt: 1 }}>
              Periksa isian, lalu kirim kembali formulir.
            </Typography>
          ) : galatUnggah.perluMuatUlang ? (
            <Box sx={{ mt: 1 }}>
              {galatMuatUlang ? (
                <Typography variant="caption" color="error" display="block" sx={{ mb: 1 }}>
                  {galatMuatUlang}
                </Typography>
              ) : sudahMuatUlang ? (
                <Typography variant="caption" display="block" sx={{ mb: 1 }}>
                  Data sudah dimuat ulang. Periksa isian, lalu kirim kembali formulir.
                </Typography>
              ) : null}
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<IconRefresh size={15} />}
                onClick={tanganiMuatUlang}
                disabled={sibuk}
              >
                {sedangMuatUlang ? 'Memuat Ulang...' : 'Muat Ulang Data'}
              </Button>
            </Box>
          ) : galatUnggah.dapatDiulangManual && typeof onCobaLagi === 'function' ? (
            <Box sx={{ mt: 1 }}>
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<IconSend size={15} />}
                onClick={onCobaLagi}
                disabled={sibuk}
              >
                Kirim Ulang
              </Button>
            </Box>
          ) : null}
        </AlertOtomatis>
      ) : null}
    </Stack>
  );
}

AlertStatusUnggah.propTypes = {
  statusUnggah: PropTypes.shape({
    tahap: PropTypes.string,
    percobaan: PropTypes.number,
    pesan: PropTypes.string,
  }),
  galatUnggah: PropTypes.shape({
    pesan: PropTypes.string,
    dibatalkan: PropTypes.bool,
    hasilTidakPasti: PropTypes.bool,
    perluMuatUlang: PropTypes.bool,
    dapatDiulangManual: PropTypes.bool,
  }),
  labelDaftar: PropTypes.string,
  daftarAktifDiHalaman: PropTypes.bool,
  sedangMengirim: PropTypes.bool,
  onTutup: PropTypes.func,
  onPeriksaDaftar: PropTypes.func,
  onMuatUlang: PropTypes.func,
  onCobaLagi: PropTypes.func,
  onStatusPeriksaBerubah: PropTypes.func,
  sx: PropTypes.object,
};
