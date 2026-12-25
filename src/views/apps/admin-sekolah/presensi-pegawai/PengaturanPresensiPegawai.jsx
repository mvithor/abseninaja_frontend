// Admin sekolah: "Pengaturan Presensi Pegawai". Hanya pengaturan (titik sekolah, radius, jam kerja). Admin TIDAK
// melihat data kehadiran. Sakelar fitur `presensi_pegawai` diatur server, bukan dari web; halaman ini terbuka walau sakelar
// mati supaya titik dan jam kerja dapat diisi lebih dulu. Sakelar boleh menyala sebelum keduanya terisi: server yang menahan
// presensi masuk, dan menolak (409) mengosongkan titik atau menghapus jam bawaan yang sudah terisi selagi menyala.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, CircularProgress, Link as TautanMui, FormControlLabel, Checkbox, Typography,
} from '@mui/material';
import { IconCurrentLocation, IconDeviceFloppy, IconEdit, IconPlus, IconRefresh, IconTrash } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import DialogKonfirmasi from 'src/components/dialog/DialogKonfirmasi';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import { OPSI_MUTASI_TANPA_JEDA } from 'src/utils/hasilTidakPasti';
import { jagaMutasiSesi } from 'src/utils/cacheSesi';
import axiosInstance from 'src/utils/axiosInstance';
import { formatTanggal } from 'src/apps/agenda-akademik/aturanAgenda';
import { pemicuYangDicatat, pulihkanFokus } from 'src/apps/admin-sekolah/agenda-akademik/Kalender/fokus';
import {
  bacaGalat, hapusJamKerja, pesanGalatTulis, kunciJamKerja, kunciPengaturan, simpanPengaturan,
} from 'src/apps/presensi-pegawai/apiPresensiPegawai';
import { opsiJamKerja, opsiPengaturan } from 'src/apps/presensi-pegawai/kueriPresensi';
import {
  KUNCI_FITUR_PRESENSI_PEGAWAI, adaFiturAktif, pilihFiturAktif, pilihLabelJabatanKepalaKecil, pilihPresensiDinyatakanMati,
} from 'src/utils/sekolahSesi';
import { ALASAN_LOKASI, bacaLokasiSekali, pesanLokasiAdmin } from 'src/apps/presensi-pegawai/geolokasi';
import {
  BATAS_AKURASI_BURUK_M, teksAdminTanpaData,
} from 'src/apps/presensi-pegawai/aturanPresensi';
import {
  RADIUS, adalahJamBawaan, isianJam, isianJamBawaan, isianTitik, peringatanAkurasi, susunBadanPengaturan, tautanPeta,
  teksAkurasi, teksHariKerja,
} from 'src/apps/presensi-pegawai/aturanJamKerja';
import KartuPresensi from 'src/apps/presensi-pegawai/KartuPresensi';
import CatatanPemantauan from 'src/apps/presensi-pegawai/CatatanPemantauan';
import { PanelGalat, PanelMemuat } from 'src/apps/presensi-pegawai/PanelKeadaan';
import IsianJam from 'src/apps/presensi-pegawai/admin/IsianJam';
import DialogJamKerja from 'src/apps/presensi-pegawai/admin/DialogJamKerja';

const sama = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Halaman selebar area isi. Bila area isinya (bukan layarnya, karena sidebar memakan tempat) cukup lebar, form pengaturan
// dan daftar jam kerja bersebelahan agar isian tidak melar; di bawah itu bersusun.
const WADAH_HALAMAN = { display: 'grid', gap: 2, containerType: 'inline-size' };
const SUSUNAN_KARTU = {
  display: 'grid',
  gap: 2,
  '@container (min-width: 1000px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', alignItems: 'start' },
};

// Tanpa jam yang berlaku pada suatu tanggal, server menolak presensi masuk (PENGATURAN_PRESENSI_BELUM_LENGKAP).
// `jam` null saat dialog menutup. Selagi `menyala`, server menolak penghapusan jam bawaan (409 JAM_KERJA_WAJIB_SAAT_AKTIF),
// jadi tombol Hapus di dialog dinonaktifkan.
const teksHapusJam = (jam, adaBawaan, menyala) => {
  if (jam && adalahJamBawaan(jam)) {
    const akibat = 'Tanpa jam bawaan, pegawai tidak dapat melakukan presensi masuk pada hari di luar periode khusus.';
    return menyala ? `${akibat} Selagi presensi pegawai aktif, jam bawaan tidak dapat dihapus.` : akibat;
  }
  return adaBawaan
    ? 'Periode khusus ini dihapus dan jam bawaan berlaku kembali pada tanggalnya.'
    : 'Periode khusus ini dihapus. Tanpa jam bawaan, pegawai tidak dapat melakukan presensi masuk pada tanggal di luar periode khusus lain.';
};

