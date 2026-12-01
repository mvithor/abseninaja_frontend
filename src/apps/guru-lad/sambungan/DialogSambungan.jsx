import { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Alert, Box, Button, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel,
  Stack, Typography,
} from '@mui/material';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import { penandaSah, ringkasSambungan } from './sambungan';
import { KALIMAT_KEPUTUSAN, adaYangBelumTampil } from './kehadiranSambung';
import BagianKehadiran from './BagianKehadiran';

const TEKS_SUMBER_BERUBAH = 'Kelas atau semester sumber mapel ini di Abseninaja sudah berubah; menyetujui berarti kelas LAD ini mengikuti sumber yang sekarang.';

const TANPA_PENANDA = 'Server tidak mengirim penanda perbedaan, jadi sambung kembali belum dapat disetujui di sini. Tutup layar ini lalu buka lagi.';

const TIDAK_BERUBAH = [
  'Nilai TP, nilai proyek, dan remedial.',
  'Struktur: lingkup materi, TP, proyek, batas nilai, dan kaitan pertemuan dengan lingkup materi.',
  KALIMAT_KEPUTUSAN.pertemuanBuatanGuru,
  KALIMAT_KEPUTUSAN.tanpaPadanan,
  'Urutan murid. Tidak ada murid yang dihapus.',
];

const Daftar = ({ butir }) => (
  <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
    {butir.map((b) => <Typography component="li" key={b} sx={{ fontSize: 14 }}>{b}</Typography>)}
  </Box>
);
Daftar.propTypes = { butir: PropTypes.arrayOf(PropTypes.string).isRequired };

const Judul = ({ children }) => (
  <Typography component="h3" sx={{ fontSize: '1rem', fontWeight: 700, mb: 0.75 }}>{children}</Typography>
);
Judul.propTypes = { children: PropTypes.node.isRequired };

const Teks = ({ children }) => <Typography sx={{ fontSize: 14, overflowWrap: 'anywhere' }}>{children}</Typography>;
Teks.propTypes = { children: PropTypes.node.isRequired };

/** Isi perbedaan. Ditulis sebagai teks, bukan tabel lebar, supaya terbaca di layar ponsel. */
function BagianPerbedaan({ r, batas, onTampilkan }) {
  const { jumlah } = r.murid;
  return (
    <Stack spacing={2.5}>
      {r.sumberBerubah && <Alert severity="warning">{TEKS_SUMBER_BERUBAH}</Alert>}
      <Box>
        <Judul>Identitas kelas</Judul>
        {r.identitas.length === 0
          ? <Teks>Tidak ada perbedaan identitas.</Teks>
          : r.identitas.map((b) => (
            <Teks key={b.kolom}>{`${b.label}: di sini "${b.lad}", menjadi "${b.absenin}" menurut Abseninaja.`}</Teks>
          ))}
      </Box>
      <Box>
        <Judul>Murid</Judul>
        <Teks>{`${jumlah.ditambah} ditambah, ${jumlah.diubah} diubah, ${jumlah.keluar} keluar.`}</Teks>
        {r.murid.baris.length > 0 && (
          <Box
            component="ul"
            tabIndex={0}
            aria-label="Rincian perubahan murid"
            sx={{ m: 0, mt: 1, pl: 2.5, maxHeight: 200, overflowY: 'auto' }}
          >
            {r.murid.baris.map((b) => (
              <Typography component="li" key={b.kunci} sx={{ fontSize: 14, overflowWrap: 'anywhere' }}>{`${b.jenis}: ${b.teks}`}</Typography>
            ))}
          </Box>
        )}
        {r.murid.terpotong && <Alert severity="info" sx={{ mt: 1 }}>{r.murid.terpotong}</Alert>}
        {jumlah.keluar > 0 && (
          <Teks>Murid yang keluar tidak dihapus: nilainya tetap tersimpan, diberi tanda keluar, dan tidak ikut ringkasan serta evaluasi.</Teks>
        )}
      </Box>
      <Box>
        <Judul>Kehadiran</Judul>
        <BagianKehadiran ringkas={r.kehadiran} batas={batas} onTampilkan={onTampilkan} />
      </Box>
      <Box>
        <Judul>Yang tidak berubah</Judul>
        <Daftar butir={TIDAK_BERUBAH} />
      </Box>
      <Alert severity="info">
        Sesudah tersambung, nama kelas, daftar murid, dan kehadiran mengikuti Abseninaja. Ketiganya hanya dapat dilihat di sini;
        kaitan lingkup materi pada pertemuan tetap dapat diubah. Isian kehadiran yang belum disimpan dibuang.
      </Alert>
    </Stack>
  );
}
BagianPerbedaan.propTypes = {
  r: PropTypes.object.isRequired, batas: PropTypes.object.isRequired, onTampilkan: PropTypes.func.isRequired,
};

const teksTunggu = ({ alasan, detik }) => (alasan === 'sibuk'
  ? `Data kelas sedang diubah. Mengirim ulang persetujuan dalam ${detik} detik.`
  : `Persetujuan belum dijalankan karena sinkron sedang berjalan. Perbedaan dibaca ulang dalam ${detik} detik.`);

