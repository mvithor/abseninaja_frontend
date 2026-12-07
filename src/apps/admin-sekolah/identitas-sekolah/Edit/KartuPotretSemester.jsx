import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Chip, CircularProgress, Stack, Typography } from '@mui/material';
import ParentCard from 'src/components/shared/ParentCard';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import CatatanSesudahMuatUlang from 'src/components/alerts/CatatanSesudahMuatUlang';
import { kunciSimpanEdit } from 'src/components/berkas/potretFormEdit';
import axiosInstance from 'src/utils/axiosInstance';
import {
  OPSI_MUTASI_TANPA_JEDA,
  PESAN_LAYANAN_BELUM_TERSEDIA,
  penyimpanKunciHasilTidakPasti,
  useKunciHasilTidakPasti,
} from 'src/utils/hasilTidakPasti';
import { LABEL_BIDANG } from '../identitasSekolah';
import {
  PESAN_MUAT_POTRET,
  ambilPotretSemester,
  bacaGalatPotret,
  bidangPotretBerubah,
  gabungPotretSesudahMuatUlang,
  isianDariPotret,
  kunciKueriPotret,
  labelSemester,
  ringkasanPotretSesudahMuatUlang,
  simpanPotret,
  susunBadanPotret,
  validasiPotret,
} from '../potretSemester';
import DialogPotretSemester from './DialogPotretSemester';

const muatPotret = () => ambilPotretSemester(axiosInstance);

const nilaiTandaTangan = (butir) => {
  if (butir.aktif) {
    return (
      <Typography variant="body2" color="textSecondary">
        Memakai identitas sekolah saat ini (nama dan NIP pada formulir di atas).
      </Typography>
    );
  }
  if (!butir.potret) {
    return (
      <Typography variant="body2" color="textSecondary">
        Belum ada; kolom tanda tangan dikosongkan di rekap
      </Typography>
    );
  }
  return ['kepala_sekolah', 'nip_kepala_sekolah'].map((bidang) => (
    <Box key={bidang} sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1 }}>
      <Typography variant="body2" color="textSecondary">{`${LABEL_BIDANG[bidang]}:`}</Typography>
      <Typography variant="body2" sx={{ overflowWrap: 'anywhere', minWidth: 0 }}>
        {butir.potret[bidang] || 'Dikosongkan'}
      </Typography>
    </Box>
  ));
};

