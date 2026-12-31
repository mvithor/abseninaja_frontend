import { useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box, ButtonBase } from '@mui/material';
import { IconClock, IconNotebook } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { jagaMutasiSesi } from 'src/utils/cacheSesi';
import { BK_API } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { isKonflik, pesanGalat } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { metaStatusPengaduan, STATUS_PENGADUAN } from 'src/components/pengaduan-bk/pengaduanConfig';
import Dropdown from '../../../admin-sekolah/dasbor/umum/Dropdown.jsx';
import { TombolBatal, TombolGaris, TombolUtama } from '../../tampilan/potonganBk';
import { FONT_ISI, useToken } from '../../tampilan/tokenBk';
import { TagUrgensi } from '../PapanPengaduan';
import { STATUS_AKTIF, namaTanpaGelar, tungguRincian } from '../pengaduanUtil';
import { Bagian, Isian, IsianTeks } from './bagianLaci';
import { GAYA_DROPDOWN_LACI, GAYA_TOMBOL_LACI } from './gayaLaci';

/**
 * Kelola pengaduan (rancangan .ad-kl): status, penanggung jawab (koordinator), urgensi baca-saja, lama menunggu, dan
 * jalan ke jurnal. Urgensi ditentukan pelapor saat mengirim lewat aplikasi, jadi BK tidak mengubahnya.
 * `awalTutup` dipakai saat kartu diseret ke kolom Ditutup: menutup tetap butuh alasan.
 */
