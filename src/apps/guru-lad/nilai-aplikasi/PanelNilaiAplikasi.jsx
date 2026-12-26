import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import {
  Alert, Box, Button, CircularProgress, Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { IconRefresh } from '@tabler/icons-react';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { jamDiZona } from '../../presensi-pegawai/aturanPresensi';
import { adalahHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import { rekamSesi } from 'src/utils/cacheSesi';
import { pesanGalat } from '../api';
import { gayaKartu, warnaRingkasan } from '../ringkasan/gayaRingkasan';
import { lepasTautan, segarkanNilaiAplikasi, simpanTautan } from './api';
import {
  kunciPenilaian, ringkasPenilaian, ringkasSalin, teksTautan,
} from './aturan';
import {
  galatSegarkan, sedangDisegarkan, segarkanSekali, sisaJeda,
} from './segarkan';
import DialogTautan from './DialogTautan';

const TAMPIL_AWAL = 5;

/** Jam menurut zona sekolah dari waktu server: "08.05". */
const jamSekolah = (iso, zona) => jamDiZona(iso, zona)?.replace(':', '.') ?? '';

const baruSaja = (detik) => ({ severity: 'info', teks: `Baru saja diperbarui. Coba lagi dalam ${detik} detik.` });

/**
 * Panel "Nilai dari aplikasi" di tab Nilai TP. Terpasang berarti tab terbuka: nilai aplikasi disegarkan sekali saat itu
 * (jeda 15 detik per kelas). `kotor`: tabel di bawah punya isian belum disimpan, sehingga Perbarui dan Atur tautan mati
 * dan penyegaran otomatis menunggu. Jawaban yang tiba sesudah sesi akun berganti dibuang seluruhnya.
 */
export default function PanelNilaiAplikasi({
  kelasId, aplikasi, lm, proyek, readOnly, lepas, kotor, onBerubah, onAksesBerubah,
}) {
  const w = warnaRingkasan(useTheme());
  const zona = useSchoolTimezone();
  const userId = useSelector((state) => state.user?.userId);
  const kunci = `${userId}:${kelasId}`;
  const [memuat, setMemuat] = useState(false);
  const [henti, setHenti] = useState(false);
  const [disegarkanPada, setDisegarkanPada] = useState(null);
  const [catatan, setCatatan] = useState(null);
  const [dipilih, setDipilih] = useState(null);
  const [semua, setSemua] = useState(false);
  const bisaTulis = !readOnly && !lepas;
  // Daftar terbaru, untuk dibaca sesudah jawaban penyegaran tiba.
  const dataKini = useRef(aplikasi.data);
  dataKini.current = aplikasi.data;
  // Kunci sinkron: klik kedua sebelum `memuat` sampai ke layar tidak memunculkan "Baru saja diperbarui".
  const menyegarkan = useRef(false);

  const segarkan = async (diminta) => {
    if (menyegarkan.current) return;
    // Kiriman dari tab Rapor (RDM) yang masih berjalan ditunggu, bukan disebut "baru saja diperbarui".
    const sisa = sedangDisegarkan(kunci) ? 0 : sisaJeda(kunci);
    if (sisa > 0) {
      if (diminta) setCatatan(baruSaja(sisa));
      return;
    }
    menyegarkan.current = true;
    setMemuat(true);
    if (diminta) setCatatan(null);
    const masihSah = rekamSesi();
    try {
      const jawaban = await segarkanSekali({ kunci, kirim: () => segarkanNilaiAplikasi(kelasId) });
      if (!masihSah()) return;
      if (jawaban?.dilewati === true) {
        if (diminta) setCatatan(baruSaja(jawaban.coba_lagi_detik));
        return;
      }
      const hasil = ringkasSalin(jawaban?.salin);
      setDisegarkanPada(jawaban?.disegarkan_pada ?? null);
      // Tautan yang penilaiannya sudah dihapus ikut dibuang server walau tidak ada sel yang berubah.
      if (hasil.berubah || dataKini.current?.tautan_hilang?.length) onBerubah();
      // Daftar pertama belum tiba dan bisa membawa keadaan sebelum penyegaran ini: dibaca ulang.
      else if (!dataKini.current) aplikasi.muatUlang();
      if (diminta || hasil.penting) setCatatan({ severity: 'info', teks: `Nilai dari aplikasi diperbarui. ${hasil.teks}` });
    } catch (error) {
      if (!masihSah()) return;
      const galat = galatSegarkan(error);
      setCatatan(galat.catatan);
      if (galat.henti) setHenti(true);
      if (galat.muatUlang) onBerubah();
      if (error?.response?.status === 403) onAksesBerubah();
    } finally {
      menyegarkan.current = false;
      setMemuat(false);
    }
  };

  // Sekali tiap tab dibuka atau kelas tersambung lagi. Selama ada isian belum disimpan, ditunda sampai tabel bersih.
  const sudahOtomatis = useRef(null);
  useEffect(() => {
    if (!bisaTulis) { sudahOtomatis.current = null; return; }
    if (kotor || sudahOtomatis.current === kunci) return;
    sudahOtomatis.current = kunci;
    segarkan(false);
    // Fungsi `segarkan` baru tiap render tidak boleh memicu kiriman lagi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kunci, bisaTulis, kotor]);

  // Ubah tautan lalu muat ulang. Bila hasilnya tidak pasti atau kelasnya terputus, keadaan server juga dibaca ulang.
  const tulisTautan = async (kirim, awalan) => {
    const masihSah = rekamSesi();
    try {
      const jawaban = await kirim();
      if (!masihSah()) return;
      setCatatan({ severity: 'success', teks: `${awalan} ${ringkasSalin(jawaban?.salin).teks}` });
      onBerubah();
    } catch (error) {
      if (!masihSah()) return;
      if (adalahHasilTidakPasti(error) || error?.response?.data?.kode === 'KELAS_LEPAS') onBerubah();
      if (error?.response?.status === 403) onAksesBerubah();
      throw error;
    }
  };
  const simpan = (butir, konfirmasiTimpa) => tulisTautan(
    () => simpanTautan(kelasId, { tautan: [butir], ...(konfirmasiTimpa ? { konfirmasi_timpa: true } : {}) }),
    'Tautan disimpan.',
  );
  const lepaskan = (tautanId) => tulisTautan(() => lepasTautan(kelasId, tautanId), 'Tautan dilepas.');

  const data = aplikasi.data;
  const penilaian = data?.penilaian ?? [];
  const belum = penilaian.filter((p) => !p.tautan).length;
  const tampil = semua ? penilaian : penilaian.slice(0, TAMPIL_AWAL);
  const hilang = data?.tautan_hilang ?? [];
  const nonaktif = kotor || memuat || henti;

  return (
    <Box
      component="section"
      aria-labelledby="judul-nilai-aplikasi"
      sx={{ ...gayaKartu(w), p: { xs: 2, md: '20px 24px' }, display: 'flex', flexDirection: 'column', gap: 1.5 }}
    >
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, justifyContent: 'space-between', alignItems: { sm: 'center' }, gap: 1.5 }}>
        <Typography id="judul-nilai-aplikasi" component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, lineHeight: 1.5, color: w.ink }}>
          Nilai dari aplikasi
        </Typography>
        {bisaTulis && !henti && !aplikasi.ditolak && (
          <Button
            variant="outlined"
            onClick={() => segarkan(true)}
            disabled={nonaktif}
            startIcon={memuat ? <CircularProgress size={16} color="inherit" /> : <IconRefresh size={18} />}
            sx={{ textTransform: 'none', minHeight: 40, width: { xs: '100%', sm: 'auto' } }}
          >
            {memuat ? 'Memperbarui' : 'Perbarui'}
          </Button>
        )}
      </Box>
      <Typography sx={{ fontSize: 14, color: w.sekunder, maxWidth: '80ch' }}>
        {lepas
          ? 'Kelas ini terputus dari Abseninaja, jadi nilai dari aplikasi tidak diperbarui. Angka yang sudah ada boleh diubah.'
          : 'Tugas dan Penilaian yang ditautkan ke TP disalin ke tabel di bawah, dan yang ditautkan sebagai PAS disalin menjadi nilai SAS. Selnya terkunci; ubah angkanya di nilai asalnya.'}
      </Typography>
      {disegarkanPada && (
        <Typography sx={{ fontSize: 13, color: w.sekunder }}>{`Diperbarui pukul ${jamSekolah(disegarkanPada, zona)}.`}</Typography>
      )}
      {bisaTulis && kotor && (
        <Typography sx={{ fontSize: 14, fontWeight: 600, color: w.ink }}>
          Simpan atau batalkan isian tabel dulu untuk memperbarui atau mengatur tautan.
        </Typography>
      )}
      {catatan && (
        <AlertOtomatis severity={catatan.severity} durasi={0} tombolTutup pemicu={catatan} onTutup={() => setCatatan(null)}>
          {catatan.teks}
        </AlertOtomatis>
      )}

      {aplikasi.galat && (
        <Alert severity="warning" action={<Button color="inherit" onClick={aplikasi.muatUlang}>Coba lagi</Button>}>
          {`Daftar penilaian belum dapat dimuat. ${pesanGalat(aplikasi.galat)}`}
        </Alert>
      )}
      {aplikasi.memuat && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }} role="status">
          <CircularProgress size={20} />
          <Typography sx={{ fontSize: 14 }}>Memuat daftar penilaian.</Typography>
        </Box>
      )}

      {data && penilaian.length === 0 && (
        <Typography sx={{ fontSize: 14, color: w.ink }}>Belum ada Tugas atau Penilaian untuk kelas ini di aplikasi.</Typography>
      )}
      {penilaian.length > 0 && (
        <>
          <Typography sx={{ fontSize: 14, color: w.ink }}>{`${penilaian.length} penilaian, ${belum} belum ditautkan.`}</Typography>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, border: `1px solid ${w.garis}`, borderRadius: '7px' }}>
            {tampil.map((p, i) => (
              <Box
                component="li"
                key={kunciPenilaian(p)}
                sx={{
                  display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { sm: 'center' }, gap: 1, px: 2, py: 1.25,
                  borderTop: i > 0 ? `1px solid ${w.garis}` : 0,
                }}
              >
                <Box sx={{ flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                  <Typography sx={{ fontSize: 15, fontWeight: 600, color: w.ink }}>{p.judul}</Typography>
                  <Typography sx={{ fontSize: 13, color: w.sekunder }}>{ringkasPenilaian(p)}</Typography>
                  <Typography sx={{ fontSize: 14, color: w.ink }}>{teksTautan(p.tautan, { lm, proyek })}</Typography>
                </Box>
                {bisaTulis && (
                  <Button
                    variant="outlined"
                    onClick={() => setDipilih(p)}
                    disabled={nonaktif}
                    aria-label={`Atur tautan ${p.judul}`}
                    sx={{ flexShrink: 0, textTransform: 'none', minHeight: 40 }}
                  >
                    Atur tautan
                  </Button>
                )}
              </Box>
            ))}
          </Box>
          {penilaian.length > TAMPIL_AWAL && (
            <Button onClick={() => setSemua((s) => !s)} aria-expanded={semua} sx={{ alignSelf: 'flex-start', textTransform: 'none' }}>
              {semua ? 'Tampilkan lebih sedikit' : `Tampilkan semua (${penilaian.length})`}
            </Button>
          )}
        </>
      )}
      {hilang.length > 0 && (
        <Alert severity="info">
          {`Sudah dihapus di aplikasi: ${hilang.map((t) => t.judul_salinan || 'tanpa judul').join(', ')}. Tautannya dilepas saat diperbarui.`}
        </Alert>
      )}

      {dipilih && !aplikasi.ditolak && (
        <DialogTautan
          key={kunciPenilaian(dipilih)}
          penilaian={dipilih}
          lm={lm}
          proyek={proyek}
          onTutup={() => setDipilih(null)}
          onSimpan={simpan}
          onLepas={lepaskan}
        />
      )}
    </Box>
  );
}

PanelNilaiAplikasi.propTypes = {
  kelasId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  aplikasi: PropTypes.shape({
    data: PropTypes.object,
    memuat: PropTypes.bool,
    galat: PropTypes.object,
    ditolak: PropTypes.bool,
    muatUlang: PropTypes.func.isRequired,
  }).isRequired,
  lm: PropTypes.array.isRequired,
  proyek: PropTypes.array.isRequired,
  readOnly: PropTypes.bool,
  lepas: PropTypes.bool,
  kotor: PropTypes.bool,
  onBerubah: PropTypes.func.isRequired,
  onAksesBerubah: PropTypes.func.isRequired,
};