/** Kartu mandiri: kueri dan mutasinya terpisah dari formulir identitas dan logo. */
const KartuPotretSemester = ({ userId }) => {
  const queryClient = useQueryClient();
  const queryKey = kunciKueriPotret(userId);
  const { data, isError, error, isFetching, refetch } = useQuery({
    queryKey,
    queryFn: muatPotret,
    refetchOnMount: 'always',
    // Satu kali muat berarti satu permintaan; pengulangan lewat tombol.
    retry: false,
  });

  const [dialog, setDialog] = useState(null);
  const [terbuka, setTerbuka] = useState(false);
  const [pesanSukses, setPesanSukses] = useState('');
  const kunci = useKunciHasilTidakPasti(`potret-semester:${userId}`, { daftarKunciKueri: [queryKey] });

  const butirDialog = data?.daftar?.find((satu) => satu.semester_ajaran_id === dialog?.id);
  const adaButir = Boolean(butirDialog);
  const { kepala_sekolah: namaServer, nip_kepala_sekolah: nipServer } = isianDariPotret(butirDialog);
  // Data server berganti selagi dialog terbuka: bidang yang tidak disentuh mengikuti server, ketikan dipertahankan.
  useEffect(() => {
    if (!adaButir) return;
    const dasar = { kepala_sekolah: namaServer, nip_kepala_sekolah: nipServer };
    setDialog((lama) => (
      !lama || (lama.dasar.kepala_sekolah === namaServer && lama.dasar.nip_kepala_sekolah === nipServer)
        ? lama
        : { ...lama, dasar, isian: gabungPotretSesudahMuatUlang(lama.dasar, lama.isian, dasar) }
    ));
  }, [dialog?.id, adaButir, namaServer, nipServer]);

  const terpasangRef = useRef(true);
  const kunciKirimRef = useRef(false);
  useEffect(() => {
    terpasangRef.current = true;
    return () => { terpasangRef.current = false; };
  }, []);
  const sesiSama = (konteks) => konteks?.sesiKunci === penyimpanKunciHasilTidakPasti.sesi();

  const mutationKey = kunciSimpanEdit('potret-semester', userId);
  const adaSimpanan = useIsMutating({ mutationKey }) > 0;
  const simpan = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationKey,
    mutationFn: ({ semesterId, badan }) => simpanPotret(axiosInstance, semesterId, badan),
    onSuccess: async (hasil, _isi, konteks) => {
      if (!sesiSama(konteks)) return;
      kunci.catatHasil({ hasilTidakPasti: false, sesi: konteks.sesiKunci });
      // Muat ulang yang sedang berjalan dibatalkan agar tidak menimpa jawaban simpan.
      await queryClient.cancelQueries({ queryKey, exact: true });
      if (!sesiSama(konteks)) return;
      queryClient.setQueryData(queryKey, (lama) => lama?.daftar && {
        daftar: lama.daftar.map((satu) => (satu.semester_ajaran_id === hasil.data.semester_ajaran_id ? hasil.data : satu)),
      });
      if (!terpasangRef.current) return;
      setTerbuka(false);
      setPesanSukses(`${labelSemester(hasil.data)}: ${hasil.pesan}`);
    },
    // Muat ulang tidak ditunggu agar dialog tidak tertahan dalam status mengirim.
    onError: (err, isi, konteks) => {
      if (!sesiSama(konteks)) return;
      const info = bacaGalatPotret(err);
      kunci.catatHasil({
        hasilTidakPasti: info.hasilTidakPasti,
        pesan: info.pesan,
        konteks: { semesterId: isi.semesterId, label: isi.label },
        sesi: konteks.sesiKunci,
      });
      if (!terpasangRef.current) return;
      if (info.hasilTidakPasti) {
        kunci.muatUlang();
        return;
      }
      setDialog((lama) => lama && { ...lama, galat: info.bidang, galatSimpan: info.pesan });
      if (info.muatUlang) queryClient.invalidateQueries({ queryKey, exact: true });
    },
    onSettled: () => { kunciKirimRef.current = false; },
  });

  /** Dialog yang sedang menutup, semester yang tidak lagi bisa dikoreksi, atau hasil yang belum diperiksa menutup jalan kirim. */
  const bolehSimpan = terbuka && Boolean(butirDialog?.bisa_dikoreksi) && !kunci.terkunci && !adaSimpanan;

  const tutup = () => {
    if (!kunciKirimRef.current && !simpan.isPending) setTerbuka(false);
  };

  const buka = (butir) => {
    const isian = isianDariPotret(butir);
    setDialog({
      id: butir.semester_ajaran_id,
      label: labelSemester(butir),
      dasar: isian,
      isian,
      galat: {},
      galatSimpan: '',
    });
    setPesanSukses('');
    setTerbuka(true);
  };

  const ubah = (bidang, nilai) => setDialog((lama) => ({
    ...lama,
    isian: { ...lama.isian, [bidang]: nilai },
    galat: { ...lama.galat, [bidang]: '' },
  }));

  const selesaiTutup = () => {
    (document.getElementById(`potret-ubah-${dialog?.id}`) ?? document.getElementById('potret-semester-keterangan'))?.focus();
    setDialog(null);
  };

  const kirim = (e) => {
    e.preventDefault();
    if (kunciKirimRef.current || !bolehSimpan) return;
    const badan = susunBadanPotret(dialog.dasar, dialog.isian);
    if (Object.keys(badan).length === 0) return;
    const hasil = validasiPotret(dialog.dasar, dialog.isian);
    setDialog((lama) => ({ ...lama, galat: hasil.galat, galatSimpan: '' }));
    if (!hasil.sah) return;
    kunci.tutupCatatan();
    kunciKirimRef.current = true;
    simpan.mutate({ semesterId: dialog.id, label: dialog.label, badan });
  };

  const tombolCobaLagi = (
    <Button color="inherit" size="small" disabled={isFetching} onClick={() => refetch()}>Coba Lagi</Button>
  );

  let isi;
  if (data?.belumTersedia) {
    isi = <Alert severity="info">{PESAN_LAYANAN_BELUM_TERSEDIA}</Alert>;
  } else if (data) {
    isi = (
      <>
        {isError ? (
          <Alert severity="warning" action={tombolCobaLagi} sx={{ mb: 2 }}>
            Daftar belum dapat diperbarui; yang tampil adalah data terakhir.
          </Alert>
        ) : null}
        {data.daftar.length === 0 ? (
          <Typography variant="body2" color="textSecondary">Belum ada semester.</Typography>
        ) : (
          <Stack component="ul" spacing={1.5} sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {data.daftar.map((butir) => (
              <Box
                component="li"
                key={butir.semester_ajaran_id}
                sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2 }}
              >
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={1.5}
                  justifyContent="space-between"
                  alignItems={{ xs: 'flex-start', sm: 'center' }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 0.5 }}>
                      <Typography variant="subtitle1" component="h3" fontWeight={600}>{labelSemester(butir)}</Typography>
                      {butir.aktif ? <Chip size="small" color="success" label="Aktif" /> : null}
                    </Stack>
                    {nilaiTandaTangan(butir)}
                  </Box>
                  {butir.bisa_dikoreksi ? (
                    <Button
                      type="button"
                      variant="outlined"
                      size="small"
                      id={`potret-ubah-${butir.semester_ajaran_id}`}
                      aria-label={`Ubah tanda tangan ${labelSemester(butir)}`}
                      onClick={() => buka(butir)}
                      sx={{ flexShrink: 0 }}
                    >
                      Ubah
                    </Button>
                  ) : null}
                </Stack>
              </Box>
            ))}
          </Stack>
        )}
      </>
    );
  } else if (isError) {
    isi = <Alert severity="error" action={tombolCobaLagi}>{error?.pesanPengguna || PESAN_MUAT_POTRET}</Alert>;
  } else {
    isi = (
      <Box display="flex" justifyContent="center">
        <CircularProgress aria-label="Memuat daftar semester" />
      </Box>
    );
  }

  const keteranganHasil = (
    <>
      <PanelHasilTidakPasti
        entri={kunci.entri}
        labelDaftar="daftar semester"
        onMuatUlang={kunci.muatUlang}
        dinonaktifkan={adaSimpanan || simpan.isPending}
      />
      <CatatanSesudahMuatUlang catatan={kunci.catatan} onTutup={kunci.tutupCatatan}>
        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
          {kunci.catatan ? ringkasanPotretSesudahMuatUlang(kunci.catatan.konteks, data?.daftar) : null}
        </Typography>
      </CatatanSesudahMuatUlang>
    </>
  );

  return (
    <ParentCard title="Tanda tangan rekap per semester">
      <Typography id="potret-semester-keterangan" tabIndex={-1} variant="body2" color="textSecondary" sx={{ mb: 2 }}>
        Nama dan NIP kepala sekolah pada tanda tangan rekap semester yang sudah berlalu.
      </Typography>
      {pesanSukses ? (
        <AlertOtomatis severity="success" durasi={0} tombolTutup onTutup={() => setPesanSukses('')} sx={{ mb: 2 }}>
          {pesanSukses}
        </AlertOtomatis>
      ) : null}
      {!terbuka && (kunci.entri || kunci.catatan) ? <Stack spacing={1.5} sx={{ mb: 2 }}>{keteranganHasil}</Stack> : null}
      {isi}
      {dialog ? (
        <DialogPotretSemester
          open={terbuka}
          judul={`Ubah tanda tangan: ${dialog.label}`}
          belumAda={adaButir && !butirDialog.potret}
          isian={dialog.isian}
          galat={dialog.galat}
          mengirim={simpan.isPending}
          adaPerubahan={(simpan.isPending || bolehSimpan) && bidangPotretBerubah(dialog.dasar, dialog.isian).length > 0}
          onUbah={ubah}
          onKirim={kirim}
          onTutup={tutup}
          onSelesaiTutup={selesaiTutup}
        >
          {keteranganHasil}
          {dialog.galatSimpan ? (
            <AlertOtomatis
              severity="error"
              durasi={0}
              tombolTutup
              onTutup={() => setDialog((lama) => ({ ...lama, galatSimpan: '' }))}
            >
              {dialog.galatSimpan}
            </AlertOtomatis>
          ) : null}
        </DialogPotretSemester>
      ) : null}
    </ParentCard>
  );
};

KartuPotretSemester.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
};

export default KartuPotretSemester;
