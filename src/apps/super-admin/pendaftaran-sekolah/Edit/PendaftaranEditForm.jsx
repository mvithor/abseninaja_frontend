import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Typography, MenuItem, FormControl, FormHelperText } from '@mui/material';
import Grid from '@mui/material/Grid';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CancelButton from 'src/components/button-group/CancelButton';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import CatatanSesudahMuatUlang from 'src/components/alerts/CatatanSesudahMuatUlang';
import { kunciSimpanEdit } from 'src/components/berkas/potretFormEdit';
import axiosInstance from 'src/utils/axiosInstance';
import {
  OPSI_MUTASI_TANPA_JEDA,
  penyimpanKunciHasilTidakPasti,
  useKunciHasilTidakPasti,
} from 'src/utils/hasilTidakPasti';
import { fetchAllPendaftaranSekolah, getPendaftaranSekolah } from 'src/store/apps/pendaftaran-sekolah';
import PanelGalatSimpan from './PanelGalatSimpan';
import DialogUbahBentuk from './DialogUbahBentuk';
import { labelBentuk, susunIsian } from './aturanUbahPendaftaran';
import {
  ambilBentukPendidikan,
  ambilPendaftaran,
  ambilStatusPendaftaran,
  bacaGalatUbah,
  kirimUbahPendaftaran,
  kunciDetailPendaftaran,
  ulangiMuatPendaftaran,
} from './permintaanUbahPendaftaran';

const TANPA_PILIHAN = Object.freeze({ status_id: null, bentuk: null });
const muatStatus = () => ambilStatusPendaftaran(axiosInstance);
const muatBentuk = () => ambilBentukPendidikan(axiosInstance);

/** Data daftar yang memuat sekolah ini dibuang, bukan sekadar ditandai usang, agar nilai lama tidak sempat tampil. */
const buangDaftarLama = (queryClient, dispatch) => {
  queryClient.removeQueries({ queryKey: ['fitur-tambahan-sekolah-list'] });
  queryClient.removeQueries({ queryKey: ['fitur-sekolah'] });
  // Daftar pendaftaran disimpan Redux dan dipersistensi, jadi dikosongkan dulu lalu dimuat ulang.
  dispatch(getPendaftaranSekolah([]));
  dispatch(fetchAllPendaftaranSekolah());
};

