// Halaman "Pengumuman" admin sekolah: semua pengumuman per halaman dan saringan status (keduanya dikerjakan server).
// Buat, rincian, tarik, batalkan, dan kirim ulang memakai dialog yang sama dengan kartu dasbor.
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { Box, Button, Pagination, Skeleton, Typography, useTheme } from '@mui/material';
import { IconVolume } from '@tabler/icons-react';
import axiosInstance from '../../../utils/axiosInstance.js';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import useHalamanUrl from '../../pengumuman/useHalamanUrl.js';
import { CATATAN_PENYEBARAN, LABEL_STATUS, formatAngka, petaGalat } from './aturan.js';
import { PER_HALAMAN, opsiHalaman, selangDaftar } from './api.js';
import useDialogPengumuman from './useDialogPengumuman.jsx';
import TabelPengumuman from './TabelPengumuman.jsx';
import Kartu, { DataUsang, Keterangan } from '../dasbor/umum/Kartu.jsx';
import Kosong from '../dasbor/umum/Kosong.jsx';
import Dropdown from '../dasbor/umum/Dropdown.jsx';
import { PenyediaToast } from '../dasbor/umum/Toast.jsx';
import { PONSEL, usePonsel } from '../dasbor/umum/layar.js';
import { idSah } from '../notifikasi/dataNotifikasiAdmin.js';

const SEMUA = 'semua';
const TINGGI = 240;