const RingkasJam = ({ jam }) => (
  <Typography variant="body2" color="text.secondary">
    {`${jam.jam_masuk?.slice(0, 5)} sampai ${jam.jam_pulang?.slice(0, 5)} | toleransi ${jam.toleransi_menit} menit | ${teksHariKerja(jam.hari_kerja)}`}
  </Typography>
);

const BELUM_AKTIF = 'Presensi pegawai belum aktif untuk sekolah ini.';
const BOLEH_DIISI = `${BELUM_AKTIF} Titik sekolah dan jam kerja dapat diisi lebih dulu.`;
const BELUM_DAPAT_DIBUKA = `${BELUM_AKTIF} Titik sekolah dan jam kerja belum dapat dibuka.`;

// `onUlang` hanya untuk server yang masih menolak halaman ini saat sakelar mati.
const CatatanBelumAktif = ({ children, onUlang, mengulang = false }) => (
  <Alert
    severity="info"
    role="status"
    sx={{ alignItems: 'center' }}
    action={onUlang ? (
      <Button
        color="inherit" size="small" onClick={onUlang} disabled={mengulang}
        startIcon={<IconRefresh size={16} aria-hidden="true" />} sx={{ minHeight: 44 }}
      >
        Coba lagi
      </Button>
    ) : null}
  >
    {children}
  </Alert>
);