/** Layar persetujuan. Tanpa centang bawaan; tombol kirim baru aktif sesudah dicentang. */
export default function DialogSambungan({
  buka, kelas, siswa, pratinjau, memuat, galatBaca, setuju, proses, catatan,
  onCentang, onSetuju, onBatalkan, onTutup, onCobaLagi, onTutupCatatan,
}) {
  const tampil = !memuat && !galatBaca && pratinjau?.bisa_disambung;
  const belumBisa = !memuat && !galatBaca && pratinjau && !pratinjau.bisa_disambung && !pratinjau.tersambung;
  const sibuk = Boolean(proses);
  const ringkas = useMemo(
    () => (pratinjau?.perbedaan ? ringkasSambungan(pratinjau.perbedaan, siswa) : null),
    [pratinjau, siswa],
  );
  // Isian guru yang sudah ditampilkan, untuk perbedaan yang sedang tampil saja: penanda baru mulai dari awal.
  const penanda = pratinjau?.penanda ?? null;
  const [terlihat, setTerlihat] = useState({ penanda: null, batas: {} });
  const batas = terlihat.penanda === penanda ? terlihat.batas : {};
  const tampilkan = (kelompok, banyak) => setTerlihat({ penanda, batas: { ...batas, [kelompok]: banyak } });
  const tertahan = Boolean(ringkas?.kehadiran.tertahan);
  const belumSemua = Boolean(ringkas) && adaYangBelumTampil(ringkas.kehadiran, batas);
  const tanpaPenanda = penandaSah(pratinjau) === null;
  const belumBolehSetuju = tertahan || belumSemua || tanpaPenanda;
  return (
    <Dialog
      open={buka}
      onClose={sibuk ? undefined : onTutup}
      maxWidth="sm"
      fullWidth
      aria-labelledby="judul-sambungan"
      PaperProps={{ sx: { m: { xs: 1.5, sm: 4 }, width: { xs: 'calc(100% - 24px)', sm: '100%' } } }}
    >
      <DialogTitle id="judul-sambungan">{`Sambungkan kembali ${kelas.nama_kelas} · ${kelas.mapel}`}</DialogTitle>
      <DialogContent dividers sx={{ px: { xs: 2, sm: 3 } }}>
        <Stack spacing={2}>
          {catatan && (
            <AlertOtomatis severity={catatan.severity} durasi={0} tombolTutup onTutup={onTutupCatatan}>{catatan.teks}</AlertOtomatis>
          )}
          {memuat && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }} role="status">
              <CircularProgress size={20} />
              <Teks>Membaca perbedaan dengan Abseninaja.</Teks>
            </Box>
          )}
          {!memuat && galatBaca && (
            <Alert severity="error" action={<Button color="inherit" onClick={onCobaLagi} sx={{ whiteSpace: 'nowrap' }}>Coba lagi</Button>}>
              {`Perbedaan belum dapat dibaca. ${galatBaca}`}
            </Alert>
          )}
          {belumBisa && (
            <Alert severity="info">Belum dapat disambung kembali: penugasan mengajar kelas ini belum kembali di Abseninaja.</Alert>
          )}
          {tampil && <BagianPerbedaan r={ringkas} batas={batas} onTampilkan={tampilkan} />}
          {tampil && tanpaPenanda && <Alert severity="error">{TANPA_PENANDA}</Alert>}
          {tampil && belumSemua && !tertahan && (
            <Alert severity="info">Tampilkan semua isian guru di atas sebelum menyetujui.</Alert>
          )}
          {tampil && (
            <FormControlLabel
              sx={{ alignItems: 'flex-start', mx: 0 }}
              control={(
                <Checkbox
                  checked={setuju && !belumBolehSetuju}
                  disabled={sibuk || belumBolehSetuju}
                  onChange={(e) => onCentang(e.target.checked)}
                  sx={{ mt: -1, ml: -1 }}
                />
              )}
              label="Saya sudah membaca perbedaan di atas dan setuju kelas ini mengikuti Abseninaja."
            />
          )}
          {proses?.tunggu && <Alert severity="info" role="status">{teksTunggu(proses.tunggu)}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1, px: { xs: 2, sm: 3 } }}>
        {proses?.tunggu
          ? <Button onClick={onBatalkan}>Batalkan</Button>
          : <Button onClick={onTutup} disabled={sibuk}>Tutup</Button>}
        {tampil && (
          <Button variant="contained" onClick={onSetuju} disabled={!setuju || sibuk || belumBolehSetuju}>
            {sibuk ? 'Menyambungkan...' : 'Sambungkan kembali'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

DialogSambungan.propTypes = {
  buka: PropTypes.bool.isRequired,
  kelas: PropTypes.object.isRequired,
  siswa: PropTypes.array.isRequired,
  pratinjau: PropTypes.object,
  memuat: PropTypes.bool.isRequired,
  galatBaca: PropTypes.string,
  setuju: PropTypes.bool.isRequired,
  proses: PropTypes.shape({ tunggu: PropTypes.object }),
  catatan: PropTypes.shape({ severity: PropTypes.string, teks: PropTypes.string }),
  onCentang: PropTypes.func.isRequired,
  onSetuju: PropTypes.func.isRequired,
  onBatalkan: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
  onCobaLagi: PropTypes.func.isRequired,
  onTutupCatatan: PropTypes.func.isRequired,
};
