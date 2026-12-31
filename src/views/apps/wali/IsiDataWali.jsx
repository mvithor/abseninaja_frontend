import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useIsMutating } from '@tanstack/react-query';
import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Snackbar,
} from '@mui/material';
import { IconAlertCircle, IconClock } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import {
  anakTidakDitemukan,
  BAGIAN,
  BAGIAN_KODE,
  bagianBerikutnya,
  dataBerubah,
  isianKosong,
  JEDA_429_DETIK,
  jedaSibuk,
  PESAN_ANAK_TIDAK_DITEMUKAN,
  PESAN_DATA_BERUBAH,
  PESAN_SIBUK,
  pesanGalatWali,
  petaGalatServer,
  statusGalat,
  validasiBagian,
  versiBagian,
} from 'src/components/wali-data/waliConfig';
import { kunciSimpan, useDataAnak, useSimpanBagian } from 'src/components/wali-data/useAnakWali';
import { useDraf } from 'src/apps/wali/useDraf';
import FormEkonomi from 'src/apps/wali/bagian/FormEkonomi';
import FormGeografis from 'src/apps/wali/bagian/FormGeografis';
import FormKesehatan from 'src/apps/wali/bagian/FormKesehatan';
import FormKendaraan from 'src/apps/wali/bagian/FormKendaraan';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { JudulHalaman } from 'src/apps/wali/pantau/komponen';
import { Galat, Rangka } from 'src/apps/wali/data-anak/Keadaan';
import LangkahPengisian from 'src/apps/wali/data-anak/LangkahPengisian';
import { statusTampil } from 'src/apps/wali/data-anak/dataAnak';
import 'src/apps/wali/data-anak/da.css';

const URL_WALI = '/dashboard/wali';
// Kembali/selesai menuju halaman isian data anak (bukan Beranda pemantauan).
const URL_DATA = `${URL_WALI}/data-anak`;
const FORM = { ekonomi: FormEkonomi, geografis: FormGeografis, kesehatan: FormKesehatan, kendaraan: FormKendaraan };

// `fokus`: pindahkan juga fokus ke kontrol pertama isian yang salah.
const gulirKe = (field, { fokus = false } = {}) => {
  const el = document.getElementById(`f-${field}`);
  if (!el) return;
  const kurangiGerak = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: kurangiGerak ? 'auto' : 'smooth', block: 'center' });
  if (fokus) el.querySelector?.('select, input, textarea, button')?.focus({ preventScroll: true });
};

// Kemajuan ringkas untuk layar sempit (layar lebar memakai panel langkah).
const IndikatorLangkah = ({ bagian, status, isian }) => {
  const nomor = BAGIAN_KODE.indexOf(bagian) + 1;
  return (
    <div className="daind">
      <span className="dasg" aria-hidden="true">
        {BAGIAN_KODE.map((k) => <i key={k} className={`s-${statusTampil(status, isian, k)}`} />)}
      </span>
      <small>Bagian {nomor} dari {BAGIAN_KODE.length}</small>
    </div>
  );
};

IndikatorLangkah.propTypes = { bagian: PropTypes.string.isRequired, status: PropTypes.object, isian: PropTypes.object };

const PESAN_ADA_PERUBAHAN = 'Tersimpan. Ada perubahan baru yang belum disimpan.';
const PESAN_MEMUAT_TERBARU = 'Memuat data terbaru…';
const PESAN_MUAT_GAGAL = 'Data terbaru belum dapat diambil. Isian tetap ada di tab ini.';
const PESAN_TIDAK_DIGANTI = 'Isian berubah selagi data dimuat, jadi tidak diganti.';
const abaikan = () => {};