const FormPengaturan = ({ data, userId }) => {
  const queryClient = useQueryClient();
  const awal = useMemo(() => ({
    titik: isianTitik(data),
    jam: data.jam_kerja ? isianJam(data.jam_kerja) : null,
  }), [data]);
  const [titik, setTitik] = useState(awal.titik);
  const [jam, setJam] = useState(awal.jam ?? isianJamBawaan());
  const [aturJam, setAturJam] = useState(false);
  const [galat, setGalat] = useState({});
  const [galatServer, setGalatServer] = useState('');
  const [sukses, setSukses] = useState('');
  const [infoLokasi, setInfoLokasi] = useState({ teks: '', peringatan: '' });
  const [membaca, setMembaca] = useState(false);
  const sedangKirim = useRef(false);
  const awalSebelumnya = useRef(awal);
  // Sakelar belum diketahui dibaca sebagai tidak menyala: larangan mengosongkan titik hanya disebut bila pasti menyala.
  const menyala = adaFiturAktif(useSelector(pilihFiturAktif), KUNCI_FITUR_PRESENSI_PEGAWAI);

  const kotor = !sama(titik, awal.titik) || (awal.jam ? !sama(jam, awal.jam) : aturJam);

  // Data baru dari server menggantikan isian per bagian: titik dan jam dinilai TERPISAH. Jam bawaan dapat berubah dari
  // daftar jam kerja di bawah saat titik masih kotor (dan sebaliknya); bagian yang bersih mengikuti server, bagian yang
  // kotor tetap, supaya Simpan tidak menimpa jam yang baru disimpan dengan nilai lama.
  useEffect(() => {
    if (awalSebelumnya.current === awal) return;
    const lama = awalSebelumnya.current;
    const titikBersih = sama(titik, lama.titik);
    const jamBersih = lama.jam ? sama(jam, lama.jam) : !aturJam;
    awalSebelumnya.current = awal;
    if (titikBersih) setTitik(awal.titik);
    if (jamBersih) {
      setJam(awal.jam ?? isianJamBawaan());
      setAturJam(false);
    }
  }, [awal, titik, jam, aturJam]);

  // Perubahan yang belum disimpan tidak hilang diam-diam saat tab ditutup atau dimuat ulang.
  useEffect(() => {
    if (!kotor) return undefined;
    const jaga = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', jaga);
    return () => window.removeEventListener('beforeunload', jaga);
  }, [kotor]);

  // Jawaban yang tiba sesudah keluar atau ganti akun tidak menulis cache dan tidak mengisi isian (jagaMutasiSesi).
  const mutasi = useMutation(jagaMutasiSesi({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: (badan) => simpanPengaturan(axiosInstance, badan),
    onSuccess: (hasil) => {
      queryClient.setQueryData(kunciPengaturan(userId), hasil);
      queryClient.invalidateQueries({ queryKey: kunciJamKerja(userId), exact: true });
      // Isian mengikuti hasil simpanan server (jawaban PUT sama dengan GET).
      setTitik(isianTitik(hasil));
      setJam(hasil.jam_kerja ? isianJam(hasil.jam_kerja) : isianJamBawaan());
      setAturJam(false);
      setGalat({});
      // Titik sudah tersimpan: keterangan "titik belum tersimpan" dari pembacaan lokasi tidak berlaku lagi.
      setInfoLokasi({ teks: '', peringatan: '' });
      setSukses('Pengaturan presensi tersimpan.');
      setGalatServer('');
    },
    onError: (err) => {
      const info = bacaGalat(err);
      setGalatServer(pesanGalatTulis(info));
      if (info.hasilTidakPasti) queryClient.invalidateQueries({ queryKey: ['presensi-pengaturan', userId] });
    },
    onSettled: () => { sedangKirim.current = false; },
  }));
  const mengirim = mutasi.isPending;

  const simpan = (e) => {
    e.preventDefault();
    if (sedangKirim.current || mengirim) return;
    setSukses('');
    setGalatServer('');
    const hasil = susunBadanPengaturan({ titik, jam, jamAwal: awal.jam, aturJam });
    setGalat(hasil.galat);
    if (!hasil.badan) return;
    sedangKirim.current = true;
    mutasi.mutate(hasil.badan);
  };

  const gunakanLokasi = async () => {
    if (membaca) return;
    setMembaca(true);
    setInfoLokasi({ teks: 'Membaca lokasi...', peringatan: '' });
    try {
      const hasil = await bacaLokasiSekali(navigator.geolocation);
      if (!hasil.ada) {
        setInfoLokasi({ teks: pesanLokasiAdmin(hasil.alasan ?? ALASAN_LOKASI.TIDAK_TERSEDIA), peringatan: '' });
        return;
      }
      const { latitude, longitude, accuracy } = hasil.koordinat ?? {};
      if (![latitude, longitude].every(Number.isFinite)) {
        setInfoLokasi({ teks: pesanLokasiAdmin(ALASAN_LOKASI.TIDAK_TERSEDIA), peringatan: '' });
        return;
      }
      setTitik((s) => ({ ...s, lintang: String(Number(latitude.toFixed(6))), bujur: String(Number(longitude.toFixed(6))) }));
      setInfoLokasi({
        teks: `Lokasi terisi. ${teksAkurasi(accuracy) ?? ''} Periksa lalu tekan Simpan; titik belum tersimpan.`.replace('  ', ' '),
        peringatan: peringatanAkurasi(accuracy) ?? '',
      });
    } finally {
      setMembaca(false);
    }
  };

  const ubahTitik = (kunci) => (e) => setTitik((s) => ({ ...s, [kunci]: e.target.value }));
  const peta = tautanPeta(titik.lintang, titik.bujur);
  const tampilJam = Boolean(awal.jam) || aturJam;

  return (
    <KartuPresensi component="form" onSubmit={simpan} noValidate aria-labelledby="judul-titik">
      <Typography id="judul-titik" variant="h5" component="h2" sx={{ fontWeight: 700 }}>Titik sekolah dan jam kerja bawaan</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
        Bila titik diisi, presensi masuk dan pulang memeriksa lokasi: presensi tanpa lokasi, dengan ketelitian lokasi lebih buruk
        dari {BATAS_AKURASI_BURUK_M} meter, atau di luar area sekolah ditolak. Area sekolah mengikuti radius di sekitar titik, dan
        ketelitian lokasi ponsel ikut diperhitungkan.
        {' Selama lintang dan bujur kosong atau belum ada jam kerja yang berlaku (jam bawaan atau periode khusus), pegawai belum dapat melakukan presensi masuk.'}
        {menyala && ' Selagi presensi pegawai aktif, titik yang sudah tersimpan tidak dapat dikosongkan.'}
      </Typography>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 2 }}>
        <Box>
          <CustomFormLabel htmlFor="titik-lintang">Lintang</CustomFormLabel>
          <CustomTextField
            id="titik-lintang" fullWidth value={titik.lintang} onChange={ubahTitik('lintang')} disabled={mengirim}
            inputProps={{ inputMode: 'decimal' }} error={Boolean(galat.lintang)} helperText={galat.lintang ?? 'Antara -90 dan 90'}
          />
        </Box>
        <Box>
          <CustomFormLabel htmlFor="titik-bujur">Bujur</CustomFormLabel>
          <CustomTextField
            id="titik-bujur" fullWidth value={titik.bujur} onChange={ubahTitik('bujur')} disabled={mengirim}
            inputProps={{ inputMode: 'decimal' }} error={Boolean(galat.bujur)} helperText={galat.bujur ?? 'Antara -180 dan 180'}
          />
        </Box>
      </Box>
      <Box sx={{ maxWidth: 260 }}>
        <CustomFormLabel htmlFor="titik-radius">Radius (meter)</CustomFormLabel>
        <CustomTextField
          id="titik-radius" fullWidth value={titik.radius} onChange={ubahTitik('radius')} disabled={mengirim}
          inputProps={{ inputMode: 'numeric' }} error={Boolean(galat.radius)}
          helperText={galat.radius ?? `${RADIUS.min} sampai ${RADIUS.maks}; bawaan ${RADIUS.bawaan}`}
        />
      </Box>

      <Box sx={{ mt: 2, display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
        <Button
          variant="outlined"
          onClick={gunakanLokasi}
          disabled={membaca || mengirim}
          aria-disabled={membaca || mengirim}
          startIcon={membaca ? <CircularProgress size={18} aria-hidden="true" /> : <IconCurrentLocation size={18} aria-hidden="true" />}
          sx={{ minHeight: 44 }}
        >
          Gunakan lokasi saya sekarang
        </Button>
        {peta && (
          <TautanMui href={peta} target="_blank" rel="noopener noreferrer" sx={{ minHeight: 44, display: 'inline-flex', alignItems: 'center' }}>
            Buka di peta
          </TautanMui>
        )}
      </Box>
      <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.5 }}>
        Tekan tombol ini saat berada di sekolah. Peramban akan meminta izin lokasi.
      </Typography>
      <Box role="status" aria-live="polite">
        {infoLokasi.teks && <Typography variant="body2" sx={{ mt: 1 }}>{infoLokasi.teks}</Typography>}
        {infoLokasi.peringatan && <Alert severity="warning" sx={{ mt: 1 }}>{infoLokasi.peringatan}</Alert>}
      </Box>

      <Box sx={{ borderTop: '1px solid', borderColor: 'grey.300', mt: 3, pt: 1 }}>
        <Typography variant="h6" component="h3" sx={{ fontWeight: 600, mt: 1.5 }}>Jam kerja bawaan</Typography>
        {!awal.jam && (
          <FormControlLabel
            sx={{ minHeight: 44 }}
            control={<Checkbox checked={aturJam} onChange={(e) => setAturJam(e.target.checked)} disabled={mengirim} />}
            label="Atur jam kerja bawaan sekarang"
          />
        )}
        {tampilJam ? (
          <IsianJam
            idDasar="bawaan"
            isian={jam}
            galat={galat}
            awalanGalat="jam_"
            disabled={mengirim}
            onUbah={(bagian) => setJam((s) => ({ ...s, ...bagian }))}
          />
        ) : (
          <Typography variant="body2" color="text.secondary">
            Jam kerja bawaan belum diatur. Tanpa jam bawaan, pegawai tidak dapat melakukan presensi masuk pada tanggal di luar periode khusus.
          </Typography>
        )}
      </Box>

      {kotor && (
        <Alert severity="warning" sx={{ mt: 2 }} role="status">
          Ada perubahan yang belum disimpan.
        </Alert>
      )}
      <Box role="alert" aria-live="assertive">
        {galatServer && <Alert severity="error" sx={{ mt: 2 }}>{galatServer}</Alert>}
      </Box>
      <Box role="status" aria-live="polite">
        {sukses && <Alert severity="success" sx={{ mt: 2 }} onClose={() => setSukses('')}>{sukses}</Alert>}
      </Box>

      <Box sx={{ mt: 3, display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
        <Button
          type="submit"
          variant="contained"
          disabled={mengirim}
          aria-disabled={mengirim}
          startIcon={mengirim ? <CircularProgress size={18} color="inherit" aria-hidden="true" /> : <IconDeviceFloppy size={18} aria-hidden="true" />}
          sx={{ minHeight: 44 }}
        >
          {mengirim ? 'Menyimpan...' : 'Simpan pengaturan'}
        </Button>
        {kotor && !mengirim && (
          <Button
            variant="outlined"
            color="secondary"
            onClick={() => { setTitik(awal.titik); setJam(awal.jam ?? isianJamBawaan()); setAturJam(false); setGalat({}); }}
            sx={{ minHeight: 44 }}
          >
            Batalkan perubahan
          </Button>
        )}
      </Box>
    </KartuPresensi>
  );
};

