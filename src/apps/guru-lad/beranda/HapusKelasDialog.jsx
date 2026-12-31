import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { IconTrash } from '@tabler/icons-react';
import { hapusKelas } from '../api';
import KolomIsian from '../komponen/KolomIsian';
import { warnaRingkasan } from '../ringkasan/gayaRingkasan';
import {
  judulHapusKelas, kalimatHilang, kalimatKetik, kalimatLepas, kalimatMuridSekolah, kelasDialog, namaCocok, tafsirHapus, tafsirPratinjau,
} from './hapusKelas';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import { penyimpanKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';

const sesi = () => penyimpanKunciHasilTidakPasti.sesi();

const AWAL = Object.freeze({
  id: null, isian: null, kelasServer: null, memuat: false, galatMuat: '', bisaUlang: true, ketik: '', sibuk: false, galat: '', galatMenetap: false,
});

/**
 * Dialog hapus kelas (desain "1b"). Dua langkah, sengaja:
 *  1. Saat dibuka, dialog memanggil DELETE tanpa konfirmasi (SATU permintaan). Server membalas 409 beserta
 *     `isian_terhapus` (dan `kelas`) dan tidak menghapus apa pun, jadi guru melihat hitungan yang akan hilang.
 *  2. Tombol Hapus kelas baru aktif setelah nama kelas diketik, lalu DELETE diulang dengan konfirmasi (SATU permintaan).
 * Kalimatnya disusun di hapusKelas.js menurut kontrak 28.7.1. Tidak ada permintaan per kunci atau per baris.
 * `kelas` null = dialog tertutup. `onSelesai(kelas, { dihapus, pratinjau })` dipanggil setelah kelas terhapus;
 * `onTidakAda(kelas)` bila server tidak menemukan kelas itu (404), yang tidak boleh dibaca sebagai berhasil;
 * `onMuatUlang()` bila keadaan kelas di server berbeda dari daftar (terkunci) atau hasilnya belum pasti.
 * `akunSekolah`: murid kelas ini dikelola Abseninaja, jadi dialog menambah kalimat bahwa murid ikut terhapus dari LAD.
 */
export default function HapusKelasDialog({
  kelas, akunSekolah = false, onTutup, onSelesai, onTidakAda, onMuatUlang,
}) {
  const w = warnaRingkasan(useTheme());
  const kelasId = kelas?.id ?? null;
  // Seluruh keadaan dialog menempel pada kelas yang ditanyakan (`id`). Render pertama sesudah kelas berganti atau
  // dibuka lagi, sebelum efek pasif berjalan, tidak boleh membawa pratinjau atau ketikan kelas sebelumnya.
  const [status, setStatus] = useState(AWAL);
  const [percobaan, setPercobaan] = useState(0);
  const s = status.id === kelasId ? status : { ...AWAL, id: kelasId, memuat: kelasId !== null };
  const {
    isian, kelasServer, memuat, galatMuat, bisaUlang, ketik, sibuk, galat, galatMenetap,
  } = s;
  // Ubah keadaan hanya bila masih milik kelas `id` itu.
  const ubah = (id, perubahan) => setStatus((lama) => (lama.id === id ? { ...lama, ...perubahan } : lama));

  // Jawaban terlambat hanya boleh bekerja bila komponen masih terpasang, sesi login sama, dan kelas yang ditampilkan
  // masih kelas yang ditanyakan (pola KehadiranPanel). Selain itu ia dibuang tanpa menyentuh state atau induk.
  const terpasang = useRef(true);
  const kelasIdKini = useRef(kelasId);
  kelasIdKini.current = kelasId;
  // Kunci sinkron: dua pemicu dalam satu tarikan napas (Enter ganda, Enter lalu klik) terjadi sebelum React
  // mengomit `sibuk`, jadi state saja tidak cukup. Berisi id kelas yang sedang dihapus.
  const sedangHapus = useRef(null);
  useEffect(() => {
    terpasang.current = true;
    return () => { terpasang.current = false; };
  }, []);

  // Pratinjau isian. Bergantung pada id kelas dan penghitung percobaan; `kelas`, `onSelesai`, dan `onTidakAda` sengaja
  // tidak jadi dependensi supaya render ulang induk tidak mengirim ulang permintaan.
  useEffect(() => {
    // Dialog ditutup: seluruh keadaan dibuang, supaya pembukaan berikutnya mulai bersih.
    if (kelasId === null) { setStatus(AWAL); return undefined; }
    let batal = false;
    const sesiAwal = sesi();
    const sah = () => !batal && sesi() === sesiAwal;
    setStatus({ ...AWAL, id: kelasId, memuat: true });
    hapusKelas(kelasId, false)
      .then(() => {
        // Server tidak pernah membalas 200 tanpa konfirmasi. Bila ini terjadi, kelas sudah terhapus: jangan pura-pura belum.
        if (sah()) onSelesai(kelas, null);
      })
      .catch((error) => {
        if (!sah()) return;
        const t = tafsirPratinjau(error);
        if (t.jenis === 'tidak_ada') onTidakAda(kelas);
        else if (t.jenis === 'isian') ubah(kelasId, { isian: t.isian, kelasServer: t.kelas });
        else {
          ubah(kelasId, { galatMuat: t.tolak ? t.pesan : `Isi kelas belum bisa dihitung: ${t.pesan}` });
          // Terkunci: keadaan kelas di server tidak sama dengan daftar, dan mengulang tidak akan mengubah jawabannya.
          if (t.jenis === 'terkunci') { ubah(kelasId, { bisaUlang: false }); onMuatUlang?.(); }
        }
      })
      .finally(() => { if (sah()) ubah(kelasId, { memuat: false }); });
    return () => { batal = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kelasId, percobaan]);

  if (!kelas) return null;

  // Nama dan mapel dari jawaban pratinjau bila ada, jatuh ke kelas dari daftar.
  const tampil = kelasDialog(kelasServer, kelas);
  const cocok = namaCocok(ketik, tampil.nama_kelas);
  const tambahan = isian ? [kalimatLepas(kelas), kalimatMuridSekolah(akunSekolah, isian)].filter(Boolean) : [];

  const hapus = async () => {
    // Hanya untuk kelas ini: pratinjau miliknya sudah tiba, nama cocok, dan belum ada penghapusan yang berjalan.
    if (!isian || !cocok || sibuk || sedangHapus.current !== null || kelasIdKini.current !== kelas.id) return;
    const idAwal = kelas.id;
    const sesiAwal = sesi();
    const masihSah = () => terpasang.current && kelasIdKini.current === idAwal && sesi() === sesiAwal;
    sedangHapus.current = idAwal;
    ubah(idAwal, { sibuk: true, galat: '', galatMenetap: false });
    try {
      const hasil = await hapusKelas(idAwal, true);
      if (masihSah()) onSelesai({ ...kelas, ...tampil }, { dihapus: hasil?.dihapus, pratinjau: isian });
    } catch (error) {
      if (!masihSah()) return;
      const t = tafsirHapus(error);
      if (t.jenis === 'tidak_ada') onTidakAda({ ...kelas, ...tampil });
      else {
        // Hasil belum pasti dan penolakan terkunci menentukan langkah guru berikutnya: tidak boleh lenyap sendiri.
        ubah(idAwal, { galat: t.pesan, galatMenetap: t.jenis === 'belum_pasti' || t.jenis === 'terkunci' });
        if (t.muatUlang) onMuatUlang?.();
      }
    } finally {
      if (sedangHapus.current === idAwal) sedangHapus.current = null;
      if (masihSah()) ubah(idAwal, { sibuk: false });
    }
  };

  const tutup = () => { if (!sibuk) onTutup(); };

  return (
    <Dialog
      open
      onClose={tutup}
      maxWidth="sm"
      fullWidth
      aria-labelledby="judul-hapus-kelas"
      PaperProps={{ sx: { borderRadius: '7px' } }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'center', pt: 4 }}>
        <Box
          aria-hidden="true"
          sx={{
            width: 56, height: 56, borderRadius: '50%', bgcolor: 'rgba(250,137,107,.18)', color: '#D2431F', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <IconTrash size={28} />
        </Box>
      </Box>
      <DialogTitle id="judul-hapus-kelas" sx={{ textAlign: 'center', fontSize: '1.25rem', fontWeight: 500, pt: 2, pb: 1 }}>
        {judulHapusKelas(tampil)}
      </DialogTitle>
      <DialogContent sx={{ px: { xs: 2.5, sm: 4 } }}>
        {memuat && (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1.5, py: 2 }} role="status">
            <CircularProgress size={20} />
            <Typography sx={{ fontSize: 14, color: w.sekunder }}>Menghitung isi kelas ini</Typography>
          </Box>
        )}

        {galatMuat && (
          <Alert
            severity="error"
            action={bisaUlang ? <Button color="inherit" size="small" onClick={() => setPercobaan((x) => x + 1)}>Coba lagi</Button> : undefined}
          >
            {galatMuat}
          </Alert>
        )}

        {isian && (
          <>
            <Box
              component="section"
              aria-labelledby="judul-isian-terhapus"
              sx={{ borderRadius: '7px', p: 2.5, mb: 3, bgcolor: w.latar, boxShadow: 'none' }}
            >
              <Typography component="h3" id="judul-isian-terhapus" sx={{ fontSize: 15, fontWeight: 600, mb: 1 }}>
                Isi kelas ini
              </Typography>
              {/* Angkanya ditebalkan supaya jumlah yang ikut hilang terbaca sekilas. */}
              <Typography sx={{ fontSize: 15, lineHeight: 1.5, overflowWrap: 'anywhere' }}>
                {kalimatHilang(isian).split(/(\d+)/).map((bagian, i) => (/^\d+$/.test(bagian) ? <b key={i}>{bagian}</b> : bagian))}
              </Typography>
              {tambahan.map((kalimat) => (
                <Typography key={kalimat} sx={{ fontSize: 15, lineHeight: 1.5, mt: 1, overflowWrap: 'anywhere' }}>{kalimat}</Typography>
              ))}
              <Typography sx={{ fontSize: 13, color: w.sekunder, mt: 1.5 }}>
                Riwayat aktivitas akun tidak ikut terhapus.
              </Typography>
            </Box>

            <KolomIsian
              id="ketik-nama-kelas"
              label={kalimatKetik(tampil.nama_kelas)}
              placeholder="Ketik nama kelas"
              value={ketik}
              onChange={(e) => ubah(kelasId, { ketik: e.target.value })}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                // Enter yang ditahan atau yang menutup penyusunan huruf (IME) bukan perintah menghapus.
                if (e.repeat || e.isComposing || e.nativeEvent?.isComposing) return;
                hapus();
              }}
              disabled={sibuk}
              autoFocus
              autoComplete="off"
              bantuan={cocok
                ? 'Nama cocok. Tombol Hapus kelas sekarang aktif.'
                : 'Tombol Hapus kelas aktif setelah nama kelas diketik dengan benar.'}
            />
          </>
        )}

        {galat && (
          <AlertOtomatis
            severity="error"
            sx={{ mt: 2 }}
            durasi={galatMenetap ? 0 : undefined}
            tombolTutup={galatMenetap}
            onTutup={() => ubah(kelasId, { galat: '', galatMenetap: false })}
          >
            {galat}
          </AlertOtomatis>
        )}
      </DialogContent>
      <DialogActions sx={{ justifyContent: 'center', gap: 1.5, px: 3, pb: 4, pt: 1 }}>
        <Button variant="outlined" color="inherit" onClick={tutup} disabled={sibuk} sx={{ borderColor: '#D1D5DB', color: '#374151', ml: 0 }}>Batal</Button>
        <Button
          variant="contained"
          onClick={hapus}
          disabled={!isian || !cocok || sibuk}
          sx={{
            ml: 0, boxShadow: 'none', bgcolor: '#D2431F', color: '#fff', '&:hover': { bgcolor: '#B83A1A', boxShadow: 'none' }, '&.Mui-disabled': { bgcolor: 'rgba(0,0,0,.12)', color: 'rgba(0,0,0,.38)' },
          }}
        >
          {sibuk ? 'Menghapus' : 'Hapus kelas'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

HapusKelasDialog.propTypes = {
  kelas: PropTypes.shape({
    id: PropTypes.number, nama_kelas: PropTypes.string, mapel: PropTypes.string, sambungan: PropTypes.object,
  }),
  akunSekolah: PropTypes.bool,
  onTutup: PropTypes.func.isRequired,
  onSelesai: PropTypes.func.isRequired,
  onTidakAda: PropTypes.func.isRequired,
  onMuatUlang: PropTypes.func,
};