const KelolaPengaduanPanel = ({ pengaduan, isKoordinator, bkId, awalTutup = false, onCatatJurnal, onPesan }) => {
  const t = useToken();
  const queryClient = useQueryClient();
  const [alasanTutup, setAlasanTutup] = useState('');
  const [statusDraft, setStatusDraft] = useState(() => (awalTutup && pengaduan.status?.kode !== 'ditutup' ? 'ditutup' : null));

  const { data: timBk = [] } = useQuery({
    queryKey: ['bk-tim-opsi'],
    queryFn: async () => ((await axiosInstance.get(`${BK_API}/tim`)).data?.data || []).filter((a) => a.aktif),
    enabled: isKoordinator,
    staleTime: 60_000,
  });

  const mutation = useMutation(
    jagaMutasiSesi({
      mutationFn: async ({ isi }) => (await axiosInstance.patch(`${BK_API}/pengaduan/${pengaduan.id}`, isi)).data,
      onSuccess: (res, { judul, teks }) => {
        setStatusDraft(null);
        setAlasanTutup('');
        queryClient.invalidateQueries({ queryKey: ['bk-pengaduan'] });
        queryClient.invalidateQueries({ queryKey: ['bk-pengaduan-detail', pengaduan.id] });
        onPesan({ judul, teks: teks || res?.msg || 'Pengaduan diperbarui' });
      },
      onError: (err) => {
        if (isKonflik(err)) {
          queryClient.invalidateQueries({ queryKey: ['bk-pengaduan'] });
          queryClient.invalidateQueries({ queryKey: ['bk-pengaduan-detail', pengaduan.id] });
        }
        onPesan({ judul: 'Gagal memperbarui pengaduan', teks: pesanGalat(err, 'Coba lagi beberapa saat.'), jenis: 'galat' });
      },
    }),
  );

  const kodeTiket = pengaduan.kode_tiket;
  const ubahStatus = (status, lain) =>
    mutation.mutate({
      isi: { status, ...lain },
      judul: 'Status diubah',
      teks: `${kodeTiket} menjadi ${metaStatusPengaduan(status).label}.`,
    });
  // Menutup butuh alasan, jadi ditahan dulu sampai alasan diisi.
  const pilihStatus = (status) => {
    if (status === 'ditutup') setStatusDraft('ditutup');
    else {
      setStatusDraft(null);
      if (status !== pengaduan.status?.kode) ubahStatus(status);
    }
  };

  const petugas = pengaduan.ditugaskan_ke;
  const tugaskan = (id, nama, syarat) =>
    mutation.mutate({
      isi: { ditugaskan_ke: id || null, ...syarat },
      judul: syarat ? 'Pengaduan diambil' : 'Penanggung jawab diubah',
      teks: id ? `${kodeTiket} ${syarat ? 'sekarang ' : ''}atas nama ${namaTanpaGelar(nama)}.` : `${kodeTiket} belum ditugaskan.`,
    });
  const namaSaya = timBk.find((a) => a.id === bkId)?.pegawai?.nama;
  const bisaAmbil = isKoordinator && Boolean(bkId) && petugas?.id !== bkId && STATUS_AKTIF.includes(pengaduan.status?.kode);

  const statusKini = statusDraft || pengaduan.status?.kode;
  const tunggu = tungguRincian(pengaduan);
  const darurat = pengaduan.urgensi?.kode === 'darurat';
  const idStatus = `ad-st-${pengaduan.id}`;
  const idPetugas = `ad-pj-${pengaduan.id}`;
  const gayaKecil = { fontSize: 13, lineHeight: 1.6, color: t.t5 };

  return (
    <Bagian judul="Kelola pengaduan">
      <Isian label="Status" untuk={idStatus} sx={{ mb: '20px' }}>
        <Dropdown
          id={idStatus}
          label="Status"
          teks={metaStatusPengaduan(statusKini).label}
          opsi={STATUS_PENGADUAN.map((s) => ({ nilai: s.kode, teks: s.label, dipilih: s.kode === statusKini }))}
          onPilih={pilihStatus}
          abaikanPilihUlang
          nonaktif={mutation.isPending}
          sxTombol={GAYA_DROPDOWN_LACI}
        />
        {statusDraft === 'ditutup' && (
          <Box sx={{ mt: '8px' }}>
            <IsianTeks
              baris={2}
              value={alasanTutup}
              onChange={(e) => setAlasanTutup(e.target.value)}
              placeholder="Alasan menutup, mis. laporan tidak valid / duplikat"
              inputProps={{ 'aria-label': 'Alasan menutup' }}
            />
            <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '8px', mt: '8px' }}>
              <TombolBatal onClick={() => setStatusDraft(null)} sx={GAYA_TOMBOL_LACI}>Batal</TombolBatal>
              <TombolUtama
                disabled={alasanTutup.trim().length < 5 || mutation.isPending}
                onClick={() => ubahStatus('ditutup', { alasan_tutup: alasanTutup.trim() })}
                sx={GAYA_TOMBOL_LACI}
              >
                Tutup pengaduan
              </TombolUtama>
            </Box>
          </Box>
        )}
        {pengaduan.status?.kode === 'ditutup' && pengaduan.alasan_tutup && (
          <Box sx={{ mt: '8px', ...gayaKecil }}>Alasan ditutup: {pengaduan.alasan_tutup}</Box>
        )}
      </Isian>

      <Isian label="Penanggung jawab" untuk={idPetugas} sx={{ mb: '20px' }}>
        {isKoordinator ? (
          <Dropdown
            id={idPetugas}
            label="Penanggung jawab"
            teks={petugas?.nama || 'Belum ditugaskan'}
            opsi={[
              { nilai: '', teks: 'Belum ditugaskan', dipilih: !petugas },
              ...timBk.map((a) => ({ nilai: a.id, teks: a.pegawai?.nama || '', dipilih: a.id === petugas?.id })),
            ]}
            onPilih={(id) => tugaskan(id, timBk.find((a) => a.id === id)?.pegawai?.nama)}
            abaikanPilihUlang
            nonaktif={mutation.isPending}
            sxTombol={GAYA_DROPDOWN_LACI}
          />
        ) : (
          <Box id={idPetugas}>{petugas?.nama || 'Belum ditugaskan'}</Box>
        )}
        {bisaAmbil && (
          <ButtonBase
            disabled={mutation.isPending}
            // Yang belum bertugas diambil bersyarat: server menolak bila anggota lain sudah lebih dulu.
            onClick={() => tugaskan(bkId, namaSaya, petugas ? undefined : { hanya_bila_belum_ditugaskan: true })}
            sx={{ minHeight: 36, mt: '4px', color: t.m600, font: `600 13px/1 ${FONT_ISI}`, '&.Mui-disabled': { opacity: 0.55 } }}
          >
            Ambil untuk saya
          </ButtonBase>
        )}
      </Isian>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 12px', mb: '16px' }}>
        <Box component="b" sx={{ font: `600 13px/1.5 ${FONT_ISI}` }}>Urgensi</Box>
        <TagUrgensi kode={pengaduan.urgensi?.kode} />
        <Box component="small" sx={{ flex: '1 1 100%', ...gayaKecil }}>Ditentukan pelapor, tidak dapat diubah BK.</Box>
      </Box>

      {tunggu && (
        <Box
          component="p"
          sx={{ display: 'flex', alignItems: 'center', gap: '8px', m: '0 0 20px', fontSize: 14, lineHeight: 1.6, color: darurat ? t.darurat : t.t7, fontWeight: darurat ? 600 : 400, '& svg': { flex: '0 0 14px' } }}
        >
          <IconClock size={14} aria-hidden="true" />
          {tunggu}
        </Box>
      )}

      {darurat && (
        <Alert severity="error" sx={{ mb: '20px' }}>
          Pelapor menandai pengaduan ini <strong>darurat</strong> (indikasi bahaya terhadap diri sendiri atau orang lain). Tangani hari ini dan libatkan kepala sekolah bila perlu.
        </Alert>
      )}

      <TombolGaris icon={IconNotebook} onClick={onCatatJurnal} sx={GAYA_TOMBOL_LACI}>
        Catat penanganan di jurnal
      </TombolGaris>
      <Box component="p" sx={{ m: '8px 0 0', ...gayaKecil }}>
        Gunakan bila murid yang terlibat sudah teridentifikasi.
        {pengaduan.jurnal_ids?.length ? ` ${pengaduan.jurnal_ids.length} catatan jurnal tertaut.` : ''}
      </Box>
    </Bagian>
  );
};

KelolaPengaduanPanel.propTypes = {
  pengaduan: PropTypes.object.isRequired,
  isKoordinator: PropTypes.bool,
  bkId: PropTypes.string,
  awalTutup: PropTypes.bool,
  onCatatJurnal: PropTypes.func.isRequired,
  onPesan: PropTypes.func.isRequired,
};

export default KelolaPengaduanPanel;