const FormBagian = ({ siswaId, bagian, awal, versiAwal, nama, status, isian, onMuatUlang }) => {
  const navigate = useNavigate();
  const [form, ubah, { versi, dipulihkan, adaPerubahan, masihSama, buangDraf, hapusDraf, tandaiTersimpan }] = useDraf(siswaId, bagian, awal, versiAwal);
  const simpan = useSimpanBagian(siswaId, bagian);
  const sedang = simpan.isPending;
  // Kunci serentak terhadap klik ganda (simpan maupun muat ulang): state baru terbaca sesudah render berikutnya.
  const mengirim = useRef(false);
  const [sibuk, setSibuk] = useState(false);
  const [konflik, setKonflik] = useState('');
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [memuatUlang, setMemuatUlang] = useState(false);
  // Formulir terkunci selagi menyimpan dan selagi mengambil data terbaru: ketikan di jeda itu akan tertimpa.
  const terkunci = sedang || memuatUlang;
  const hidup = useRef(true);
  useEffect(() => {
    hidup.current = true;
    return () => { hidup.current = false; };
  }, []);
  const [dicoba, setDicoba] = useState(false);
  const [galatServer, setGalatServer] = useState({});
  const [toast, setToast] = useState('');
  // Detik tersisa sebelum Simpan aktif lagi setelah 429 (batas 30 simpan per menit per akun).
  const [jeda, setJeda] = useState(0);

  useEffect(() => {
    if (jeda <= 0) return undefined;
    const t = setTimeout(() => setJeda((d) => d - 1), 1000);
    return () => clearTimeout(t);
  }, [jeda]);

  // Tombol Simpan menempel di layar, sedangkan peringatan ada di dalam alur halaman: gulir ke sana supaya terlihat.
  useEffect(() => {
    if (konflik) gulirKe('konflik');
    else if (sibuk) gulirKe('sibuk');
  }, [konflik, sibuk]);

  const galatLokal = validasiBagian(bagian, form);
  // Setelah percobaan simpan pertama, galat diperbarui langsung saat isian diperbaiki.
  const galat = dicoba ? { ...galatServer, ...galatLokal } : {};
  const Form = FORM[bagian];
  // Isian lama yang tidak lolos aturan sekarang: dikatakan di atas formulir.
  const usang = statusTampil(status, isian, bagian) === 'usang';

  const kirim = () => {
    if (mengirim.current) return;
    setDicoba(true);
    const pertama = Object.keys(galatLokal)[0];
    if (pertama) {
      gulirKe(pertama, { fokus: true });
      return;
    }
    setGalatServer({});
    setSibuk(false);
    setKonflik('');
    setToast('');
    mengirim.current = true;
    const dikirim = form;
    simpan.mutate(
      { bagian, nilai: dikirim, versi },
      {
        onSuccess: (res) => {
          // Ada isian yang berubah sesudah dikirim: tetap di halaman ini, drafnya dipertahankan.
          if (!tandaiTersimpan(dikirim, versiBagian(res?.data, bagian))) {
            setToast(PESAN_ADA_PERUBAHAN);
            return;
          }
          const berikut = bagianBerikutnya(res?.data?.status, bagian);
          if (berikut) navigate(`${URL_WALI}/isi/${siswaId}/${berikut}`, { replace: true });
          else navigate(`${URL_DATA}?anak=${siswaId}`, { replace: true, state: { pesan: `Semua data ${nama} sudah lengkap. Terima kasih!` } });
        },
        // Draf sengaja TIDAK dihapus pada galat apa pun, supaya isian tidak hilang.
        onError: (err) => {
          // Anak tidak lagi tertaut / sudah tidak aktif: kembali ke daftar dengan penjelasan.
          // 404 "Bagian data tidak ditemukan" tidak termasuk: wali tetap di form dan melihat toast.
          if (anakTidakDitemukan(err)) {
            navigate(URL_DATA, { replace: true, state: { pesan: PESAN_ANAK_TIDAK_DITEMUKAN } });
            return;
          }
          // Versi basi: tidak ada simpan ulang otomatis; wali memilih memuat data terbaru atau tetap di sini.
          if (dataBerubah(err)) {
            setKonflik(err.response.data?.msg || PESAN_DATA_BERUBAH);
            return;
          }
          if (statusGalat(err) === 503) {
            setSibuk(true);
            setJeda(jedaSibuk(err));
            return;
          }
          if (statusGalat(err) === 429) setJeda(JEDA_429_DETIK);
          const peta = petaGalatServer(err);
          setGalatServer(peta);
          // Field galat yang tidak ada di form (mis. aturan baru di server) tetap diberi tahu lewat toast `msg`.
          const pertama = Object.keys(peta).find((f) => document.getElementById(`f-${f}`));
          if (pertama) gulirKe(pertama, { fokus: true });
          else setToast(pesanGalatWali(err, 'Data gagal disimpan. Silakan coba lagi.'));
        },
        onSettled: () => { mengirim.current = false; },
      },
    );
  };

  // Ambil data terbaru lalu ganti isi formulir dengannya (halaman memasang formulir baru). Draf hanya dibuang bila formulir
  // ini masih terpasang dan isinya masih sama dengan saat dikonfirmasi; selain itu draf dan versi dasarnya tidak disentuh.
  const gantiDenganTerbaru = async () => {
    setKonfirmasi(false);
    if (mengirim.current) return;
    mengirim.current = true;
    setMemuatUlang(true);
    setToast('');
    const saatKonfirmasi = form;
    const hasil = await onMuatUlang(() => {
      if (!hidup.current || !masihSama(saatKonfirmasi)) return false;
      hapusDraf();
      return true;
    });
    mengirim.current = false;
    if (hasil === 'diganti') return;
    setMemuatUlang(false);
    setToast(hasil === 'gagal' ? PESAN_MUAT_GAGAL : PESAN_TIDAK_DIGANTI);
  };
  const mintaMuatUlang = () => (adaPerubahan() ? setKonfirmasi(true) : gantiDenganTerbaru());

  return (
    <>
      <JudulHalaman judul={BAGIAN[bagian].judul} sub={`Untuk ${nama}. ${BAGIAN[bagian].bantuan}`} kembali={`${URL_DATA}?anak=${siswaId}`} />
      <IndikatorLangkah bagian={bagian} status={status} isian={isian} />

      <div className="dagr dafm">
        <div className="kt">
          {dipulihkan && (
            <Alert
              className="dant"
              severity="info"
              icon={<IconClock size={18} aria-hidden="true" />}
              action={<Button className="btn-t" color="inherit" disabled={terkunci} onClick={buangDraf}>Mulai dari awal</Button>}
            >
              Isian yang belum disimpan dipulihkan.
            </Alert>
          )}

          {usang && (
            <Alert className="dant warn" severity="warning" role="note" icon={<IconAlertCircle size={18} aria-hidden="true" />}>
              Ada jawaban yang perlu dilengkapi lagi.
            </Alert>
          )}

          {konflik && (
            <Alert id="f-konflik" className="dant warn" severity="warning" role="alert" icon={<IconAlertCircle size={18} aria-hidden="true" />}>
              {konflik}
              <div className="dant-a">
                <Button className="btn-p" variant="contained" disableElevation disabled={memuatUlang} onClick={mintaMuatUlang}>
                  Muat ulang data terbaru
                </Button>
                <Button className="btn-t" color="inherit" disabled={memuatUlang} onClick={() => setKonflik('')}>
                  Tetap di sini
                </Button>
              </div>
              {memuatUlang && <p role="status">{PESAN_MEMUAT_TERBARU}</p>}
            </Alert>
          )}

          {/* Terkunci: `disabled` untuk isian asli, `inert` untuk semua yang bisa diketuk. */}
          <Box component="fieldset" disabled={terkunci} inert={terkunci} aria-busy={terkunci} sx={{ border: 0, m: 0, p: 0, minInlineSize: 0, opacity: terkunci ? 0.6 : 1 }}>
            <Form nilai={form} ubah={terkunci ? abaikan : ubah} galat={galat} />
          </Box>

          {sibuk && (
            <Alert
              id="f-sibuk"
              className="dant warn"
              severity="warning"
              role="alert"
              icon={<IconAlertCircle size={18} aria-hidden="true" />}
              sx={{ mt: 2.5, mb: 0 }}
              action={<Button className="btn-t" color="inherit" disabled={sedang || jeda > 0} onClick={kirim}>Coba lagi</Button>}
            >
              {PESAN_SIBUK}
            </Alert>
          )}

          {dicoba && Object.keys(galatLokal).length > 0 && (
            <Alert className="dant warn" severity="warning" icon={<IconAlertCircle size={18} aria-hidden="true" />} sx={{ mt: 2.5, mb: 0 }}>
              Masih ada pertanyaan yang belum dijawab. Lengkapi yang ditandai merah.
            </Alert>
          )}
        </div>

        {/* Layar lebar: langkah pengisian + Simpan, menempel saat digulir. Ponsel: Simpan menempel di bawah layar. */}
        <aside className="dast" aria-label="Langkah pengisian">
          <LangkahPengisian bagian={bagian} status={status} isian={isian} onBuka={(k) => navigate(`${URL_WALI}/isi/${siswaId}/${k}`)} />
          <div className="daaksi">
            <Button
              className="btn-p"
              fullWidth
              variant="contained"
              disableElevation
              disabled={terkunci || jeda > 0}
              onClick={kirim}
              startIcon={sedang ? <CircularProgress size={18} color="inherit" /> : undefined}
            >
              {sedang ? 'Menyimpan…' : memuatUlang ? PESAN_MEMUAT_TERBARU : jeda > 0 ? `Coba lagi dalam ${jeda} detik` : 'Simpan'}
            </Button>
            <p>Isian yang belum disimpan tetap ada selama tab ini terbuka dan akun belum keluar.</p>
          </div>
        </aside>
      </div>

      <Dialog open={konfirmasi} onClose={() => setKonfirmasi(false)} fullWidth maxWidth="xs">
        <DialogTitle>Ganti isian dengan data terbaru?</DialogTitle>
        <DialogContent>
          <DialogContentText>Ketikan yang belum disimpan di formulir ini akan hilang.</DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setKonfirmasi(false)} sx={{ minHeight: 44 }}>Batal</Button>
          <Button variant="contained" disableElevation onClick={gantiDenganTerbaru} sx={{ minHeight: 44, fontWeight: 700 }}>Ganti</Button>
        </DialogActions>
      </Dialog>

      {/* Ponsel: di atas bilah Simpan supaya tidak tertutup. Desktop: posisi bawah biasa. */}
      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={6000}
        onClose={() => setToast('')}
        message={toast}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        sx={{ bottom: { xs: 'calc(env(safe-area-inset-bottom) + 96px) !important', md: '24px !important' } }}
        slotProps={{ content: { role: 'alert', sx: { borderRadius: '14px', fontSize: 15, fontWeight: 600 } } }}
      />
    </>
  );
};

