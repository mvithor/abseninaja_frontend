import { useCallback, useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import {
  Alert, Box, Button, CircularProgress,
} from '@mui/material';
import { IconRefresh } from '@tabler/icons-react';
import { rekamSesi } from 'src/utils/cacheSesi';
import JudulTab from '../komponen/JudulTab';
import { pesanGalat } from '../api';
import { aksesDitolak } from '../galat';
import {
  bacaNilaiAplikasi, kunciNilaiAplikasi, muatUlangKelas, segarkanNilaiAplikasi,
} from '../nilai-aplikasi/api';
import { bolehNilaiAplikasi, kelasLepas } from '../nilai-aplikasi/aturan';
import {
  bacaNilaiSas, bacaRdm, bacaSalinSas, kunciNilaiSas, kunciRdm, kunciSalinSas,
} from './api';
import { adaNilaiTertaut, segarkanDulu } from './segar';
import KesiapanRdm from './KesiapanRdm';
import PengaturanRdm from './PengaturanRdm';
import NilaiSas from './NilaiSas';
import NilaiSasBacaSaja from './NilaiSasBacaSaja';
import SalinSas from './SalinSas';
import AlurBerkas from './AlurBerkas';

/**
 * Tab "Rapor (RDM)". Urutannya: segarkan nilai dari aplikasi, baru baca keadaan rapor dan nilai SAS, supaya nilai
 * terbaru ikut. Tiga permintaan saat tab dibuka, tidak bertambah menurut jumlah murid atau TP; tiap pemeriksaan,
 * unduhan, atau perbandingan berkas satu permintaan. Kelas yang sudah diketahui lepas hanya membaca nilai SAS.
 */
export default function RdmPanel({
  kelasId, kelas, kemampuan, onAksesBerubah, onKotor,
}) {
  const qc = useQueryClient();
  const userId = useSelector((state) => state.user?.userId);
  const [kotorPengaturan, setKotorPengaturan] = useState(0);
  const [kotorSas, setKotorSas] = useState(0);
  const simpanKotorPengaturan = useCallback((n) => setKotorPengaturan(n), []);
  const simpanKotorSas = useCallback((n) => setKotorSas(n), []);
  // Selama berkas diisi, nilai tidak boleh disegarkan atau dibaca ulang dari tombol di halaman ini.
  const [mengisi, setMengisi] = useState(false);

  // Halaman kelas menanyakan dulu sebelum pindah tab selama ada isian yang belum disimpan.
  const jumlahKotor = kotorPengaturan + kotorSas;
  useEffect(() => { onKotor?.(jumlahKotor); }, [jumlahKotor, onKotor]);
  useEffect(() => () => onKotor?.(0), [onKotor]);

  // Di luar awalan kunci kelas: muat ulang kelas tidak boleh mengirim penyegaran lagi.
  const segar = useQuery({
    queryKey: ['lad-rdm-segar', userId, kelasId],
    queryFn: async () => {
      if (!bolehNilaiAplikasi(kelas, kemampuan) || kelasLepas(kelas)) {
        return { status: 'tidak_berlaku', catatan: null, berubah: false };
      }
      const masihSah = rekamSesi();
      const hasil = await segarkanDulu({ kunci: `${userId}:${kelasId}`, kirim: () => segarkanNilaiAplikasi(kelasId) });
      // Nilai TP di tab lain ikut berubah. Jawaban milik akun sebelumnya tidak menyentuh cache akun yang sekarang.
      if (hasil.berubah && masihSah()) await muatUlangKelas(qc, kelasId);
      return hasil;
    },
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const sas = useQuery({
    queryKey: kunciNilaiSas(kelasId), queryFn: () => bacaNilaiSas(kelasId), enabled: segar.isFetched, retry: false, refetchOnMount: 'always',
  });
  // Rute rapor menolak kelas lepas, jadi tidak diminta bila sudah diketahui: dari data kelas sebelum nilai SAS dijawab,
  // lalu dari `hanya_baca`. Tanpa menunggu nilai SAS, supaya kelas biasa tetap meminta keduanya sekaligus.
  const lewatiRdm = sas.data ? sas.data.hanya_baca === true : kelasLepas(kelas);
  const rdm = useQuery({
    queryKey: kunciRdm(kelasId), queryFn: () => bacaRdm(kelasId), enabled: segar.isFetched && !lewatiRdm, retry: false, refetchOnMount: 'always',
  });

  // Hanya kelas yang tegas `hanya_baca: false`: kelas lepas ditolak, dan server lama belum punya rutenya.
  const bisaSalin = sas.data?.hanya_baca === false;
  const salin = useQuery({
    queryKey: kunciSalinSas(userId, kelasId),
    queryFn: () => bacaSalinSas(kelasId),
    enabled: bisaSalin && sas.isFetchedAfterMount,
    gcTime: 0,
    retry: false,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const permintaan = bisaSalin ? salin.data?.permintaan : null;
  // Nilai salinan masuk di server saat admin menyetujui, jadi nilai SAS dan kesiapan rapor dibaca ulang.
  const disetujui = permintaan?.status === 'DISETUJUI' ? permintaan.id : null;
  useEffect(() => { if (disetujui !== null) muatUlangKelas(qc, kelasId); }, [disetujui, qc, kelasId]);
  const kodeSalin = bisaSalin ? salin.error?.response?.data?.kode : undefined;
  useEffect(() => {
    if (kodeSalin === 'KELAS_LEPAS' || kodeSalin === 'KELAS_MANUAL') muatUlangKelas(qc, kelasId);
  }, [kodeSalin, qc, kelasId]);

  const belumSinkron = segar.data?.status === 'berjalan' || segar.data?.status === 'gagal';
  // Hanya dibaca bila penyegaran tidak tuntas: menentukan apakah unduhan kelas ini perlu ditahan.
  // Tiap percobaan penyegaran punya bacaannya sendiri, supaya jawaban dari percobaan sebelumnya tidak membuka gerbang.
  const aplikasi = useQuery({
    queryKey: [...kunciNilaiAplikasi(kelasId), segar.dataUpdatedAt],
    queryFn: () => bacaNilaiAplikasi(kelasId),
    enabled: belumSinkron && !segar.isFetching,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
  });
  const petaMurid = useMemo(() => new Map((rdm.data?.murid ?? []).map((m) => [m.siswa_id, m])), [rdm.data?.murid]);
  // Bacaan baru yang isinya berbeda membuat pratinjau templat usang.
  // Penyegaran yang diulang ikut dihitung: nilai TP bisa berubah tanpa mengubah jawaban GET /rdm.
  const dasar = useMemo(() => [rdm.data, sas.data, segar.dataUpdatedAt], [rdm.data, sas.data, segar.dataUpdatedAt]);
  // Nilai TP tidak ikut dalam jawaban GET /rdm, jadi hasil Bandingkan gugur pada setiap bacaan baru, walau isinya sama.
  const bacaan = `${segar.dataUpdatedAt}:${rdm.dataUpdatedAt}:${sas.dataUpdatedAt}`;
  // Penolakan akses didahulukan dari galat lain, supaya bacaan lama di cache tidak ikut tampil.
  const galat = [rdm.error, sas.error].find(aksesDitolak) ?? rdm.error ?? sas.error;
  const ditolak = aksesDitolak(galat);
  const status = galat?.response?.status;
  useEffect(() => { if (status === 403) onAksesBerubah(); }, [status, onAksesBerubah]);
  // Kelas lepas: rute rapor menolak (409), tetapi nilai SAS masih boleh dibaca.
  const lepas = sas.data?.hanya_baca === true && !aksesDitolak(sas.error) && ![403, 404].includes(rdm.error?.response?.status);
  // Selama belum ada bacaan baru sejak tab dibuka, data lama tidak ditampilkan untuk diisi.
  const memuat = !segar.isFetched || !sas.isFetchedAfterMount || (!lewatiRdm && !rdm.isFetchedAfterMount);
  // Penyegaran sumber diulang dan ditunggu dulu, baru keadaan rapor dibaca.
  const muatLagi = async () => {
    await segar.refetch();
    // `refetch` menembus `enabled`, jadi dijaga di sini. Kelas yang tersambung lagi dibaca begitu kuerinya hidup.
    if (!lewatiRdm) rdm.refetch();
    sas.refetch();
    if (bisaSalin) salin.refetch();
  };
  const menyegarkan = Boolean(segar.isFetching);
  // Bacaan tautan yang belum ada atau gagal dianggap tertaut: lebih baik menahan daripada mengekspor salinan lama.
  const tertaut = belumSinkron
    && (!aplikasi.isFetchedAfterMount || aplikasi.isFetching || Boolean(aplikasi.error)
      || adaNilaiTertaut(aplikasi.data, sas.data));
  let tahan = '';
  if (menyegarkan) tahan = 'Tunggu nilai dari aplikasi selesai diperbarui.';
  else if (tertaut) tahan = 'Nilai dari aplikasi belum dipastikan terbaru, jadi berkas belum dapat diunduh. Tekan Perbarui nilai.';
  // Tidak tuntas selalu punya keterangan, supaya tombol "Perbarui nilai" tidak pernah hilang.
  const catatanSegar = segar.data?.catatan ?? (belumSinkron
    ? { severity: 'info', teks: 'Nilai dari aplikasi masih diperbarui atau baru saja diminta. Tunggu sebentar, lalu tekan Perbarui nilai.' }
    : null);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, minWidth: 0 }}>
      <JudulTab
        judul={lepas ? 'Nilai SAS' : 'Rapor (RDM)'}
        keterangan={lepas
          ? 'Nilai SAS yang tersimpan di kelas ini.'
          : 'Isi templat dari Rapor Digital Madrasah dengan nilai kelas ini. Mengunggahnya ke RDM tetap dilakukan sendiri.'}
        aksi={(
          <Button variant="outlined" startIcon={<IconRefresh size={18} />} onClick={muatLagi} disabled={memuat || menyegarkan || mengisi || rdm.isFetching || sas.isFetching} sx={{ width: { xs: '100%', sm: 'auto' } }}>
            Periksa ulang
          </Button>
        )}
      />
      {catatanSegar && (
        <Alert
          severity={catatanSegar.severity}
          action={belumSinkron ? (
            <Button color="inherit" onClick={muatLagi} disabled={menyegarkan || mengisi}>{menyegarkan ? 'Memperbarui' : 'Perbarui nilai'}</Button>
          ) : undefined}
        >
          {catatanSegar.teks}
        </Alert>
      )}
      {memuat && (
        <Box sx={{ py: 4, textAlign: 'center' }} role="status" aria-label="Memuat keadaan rapor">
          <CircularProgress size={28} />
        </Box>
      )}
      {!memuat && !lepas && galat && (
        <Alert severity="error" action={<Button color="inherit" onClick={muatLagi} disabled={mengisi}>Coba lagi</Button>}>
          {pesanGalat(galat, 'Keadaan rapor tidak dapat dibaca.')}
        </Alert>
      )}
      {!memuat && lepas && <NilaiSasBacaSaja daftar={sas.data.nilai_sas} />}
      {!memuat && !lepas && !ditolak && rdm.data && (
        <>
          <KesiapanRdm rdm={rdm.data} petaMurid={petaMurid} />
          {jumlahKotor > 0 && (
            <Alert severity="info">Ada isian belum disimpan. Pemeriksaan di atas memakai data yang sudah tersimpan.</Alert>
          )}
          <PengaturanRdm kelasId={kelasId} rdm={rdm.data} petaMurid={petaMurid} onKotor={simpanKotorPengaturan} />
          {bisaSalin && (
            <SalinSas key={userId} kelasId={kelasId} userId={userId} data={salin.data} galat={salin.error} onMuatLagi={salin.refetch} />
          )}
          {sas.data && <NilaiSas kelasId={kelasId} sas={sas.data} petaMurid={petaMurid} onKotor={simpanKotorSas} />}
          <AlurBerkas
            kelasId={kelasId}
            rdm={rdm.data}
            dasar={dasar}
            bacaan={bacaan}
            petaMurid={petaMurid}
            adaDraf={jumlahKotor > 0}
            menyegarkan={menyegarkan}
            tahan={tahan}
            onUsang={muatLagi}
            onMengisi={setMengisi}
          />
        </>
      )}
    </Box>
  );
}

RdmPanel.propTypes = {
  kelasId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  kelas: PropTypes.object.isRequired,
  kemampuan: PropTypes.arrayOf(PropTypes.string),
  onAksesBerubah: PropTypes.func.isRequired,
  onKotor: PropTypes.func,
};