const IsiHalaman = () => {
  const theme = useTheme();
  const zona = useSchoolTimezone();
  const ponsel = usePonsel();
  const userId = useSelector((state) => state.user?.userId);
  const sekolahId = useSelector((state) => state.user?.sekolahId);
  const [halaman, setHalaman] = useHalamanUrl();
  const [sp, setSp] = useSearchParams();
  const status = Object.hasOwn(LABEL_STATUS, sp.get('status')) ? sp.get('status') : '';

  /** Ganti saringan selalu kembali ke halaman pertama. */
  const pilihStatus = (baru) => setSp((lama) => {
    const isian = new URLSearchParams(lama);
    isian.delete('halaman');
    if (Object.hasOwn(LABEL_STATUS, baru)) isian.set('status', baru);
    else isian.delete('status');
    return isian;
  });

  // Pengumuman baru ada di baris teratas halaman pertama tanpa saringan.
  const { mengirimSejak, bukaBuat, bukaRincian, dialog } = useDialogPengumuman({
    sesudahTerbuat: () => {
      const pindah = status !== '' || halaman > 1;
      pilihStatus(SEMUA);
      return pindah;
    },
  });

  // Tautan notifikasi (?rincian=id) membuka dialog rincian. Isiannya langsung dibuang, supaya menutup dialog atau memuat
  // ulang tidak membukanya lagi dan tautan yang sama bisa dipakai kembali.
  const dariTautan = sp.get('rincian');
  useEffect(() => {
    if (dariTautan === null) return;
    if (idSah(dariTautan)) bukaRincian({ id: dariTautan, cakupan: '' });
    setSp((lama) => {
      const isian = new URLSearchParams(lama);
      isian.delete('rincian');
      return isian;
    }, { replace: true });
    // `bukaRincian` dan `setSp` baru di setiap render; yang memicu hanya isian di alamat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dariTautan]);

  const kueri = useQuery({
    ...opsiHalaman(axiosInstance, { userId, sekolahId, status, halaman }),
    refetchInterval: (k) => selangDaftar(k.state.error, k.state.data?.butir, mengirimSejak),
  });
  const galat = kueri.isError ? petaGalat(kueri.error) : null;
  const tertutup = Boolean(galat) && (galat.belumTersedia || galat.status === 403);
  // Data lama tetap tampil bila penyegaran gagal, kecuali endpoint tidak ada atau aksesnya dicabut.
  const data = tertutup ? undefined : kueri.data;
  const jumlahHalaman = data ? Math.ceil(data.total / PER_HALAMAN) : 0;

  const tombolBuat = (
    <Button
      variant="contained"
      color="primary"
      aria-haspopup="dialog"
      disabled={tertutup || (kueri.isPending && !data)}
      onClick={bukaBuat}
      sx={{ minHeight: 44, whiteSpace: 'nowrap' }}
    >
      Buat pengumuman
    </Button>
  );

  let isi;
  if (data && data.butir.length > 0) {
    const awal = (halaman - 1) * PER_HALAMAN + 1;
    isi = (
      <Box aria-busy={kueri.isPlaceholderData} sx={{ opacity: kueri.isPlaceholderData ? 0.6 : 1 }}>
        <TabelPengumuman butir={data.butir} zona={zona} onBuka={bukaRincian} />
        <Box
          sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, pt: 2 }}
        >
          <Typography variant="body2" color="textSecondary">
            {kueri.isPlaceholderData
              ? 'Memuat halaman'
              : `${formatAngka(awal)} sampai ${formatAngka(awal + data.butir.length - 1)} dari ${formatAngka(data.total)} pengumuman`}
          </Typography>
          {jumlahHalaman > 1 && (
            <Pagination
              count={jumlahHalaman}
              page={halaman}
              onChange={(_, p) => setHalaman(p)}
              shape="rounded"
              color="primary"
              siblingCount={ponsel ? 0 : 1}
            />
          )}
        </Box>
      </Box>
    );
  } else if (data && halaman > 1 && data.total > 0) {
    isi = (
      <Kosong
        ikon={IconVolume}
        judul="Halaman ini kosong"
        keterangan="Daftarnya sudah lebih pendek dari halaman yang dibuka."
        aksi={<Button variant="outlined" color="primary" onClick={() => setHalaman(1)}>Ke halaman pertama</Button>}
      />
    );
  } else if (data && status) {
    isi = (
      <Kosong
        ikon={IconVolume}
        judul={`Tidak ada pengumuman ${LABEL_STATUS[status].toLowerCase()}`}
        keterangan="Pilih status lain atau tampilkan semuanya."
        aksi={<Button variant="outlined" color="primary" onClick={() => pilihStatus(SEMUA)}>Tampilkan semua</Button>}
      />
    );
  } else if (data) {
    isi = (
      <Kosong ikon={IconVolume} judul="Belum ada pengumuman" keterangan="Kirim pengumuman pertama ke wali murid, murid, dan guru." />
    );
  } else if (galat?.belumTersedia) {
    isi = <Keterangan tinggi={TINGGI}>{galat.pesan}</Keterangan>;
  } else if (galat) {
    isi = (
      <Box role="alert" sx={{ minHeight: TINGGI, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, textAlign: 'center' }}>
        <Typography variant="body2" color="textSecondary">{galat.pesan}</Typography>
        <Button size="small" variant="outlined" onClick={() => kueri.refetch()} sx={{ minHeight: 44 }}>Coba lagi</Button>
      </Box>
    );
  } else {
    isi = (
      <Skeleton variant="rounded" height={TINGGI} aria-label="Memuat pengumuman" animation={theme.admin.kurangiGerak ? false : 'pulse'} />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '28px', [PONSEL]: { gap: '18px' } }}>
      <Box component="header" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ minWidth: 0, flex: '1 1 280px' }}>
          <Typography variant="h2" component="h1">Pengumuman</Typography>
          <Typography variant="body2" color="textSecondary" sx={{ mt: 0.5 }}>{CATATAN_PENYEBARAN}</Typography>
        </Box>
        <Box sx={{ display: 'flex', [PONSEL]: { width: '100%', '& .MuiButton-root': { width: '100%' } } }}>{tombolBuat}</Box>
      </Box>

      <Kartu
        judul="Semua pengumuman"
        idJudul="pgm-judul-halaman"
        aksi={(
          <Box sx={{ width: 220, [PONSEL]: { width: '100%' } }}>
            <Dropdown
              id="pgm-saring-status"
              label="Status"
              teks={status ? LABEL_STATUS[status] : 'Semua status'}
              opsi={[[SEMUA, 'Semua status'], ...Object.entries(LABEL_STATUS)].map(([nilai, teks]) => (
                { nilai, teks, dipilih: nilai === (status || SEMUA) }
              ))}
              onPilih={pilihStatus}
              abaikanPilihUlang
              nonaktif={tertutup}
            />
          </Box>
        )}
      >
        {galat && data && <DataUsang onUlang={() => kueri.refetch()} />}
        {isi}
      </Kartu>

      {dialog}
    </Box>
  );
};

const HalamanPengumuman = () => (
  <PenyediaToast>
    <IsiHalaman />
  </PenyediaToast>
);

export default HalamanPengumuman;