FormBagian.propTypes = {
  siswaId: PropTypes.string.isRequired,
  bagian: PropTypes.string.isRequired,
  awal: PropTypes.object.isRequired,
  versiAwal: PropTypes.string,
  nama: PropTypes.string.isRequired,
  status: PropTypes.object,
  isian: PropTypes.object,
  onMuatUlang: PropTypes.func.isRequired,
};

// Halaman dibuka selagi simpanan bagian ini masih berjalan (mis. keluar lalu masuk lagi): tunggu dulu, supaya formulir
// berangkat dari hasilnya, bukan dari isian lama.
const TungguSimpan = ({ siswaId, bagian, children }) => {
  const berjalan = useIsMutating({ mutationKey: kunciSimpan(siswaId, bagian) }) > 0;
  const [siap, setSiap] = useState(() => !berjalan);
  if (!siap && !berjalan) setSiap(true);
  if (siap) return children;
  return (
    <Box role="status" sx={{ display: 'flex', gap: 2, alignItems: 'center', p: 2 }}>
      <CircularProgress size={24} />
      <span>Menunggu simpanan sebelumnya selesai…</span>
    </Box>
  );
};

TungguSimpan.propTypes = { siswaId: PropTypes.string.isRequired, bagian: PropTypes.string.isRequired, children: PropTypes.node };