/** `awal` adalah data segar sekolah `id`; nilai tersimpan selanjutnya mengikuti cache detail id yang sama. */
const PendaftaranEditForm = ({ id, awal }) => {
  const navigate = useNavigate();
  const { data: terbaru } = useQuery({
    queryKey: kunciDetailPendaftaran(id),
    queryFn: () => ambilPendaftaran(axiosInstance, id),
    enabled: false,
    retry: ulangiMuatPendaftaran,
  });
  const tersimpan = terbaru ?? awal;
  const kueriStatus = useQuery({ queryKey: ['statusPendaftaran'], queryFn: muatStatus });
  const kueriBentuk = useQuery({ queryKey: ['bentukPendidikanDropdown'], queryFn: muatBentuk });
  const statusOptions = kueriStatus.data ?? [];
  const bentukOptions = kueriBentuk.data ?? [];
  const pilihanGagal = [kueriStatus, kueriBentuk].filter((kueri) => kueri.isError);

  const [pilihan, setPilihan] = useState(TANPA_PILIHAN);
  const [konfirmasi, setKonfirmasi] = useState(null);
  const [dataBerganti, setDataBerganti] = useState(false);
  const [galat, setGalat] = useState(null);
  const [pesanSukses, setPesanSukses] = useState('');

  const { status, bentuk, bentukLama, badan } = susunIsian(tersimpan, pilihan);
  const adaPerubahan = Object.keys(badan).length > 0;
  const namaStatus = (nilai) => statusOptions.find((o) => o.id === Number(nilai))?.status_pendaftaran;
  // Bentuk tersimpan tetap dapat tampil walau daftar pilihan belum atau gagal dimuat.
  const daftarBentuk = !bentukLama || bentukOptions.some((b) => b.kode === bentukLama)
    ? bentukOptions
    : [...bentukOptions, { kode: bentukLama, nama: tersimpan.BentukPendidikan?.nama ?? bentukLama }];

  const userId = useSelector((state) => state.user.userId);
  const queryClient = useQueryClient();
  const dispatch = useDispatch();
  const pindahRef = useRef(null);
  const terpasangRef = useRef(true);
  useEffect(() => {
    terpasangRef.current = true;
    return () => {
      terpasangRef.current = false;
      clearTimeout(pindahRef.current);
    };
  }, []);
  const namaKunci = `pendaftaran-sekolah:${userId}:${id}`;
  const kunci = useKunciHasilTidakPasti(namaKunci, { daftarKunciKueri: [kunciDetailPendaftaran(id)] });
  const mutationKey = kunciSimpanEdit('pendaftaran-sekolah', id);
  const kunciKirimRef = useRef(false);
  const sesiSama = (konteks) => konteks?.sesiKunci === penyimpanKunciHasilTidakPasti.sesi();

  const simpan = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationKey,
    mutationFn: (permintaan) => kirimUbahPendaftaran(axiosInstance, permintaan),
    onSuccess: (hasil, _isi, konteks) => {
      if (!sesiSama(konteks)) return;
      kunci.catatHasil({ hasilTidakPasti: false, sesi: konteks.sesiKunci });
      buangDaftarLama(queryClient, dispatch);
      // Sudah meninggalkan layar: jangan memindahkan pengguna dari halaman yang sedang dibuka.
      if (!terpasangRef.current) return;
      setPesanSukses(hasil.msg || 'Perubahan pendaftaran tersimpan.');
      pindahRef.current = setTimeout(() => navigate('/dashboard/super-admin/pendaftaran-sekolah'), 3000);
    },
    onError: (err, permintaan, konteks) => {
      if (!sesiSama(konteks)) return;
      const info = bacaGalatUbah(err);
      kunci.catatHasil({
        hasilTidakPasti: info.hasilTidakPasti, pesan: `${tersimpan.nama}: ${info.pesan}`, sesi: konteks.sesiKunci,
      });
      if (info.hasilTidakPasti) {
        buangDaftarLama(queryClient, dispatch);
        return;
      }
      setGalat({
        pesan: info.pesan,
        bentrok: info.fiturBentrok
          ? {
            fitur: info.fiturBentrok,
            bentuk: labelBentuk(permintaan.badan.bentuk_pendidikan_kode, bentukOptions, tersimpan),
          }
          : null,
      });
    },
    onSettled: () => { kunciKirimRef.current = false; },
  });

  const sedangMenyimpan = useIsMutating({ mutationKey }) > 0 || simpan.isPending;
  // Sesudah berhasil, formulir tetap terkunci sampai pindah ke daftar.
  const terkunci = sedangMenyimpan || kunci.terkunci || Boolean(pesanSukses);

  // Nilai tersimpan berganti selagi dialog terbuka: konfirmasi atas nilai lama tidak berlaku.
  const dialogBerlaku = konfirmasi
    && konfirmasi.bentukLama === bentukLama
    && (konfirmasi.badan.status_id === undefined || konfirmasi.statusLama === tersimpan.status_id);
  // Konfirmasi usang dibuang agar Simpan tidak buntu; tidak ada kiriman otomatis.
  useEffect(() => {
    if (!konfirmasi || dialogBerlaku) return;
    setKonfirmasi(null);
    setDataBerganti(true);
  }, [konfirmasi, dialogBerlaku]);

  // Tombol Simpan berada di bawah; pada layar sempit hasil di bagian atas digulirkan agar terlihat.
  const hasilRef = useRef(null);
  useEffect(() => {
    if (galat || pesanSukses || kunci.terkunci || dataBerganti) hasilRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [galat, pesanSukses, kunci.terkunci, dataBerganti]);

  const kirim = (isiBadan) => {
    if (kunciKirimRef.current || terkunci) return;
    kunciKirimRef.current = true;
    kunci.tutupCatatan();
    setGalat(null);
    setDataBerganti(false);
    simpan.mutate({ id, badan: isiBadan });
  };

  const ubah = (e) => {
    const { name, value } = e.target;
    setPilihan((lama) => ({ ...lama, [name === 'status_id' ? 'status_id' : 'bentuk']: value }));
  };

  const tekanSimpan = (e) => {
    e.preventDefault();
    if (!adaPerubahan || dialogBerlaku || terkunci || kunciKirimRef.current) return;
    if (badan.bentuk_pendidikan_kode) {
      setDataBerganti(false);
      setKonfirmasi({ badan, bentukLama, statusLama: tersimpan.status_id });
      return;
    }
    kirim(badan);
  };

  const konfirmasiUbah = () => {
    setKonfirmasi(null);
    kirim(konfirmasi.badan);
  };

  const rincian = [
    ['Nama Sekolah', tersimpan.nama],
    ['NPSN', tersimpan.npsn],
    ['Nama Admin', tersimpan.nama_admin],
    ['Zona Waktu', tersimpan.timezone_sekolah],
  ];

  return (
    <Box component="form" onSubmit={tekanSimpan} noValidate>
      {/* Jarak gulir agar panel tidak tertutup bilah atas yang menempel. */}
      <Box ref={hasilRef} sx={{ scrollMarginTop: '96px' }}>
        <PanelHasilTidakPasti
          entri={kunci.entri}
          labelDaftar="data sekolah ini"
          onMuatUlang={kunci.muatUlang}
          dinonaktifkan={sedangMenyimpan}
          sx={{ mb: 2 }}
        />
        <CatatanSesudahMuatUlang catatan={kunci.catatan} onTutup={kunci.tutupCatatan} sx={{ mb: 2 }}>
          <Typography variant="body2">
            {adaPerubahan
              ? 'Isian belum sama dengan data server. Tekan Simpan bila masih diperlukan.'
              : 'Isian sama dengan data server.'}
          </Typography>
        </CatatanSesudahMuatUlang>
        {dataBerganti ? (
          <Alert severity="warning" role="alert" onClose={() => setDataBerganti(false)} sx={{ mb: 2 }}>
            {adaPerubahan
              ? 'Data server berubah selagi konfirmasi terbuka, sehingga belum ada yang dikirim. Periksa nilai '
                + 'tersimpan di bawah isian, lalu tekan Simpan lagi.'
              : 'Data server berubah selagi konfirmasi terbuka. Isian sudah sama dengan data server; tidak ada yang '
                + 'perlu disimpan.'}
          </Alert>
        ) : null}
        <PanelGalatSimpan galat={galat} onTutup={() => setGalat(null)} />
        {pesanSukses ? <Alert severity="success" sx={{ mb: 2 }}>{pesanSukses}</Alert> : null}
      </Box>
      {pilihanGagal.length > 0 ? (
        <Alert
          severity="warning"
          sx={{ mb: 2 }}
          action={(
            <Button color="inherit" size="small" onClick={() => pilihanGagal.forEach((kueri) => kueri.refetch())}>
              Coba Lagi
            </Button>
          )}
        >
          Daftar pilihan belum dapat dimuat.
        </Alert>
      ) : null}

      <Typography variant="h6" gutterBottom>Informasi Sekolah</Typography>
      <Grid container spacing={2} rowSpacing={1} sx={{ mb: 4 }}>
        {rincian.map(([label, nilai]) => (
          <Grid key={label} size={{ xs: 12, md: 6 }}>
            <CustomFormLabel>{label}</CustomFormLabel>
            <Typography variant="body1" sx={{ pt: 1, fontWeight: 500, overflowWrap: 'anywhere' }}>
              {nilai || '—'}
            </Typography>
          </Grid>
        ))}
      </Grid>

      <Typography variant="h6" gutterBottom>Status dan Bentuk Pendidikan</Typography>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="status_id">Status</CustomFormLabel>
          <FormControl fullWidth>
            <CustomSelect
              id="status_id"
              name="status_id"
              value={namaStatus(status) ? Number(status) : ''}
              onChange={ubah}
              disabled={terkunci}
              displayEmpty
            >
              <MenuItem value="" disabled>Pilih status...</MenuItem>
              {statusOptions.map((opt) => (
                <MenuItem key={opt.id} value={opt.id}>{opt.status_pendaftaran}</MenuItem>
              ))}
            </CustomSelect>
            <FormHelperText>{`Status saat ini: ${namaStatus(tersimpan.status_id) ?? '—'}`}</FormHelperText>
          </FormControl>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <CustomFormLabel htmlFor="bentuk_pendidikan_kode">Bentuk Pendidikan</CustomFormLabel>
          <FormControl fullWidth>
            <CustomSelect
              id="bentuk_pendidikan_kode"
              name="bentuk_pendidikan_kode"
              value={bentuk}
              onChange={ubah}
              disabled={terkunci}
              displayEmpty
            >
              {/* Pilihan kosong hanya dapat dipakai kembali selama bentuk memang belum tersimpan. */}
              <MenuItem value="" disabled={Boolean(bentukLama)}>Pilih Bentuk Pendidikan</MenuItem>
              {daftarBentuk.map((b) => (
                <MenuItem key={b.kode} value={b.kode} sx={{ whiteSpace: 'normal' }}>
                  {`${b.nama} (${b.kode})`}
                </MenuItem>
              ))}
            </CustomSelect>
            {/* Sesudah berhasil, nilai di layar belum dimuat ulang sehingga tidak disebut tersimpan. */}
            {pesanSukses ? null : (
              <FormHelperText>
                {bentukLama
                  ? `Tersimpan: ${labelBentuk(bentukLama, bentukOptions, tersimpan)}`
                  : 'Tersimpan: belum diisi; fitur tambahan tidak dapat dinyalakan'}
                {badan.bentuk_pendidikan_kode && !terkunci ? '. Pilihan belum disimpan; tekan Simpan.' : ''}
              </FormHelperText>
            )}
          </FormControl>
        </Grid>
      </Grid>

      <Box sx={{ display: 'flex', justifyContent: 'flex-start', gap: 2, mt: 4 }}>
        {/* Bukan `SubmitButton`: komponen itu tidak meneruskan `disabled`. */}
        <Button type="submit" variant="contained" disabled={!adaPerubahan || terkunci}>
          {sedangMenyimpan ? 'Menyimpan...' : 'Simpan'}
        </Button>
        <CancelButton onClick={() => navigate(-1)} />
      </Box>

      {dialogBerlaku ? (
        <DialogUbahBentuk
          namaSekolah={tersimpan.nama}
          bentukLama={labelBentuk(konfirmasi.bentukLama, bentukOptions, tersimpan)}
          bentukBaru={labelBentuk(konfirmasi.badan.bentuk_pendidikan_kode, bentukOptions, tersimpan)}
          statusBaru={namaStatus(konfirmasi.badan.status_id)}
          onBatal={() => setKonfirmasi(null)}
          onKonfirmasi={konfirmasiUbah}
        />
      ) : null}
    </Box>
  );
};

PendaftaranEditForm.propTypes = {
  id: PropTypes.string.isRequired,
  awal: PropTypes.object.isRequired,
};

export default PendaftaranEditForm;