const DaftarJamKerja = ({ userId }) => {
  const queryClient = useQueryClient();
  const kueri = useQuery(opsiJamKerja(axiosInstance, userId));
  const [dialog, setDialog] = useState(null); // { jam }
  const [akanDihapus, setAkanDihapus] = useState(null);
  const [pesan, setPesan] = useState('');
  const [galat, setGalat] = useState('');
  const pemicu = useRef(null);
  const sedangHapus = useRef(false);
  const menyala = adaFiturAktif(useSelector(pilihFiturAktif), KUNCI_FITUR_PRESENSI_PEGAWAI);

  const kembaliKePemicu = () => {
    const kembali = pemicu.current;
    pemicu.current = null;
    if (kembali) setTimeout(() => pulihkanFokus(kembali), 0);
  };
  const muatUlang = () => {
    queryClient.invalidateQueries({ queryKey: kunciJamKerja(userId), exact: true });
    // Jam bawaan juga tampil di form pengaturan.
    queryClient.invalidateQueries({ queryKey: kunciPengaturan(userId), exact: true });
  };

  const hapus = useMutation(jagaMutasiSesi({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: (id) => hapusJamKerja(axiosInstance, id),
    onSuccess: () => { setAkanDihapus(null); setPesan('Jam kerja dihapus.'); muatUlang(); kembaliKePemicu(); },
    onError: (err) => {
      const info = bacaGalat(err);
      setAkanDihapus(null);
      setGalat(pesanGalatTulis(info));
      if (info.hasilTidakPasti || info.status === 404) muatUlang();
      kembaliKePemicu();
    },
    onSettled: () => { sedangHapus.current = false; },
  }));

  const bukaDialog = (jam, elemen) => {
    pemicu.current = pemicuYangDicatat(elemen);
    setPesan('');
    setGalat('');
    setDialog({ jam });
  };

  const daftar = kueri.data ?? [];
  const adaBawaan = daftar.some(adalahJamBawaan);

  let isi;
  if (kueri.isPending) isi = <PanelMemuat teks="Memuat jam kerja..." />;
  else if (kueri.isError && kueri.error?.fiturMati) {
    isi = <CatatanBelumAktif onUlang={() => kueri.refetch()} mengulang={kueri.isFetching}>{BELUM_DAPAT_DIBUKA}</CatatanBelumAktif>;
  } else if (kueri.isError) {
    isi = <PanelGalat galat={kueri.error} judulFiturMati={BELUM_AKTIF} onUlang={() => kueri.refetch()} mengulang={kueri.isFetching} />;
  } else if (daftar.length === 0) {
    isi = <Typography variant="body2" color="text.secondary">Belum ada jam kerja, sehingga pegawai belum dapat melakukan presensi masuk. Tambahkan jam bawaan terlebih dulu.</Typography>;
  } else {
    isi = (
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.5 }}>
        {daftar.map((jam) => {
          const bawaan = adalahJamBawaan(jam);
          return (
            <Box key={jam.id} component="li" sx={{ border: '1px solid', borderColor: 'grey.300', borderRadius: '8px', p: 2 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                {bawaan ? 'Jam bawaan' : `Periode khusus: ${formatTanggal(jam.berlaku_mulai, { denganHari: false })} sampai ${formatTanggal(jam.berlaku_sampai, { denganHari: false })}`}
              </Typography>
              <RingkasJam jam={jam} />
              <Box sx={{ mt: 1.5, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <Button
                  size="small" variant="outlined" onClick={(e) => bukaDialog(jam, e.currentTarget)}
                  startIcon={<IconEdit size={16} aria-hidden="true" />} sx={{ minHeight: 44 }}
                  aria-label={`Ubah ${bawaan ? 'jam bawaan' : 'periode khusus'}`}
                >
                  Ubah
                </Button>
                <Button
                  size="small" variant="outlined" color="error"
                  onClick={(e) => { pemicu.current = pemicuYangDicatat(e.currentTarget); setPesan(''); setGalat(''); setAkanDihapus(jam); }}
                  startIcon={<IconTrash size={16} aria-hidden="true" />} sx={{ minHeight: 44 }}
                  aria-label={`Hapus ${bawaan ? 'jam bawaan' : 'periode khusus'}`}
                >
                  Hapus
                </Button>
              </Box>
            </Box>
          );
        })}
      </Box>
    );
  }

  return (
    <KartuPresensi aria-labelledby="judul-jam">
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography id="judul-jam" variant="h5" component="h2" sx={{ fontWeight: 700 }}>Jam kerja</Typography>
        <Button
          variant="contained"
          onClick={(e) => bukaDialog(null, e.currentTarget)}
          startIcon={<IconPlus size={18} aria-hidden="true" />}
          sx={{ minHeight: 44 }}
          disabled={kueri.isPending}
        >
          Tambah jam kerja
        </Button>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
        Periode khusus menimpa jam bawaan pada tanggalnya. Bila beberapa periode cocok, tanggal mulai terbaru yang berlaku.
      </Typography>
      <Box aria-busy={kueri.isFetching}>{isi}</Box>
      <Box role="status" aria-live="polite">
        {pesan && <Alert severity="success" sx={{ mt: 2 }} onClose={() => setPesan('')}>{pesan}</Alert>}
      </Box>
      <Box role="alert">
        {galat && <Alert severity="error" sx={{ mt: 2 }} onClose={() => setGalat('')}>{galat}</Alert>}
      </Box>

      {dialog && (
        <DialogJamKerja
          key={dialog.jam?.id ?? 'baru'}
          buka
          jam={dialog.jam}
          adaBawaan={adaBawaan}
          onTutup={() => { setDialog(null); kembaliKePemicu(); }}
          onBerhasil={(_, aksi) => { setDialog(null); setPesan(`Jam kerja ${aksi}.`); muatUlang(); kembaliKePemicu(); }}
        />
      )}
      <DialogKonfirmasi
        buka={Boolean(akanDihapus)}
        judul="Hapus jam kerja?"
        isi={teksHapusJam(akanDihapus, adaBawaan, menyala)}
        tombol="Hapus"
        sibuk={hapus.isPending}
        bisaKonfirmasi={!(menyala && akanDihapus && adalahJamBawaan(akanDihapus))}
        onTutup={() => { setAkanDihapus(null); kembaliKePemicu(); }}
        onKonfirmasi={() => {
          if (sedangHapus.current || !akanDihapus) return;
          sedangHapus.current = true;
          hapus.mutate(akanDihapus.id);
        }}
      />
    </KartuPresensi>
  );
};

const PengaturanPresensiPegawai = () => {
  const userId = useSelector((state) => state.user.userId);
  const jabatanKecil = useSelector(pilihLabelJabatanKepalaKecil);
  const mati = useSelector(pilihPresensiDinyatakanMati);
  const kueri = useQuery(opsiPengaturan(axiosInstance, userId));

  let isi;
  if (kueri.isPending) isi = <PanelMemuat teks="Memuat pengaturan presensi..." />;
  else if (kueri.isError && kueri.error?.fiturMati) {
    isi = <CatatanBelumAktif onUlang={() => kueri.refetch()} mengulang={kueri.isFetching}>{BELUM_DAPAT_DIBUKA}</CatatanBelumAktif>;
  } else if (kueri.isError) {
    isi = <PanelGalat galat={kueri.error} judulFiturMati={BELUM_AKTIF} onUlang={() => kueri.refetch()} mengulang={kueri.isFetching} />;
  } else {
    isi = (
      <>
        {mati && <CatatanBelumAktif>{BOLEH_DIISI}</CatatanBelumAktif>}
        <Box sx={SUSUNAN_KARTU}>
          <FormPengaturan data={kueri.data} userId={userId} />
          {!kueri.isError && <DaftarJamKerja userId={userId} />}
        </Box>
      </>
    );
  }

  return (
    <PageContainer title="Pengaturan Presensi Pegawai" description="Titik sekolah, radius, dan jam kerja presensi pegawai">
      <Box sx={WADAH_HALAMAN}>
        <Box>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>Pengaturan Presensi Pegawai</Typography>
          <CatatanPemantauan teks={teksAdminTanpaData(jabatanKecil)} sx={{ mt: 1 }} />
        </Box>
        {isi}
      </Box>
    </PageContainer>
  );
};

export default PengaturanPresensiPegawai;
