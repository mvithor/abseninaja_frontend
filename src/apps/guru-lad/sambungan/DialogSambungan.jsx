import { memo, useMemo } from 'react';
import PropTypes from 'prop-types';
import {
  Alert, Box, Button, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel,
  Stack, Typography,
} from '@mui/material';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import { penandaSah, ringkasSambungan } from './sambungan';
import { KALIMAT_KEPUTUSAN, labelPersetujuan } from './kehadiranSambung';
import BagianKehadiran from './BagianKehadiran';
import DaftarBerhalaman from './DaftarBerhalaman';

const TEKS_SUMBER_BERUBAH = 'Kelas atau semester sumber mapel ini di Abseninaja sudah berubah; menyetujui berarti kelas LAD ini mengikuti sumber yang sekarang.';

const TANPA_RINCIAN = 'Server tidak mengirim rincian perbedaan, jadi sambung kembali belum dapat disetujui di sini. Tutup layar ini lalu buka lagi.';
const TANPA_PENANDA = 'Server tidak mengirim penanda perbedaan, jadi sambung kembali belum dapat disetujui di sini. Tutup layar ini lalu buka lagi.';

/** `rinci`: server mengirim rincian kehadiran, jadi ada isian yang dapat dihapus saat disetujui (K3-2). */
const tidakBerubah = (rinci) => [
  'Nilai TP, nilai proyek, dan remedial.',
  'Struktur: lingkup materi, TP, proyek, batas nilai, dan kaitan pertemuan dengan lingkup materi.',
  KALIMAT_KEPUTUSAN.pertemuanBuatanGuru,
  rinci ? KALIMAT_KEPUTUSAN.tanpaPadananRinci : KALIMAT_KEPUTUSAN.tanpaPadanan,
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

/**
 * Isi perbedaan. Ditulis sebagai teks, bukan tabel lebar, supaya terbaca di layar ponsel. Hanya bergantung pada `r`, jadi
 * di-memo: centang dan proses kirim tidak merendernya ulang.
 */
const BagianPerbedaan = memo(function BagianPerbedaan({ r }) {
  const { jumlah } = r.murid;
  return (
    <Stack spacing={2.5}>
      {r.sumberBerubah && <Alert severity="warning">{TEKS_SUMBER_BERUBAH}</Alert>}
      {r.tanpaPerbedaan && <Alert severity="info">Tidak ada perbedaan yang tercatat. Kelas tetap terputus sampai disambungkan.</Alert>}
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
        {r.murid.tampil.length > 0 && <DaftarBerhalaman label="Rincian perubahan murid" baris={r.murid.tampil} />}
        {r.murid.terpotong && <Alert severity="info" sx={{ mt: 1 }}>{r.murid.terpotong}</Alert>}
        {jumlah.keluar > 0 && (
          <Teks>Murid yang keluar tidak dihapus: nilainya tetap tersimpan, diberi tanda keluar, dan tidak ikut ringkasan serta evaluasi.</Teks>
        )}
      </Box>
      <Box>
        <Judul>Kehadiran</Judul>
        <BagianKehadiran ringkas={r.kehadiran} />
      </Box>
      <Box>
        <Judul>Yang tidak berubah</Judul>
        <Daftar butir={tidakBerubah(Boolean(r.kehadiran.jumlah))} />
      </Box>
      <Alert severity="info">
        {r.kehadiran.jumlah ? KALIMAT_KEPUTUSAN.sesudahTersambungRinci : KALIMAT_KEPUTUSAN.sesudahTersambung}
      </Alert>
    </Stack>
  );
});
BagianPerbedaan.propTypes = { r: PropTypes.object.isRequired };

const SEBAB_TUNGGU = { sibuk: 'Data kelas sedang diubah', penuh: 'Server sedang sibuk' };

const teksTunggu = ({ alasan, detik }) => (alasan === 'berjalan'
  ? `Persetujuan belum dijalankan karena sinkron sedang berjalan. Perbedaan dibaca ulang dalam ${detik} detik.`
  : `${SEBAB_TUNGGU[alasan]}, jadi belum ada yang berubah. Coba lagi dapat dipilih dalam ${detik} detik.`);

/** Label tombol kirim: persetujuan yang sama dikirim lagi sesudah jawaban yang tidak menulis apa pun. */
const labelKirim = (proses, catatan) => {
  if (proses) return SEBAB_TUNGGU[proses.tunggu?.alasan] ? 'Coba lagi' : 'Menyambungkan...';
  return catatan?.ulang ? 'Coba lagi' : 'Sambungkan kembali';
};

/** Layar persetujuan. Tanpa centang bawaan; tombol kirim baru aktif sesudah dicentang. */
export default function DialogSambungan({
  buka, kelas, siswa, pratinjau, memuat, galatBaca, setuju, proses, catatan,
  onCentang, onSetuju, onBatalkan, onTutup, onCobaLagi, onTutupCatatan, cobaDitunda = false,
}) {
  const bisaDisambung = !memuat && !galatBaca && pratinjau?.bisa_disambung;
  const belumBisa = !memuat && !galatBaca && pratinjau && !pratinjau.bisa_disambung && !pratinjau.tersambung;
  const sibuk = Boolean(proses);
  const ringkas = useMemo(
    () => (pratinjau?.perbedaan ? ringkasSambungan(pratinjau.perbedaan, siswa) : null),
    [pratinjau, siswa],
  );
  // Tanpa rincian perbedaan tidak ada yang dapat disetujui: layar menahan persetujuan, bukan runtuh.
  const tanpaRincian = Boolean(bisaDisambung) && !ringkas;
  const tampil = Boolean(bisaDisambung) && Boolean(ringkas);
  const tanpaPenanda = penandaSah(pratinjau) === null;
  const belumBolehSetuju = Boolean(ringkas?.kehadiran.tertahan) || tanpaPenanda;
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
            <Alert
              severity="error"
              action={<Button color="inherit" disabled={cobaDitunda} onClick={onCobaLagi} sx={{ whiteSpace: 'nowrap' }}>Coba lagi</Button>}
            >
              {`Perbedaan belum dapat dibaca. ${galatBaca}`}
            </Alert>
          )}
          {belumBisa && (
            <Alert severity="info">Belum dapat disambung kembali: penugasan mengajar kelas ini belum kembali di Abseninaja.</Alert>
          )}
          {/* Perbedaan dengan penanda lain memulai halaman daftarnya dari awal. */}
          {tanpaRincian && <Alert severity="error">{TANPA_RINCIAN}</Alert>}
          {tampil && <BagianPerbedaan key={pratinjau.penanda} r={ringkas} />}
          {tampil && tanpaPenanda && <Alert severity="error">{TANPA_PENANDA}</Alert>}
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
              label={labelPersetujuan(ringkas.kehadiran)}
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
            {labelKirim(proses, catatan)}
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
  catatan: PropTypes.shape({ severity: PropTypes.string, teks: PropTypes.string, ulang: PropTypes.bool }),
  cobaDitunda: PropTypes.bool,
  onCentang: PropTypes.func.isRequired,
  onSetuju: PropTypes.func.isRequired,
  onBatalkan: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
  onCobaLagi: PropTypes.func.isRequired,
  onTutupCatatan: PropTypes.func.isRequired,
};