const IsiDataWali = () => {
  const { siswaId, bagian } = useParams();
  const navigate = useNavigate();
  const valid = BAGIAN_KODE.includes(bagian);
  const { data, isLoading, isFetching, isFetchedAfterMount, error, refetch } = useDataAnak(valid ? siswaId : null, { segar: true });
  const tidakDitemukan = anakTidakDitemukan(error);
  // Naik setiap kali wali memilih memuat data terbaru: formulir dipasang ulang dari data itu.
  const [muatan, setMuatan] = useState(0);
  // Sesudah formulir pernah tampil, penyegaran di latar tidak menggantinya dengan kerangka.
  const kunciHalaman = `${siswaId}-${bagian}`;
  const [tampil, setTampil] = useState('');
  const memuat = isLoading || (tampil !== kunciHalaman && isFetching && !isFetchedAfterMount);
  if (!memuat && data && tampil !== kunciHalaman) setTampil(kunciHalaman);

  if (!valid) return <Navigate to={URL_DATA} replace />;

  const muatUlang = async (bolehGanti) => {
    const hasil = await refetch();
    if (hasil.isError) return 'gagal';
    if (!bolehGanti()) return 'dipertahankan';
    setMuatan((n) => n + 1);
    return 'diganti';
  };

  return (
    <PageContainer title={`${BAGIAN[bagian].judul} · Orang Tua / Wali`} description="Isi data anak">
      <div className="da isian" style={VARIABEL}>
        {memuat ? (
          <Rangka tinggi={[110, 160, 160, 160]} />
        ) : tidakDitemukan ? (
          <Galat
            pesan={`${PESAN_ANAK_TIDAK_DITEMUKAN}. Anak mungkin sudah tidak terhubung dengan akun ini.`}
            labelAksi="Kembali"
            onAksi={() => navigate(URL_DATA, { replace: true })}
          />
        ) : !data ? (
          // Penyegaran yang gagal tidak mengganti formulir yang sudah tampil: galat hanya bila belum ada data.
          <Galat pesan={pesanGalatWali(error, 'Data anak gagal dimuat.')} onAksi={() => refetch()} />
        ) : (
          <TungguSimpan key={kunciHalaman} siswaId={siswaId} bagian={bagian}>
            <FormBagian
              key={muatan}
              siswaId={siswaId}
              bagian={bagian}
              nama={data.siswa.nama.split(' ')[0]}
              awal={data.data[bagian] || isianKosong(bagian)}
              versiAwal={versiBagian(data, bagian)}
              status={data.status}
              isian={data.data}
              onMuatUlang={muatUlang}
            />
          </TungguSimpan>
        )}
      </div>
    </PageContainer>
  );
};

export default IsiDataWali;
