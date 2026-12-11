import { Fragment, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, CircularProgress, Link } from '@mui/material';
import { IconRefresh } from '@tabler/icons-react';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import { teksServerAman } from 'src/utils/hasilTidakPasti';
import { ringkasHasil } from './sinkron';
import { KALIMAT_KEPUTUSAN } from '../sambungan/kehadiranSambung';

/** Tombol "Perbarui dari Abseninaja". Selalu memaksa; nonaktif selama permintaan berjalan supaya tidak ganda. */
export function TombolSinkron({ sinkron, sx }) {
  if (!sinkron.aktif) return null;
  return (
    <Button
      variant="outlined"
      onClick={sinkron.perbarui}
      disabled={sinkron.memuat}
      startIcon={sinkron.memuat ? <CircularProgress size={16} color="inherit" /> : <IconRefresh size={18} />}
      sx={{ textTransform: 'none', minHeight: 40, ml: 0, ...sx }}
    >
      {sinkron.memuat ? 'Memperbarui' : 'Perbarui dari Abseninaja'}
    </Button>
  );
}
TombolSinkron.propTypes = { sinkron: PropTypes.object.isRequired, sx: PropTypes.object };

const alasanGalat = (error) => {
  if (!error.response) return 'Tidak dapat terhubung ke server atau server terlalu lama menjawab.';
  return teksServerAman(error.response.data?.msg) ?? 'Server belum dapat memprosesnya.';
};

const sambung = (teks) => (/[.!?]$/.test(teks) ? teks : `${teks}.`);

/** Nama kelas yang menunggu persetujuan, masing-masing menaut ke kelasnya; persetujuannya ada di halaman kelas itu. */
const daftarMenunggu = (daftar, kelasKini, onBukaKelas) => daftar.map((k, i) => (
  <Fragment key={k.id}>
    {i > 0 && ', '}
    {k.id === kelasKini ? `${k.nama} (kelas ini)` : (
      <Link component="button" type="button" onClick={() => onBukaKelas(k.id)} sx={{ font: 'inherit', fontWeight: 700, verticalAlign: 'baseline' }}>
        {k.nama}
      </Link>
    )}
  </Fragment>
));

/**
 * Keterangan hasil sinkron. Semuanya menetap (durasi 0) karena berisi hal yang perlu dibaca atau dilanjutkan; masing-
 * masing dapat ditutup dan muncul lagi bila ada jawaban baru. `kelasKini`: ID kelas yang sedang dibuka.
 */
export default function PanelSinkron({ sinkron, kelasKini, onBukaKelas }) {
  const [ditutup, setDitutup] = useState({});
  if (!sinkron.aktif) return null;
  const { hasil, galat, memuat } = sinkron;
  const r = ringkasHasil(hasil);
  // Hitungan kehadiran pada jawaban penuh hanya dikirim server yang menyalin kehadiran (28.5).
  const alasanMenunggu = hasil?.kehadiran ? KALIMAT_KEPUTUSAN.alasanMenungguRinci : KALIMAT_KEPUTUSAN.alasanMenunggu;

  const alert = (jenis, sumber, severity, isi, aksi) => (ditutup[jenis] === sumber ? null : (
    <AlertOtomatis
      key={jenis}
      severity={severity}
      durasi={0}
      onTutup={() => setDitutup((s) => ({ ...s, [jenis]: sumber }))}
      {...(aksi ? { action: aksi } : { tombolTutup: true })}
    >
      {isi}
    </AlertOtomatis>
  ));

  const daftar = [
    galat && alert('galat', galat, 'warning', `Belum dapat memperbarui dari Abseninaja. ${sambung(alasanGalat(galat))} Data yang tampil tetap dipakai.`),
    hasil?.berjalan && alert('berjalan', hasil, 'info', 'Pembaruan dari Abseninaja sudah berjalan. Daftar sudah dimuat ulang; bila belum lengkap, pilih Perbarui dari Abseninaja sebentar lagi.'),
    r.belumSelesai && alert(
      'gagal',
      hasil,
      'warning',
      `Pembaruan belum selesai.${r.gagal.length ? ` Belum tersalin: ${r.gagal.join(', ')}.` : ''} Kelas lain sudah tersimpan.`,
      <Button color="inherit" onClick={sinkron.perbarui} disabled={memuat}>Lanjutkan pembaruan</Button>,
    ),
    r.menunggu.length > 0 && alert('menunggu', hasil, 'info', (
      <>
        {`Menunggu persetujuan untuk disambung kembali karena ${alasanMenunggu}: `}
        {daftarMenunggu(r.menunggu, kelasKini, onBukaKelas)}
        . Data kelas di sini belum diubah.
      </>
    )),
    r.peringatan.length > 0 && alert('peringatan', hasil, 'info', `Catatan dari Abseninaja: ${r.peringatan.join('; ')}.`),
  ].filter(Boolean);

  if (daftar.length === 0) return null;
  return <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>{daftar}</Box>;
}
PanelSinkron.propTypes = {
  sinkron: PropTypes.object.isRequired, kelasKini: PropTypes.number, onBukaKelas: PropTypes.func.isRequired,
};
