// Rincian satu murid. Satu GET per pembukaan (`ke` naik tiap dibuka), tidak pernah diambil di muka untuk baris daftar.
import { useEffect } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import { Box, Button } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import { useKueriPrivat } from 'src/components/jurnal-bk/useKueriPrivat';
import { BK_API } from 'src/components/pemetaan-siswa/pemetaanConfig';
import DialogBk from '../tampilan/DialogBk';
import GalatPanel from '../dasbor/GalatPanel';
import { RangkaBaris } from '../tampilan/potonganBk';
import { FONT_ISI, useToken } from '../tampilan/tokenBk';
import { susunRincian, tanggalTampil, teksIzinMenunggu, teksMapel } from './aturanPerhatian';

export const PESAN_RINCIAN_TIDAK_ADA = 'Rincian murid ini tidak tersedia. Tutup lalu muat ulang daftar.';

const RincianPerhatian = ({ buka, id, ke, baris, onTutup }) => {
  const t = useToken();
  const navigate = useNavigate();
  const userId = useSelector((state) => state.user.userId);
  const kueri = useKueriPrivat({
    kunci: ['bk-perhatian-rincian', userId, id],
    saringan: [userId, id, ke],
    queryFn: async ({ signal }) => susunRincian((await axiosInstance.get(`${BK_API}/perlu-perhatian/${id}`, { signal })).data),
    enabled: buka,
    refetchOnWindowFocus: false,
  });
  const m = kueri.data;

  // 403: akses BK dicabut. Baris yang sudah termuat dibuang dan profil BK diperiksa ulang (gerbang portal yang menutup).
  const queryClient = useQueryClient();
  const dicabut = kueri.gagal && kueri.error?.response?.status === 403;
  useEffect(() => {
    if (!dicabut) return;
    queryClient.resetQueries({ queryKey: ['bk-perhatian'] });
    queryClient.invalidateQueries({ queryKey: ['bk-konteks'] });
  }, [dicabut, queryClient]);

  const isi = () => {
    if (kueri.gagal) {
      if (kueri.error?.response?.status === 404) return <Box component="p" role="alert" sx={{ m: 0 }}>{PESAN_RINCIAN_TIDAK_ADA}</Box>;
      return (
        <GalatPanel
          judul="Rincian belum bisa dimuat"
          pesan={kueri.error?.response?.data?.msg || 'Periksa koneksi lalu coba lagi.'}
          onCobaLagi={() => kueri.refetch()}
        />
      );
    }
    if (!m) return <RangkaBaris jumlah={3} />;
    const izin = teksIzinMenunggu(m.izinMenunggu);
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {m.alasan.length === 0 && <Box component="p" sx={{ m: 0, color: t.t7 }}>Tidak ada alasan pada rentang ini.</Box>}
        {m.alasan.map((a) => (
          <Box component="section" key={a.kunci}>
            <Box component="h3" sx={{ m: 0, font: `600 14px/1.5 ${FONT_ISI}`, color: t.t9 }}>{a.teks}</Box>
            {a.tanggal.length > 0 && (
              <Box component="p" sx={{ m: '4px 0 0', color: t.t7 }}>{a.tanggal.map(tanggalTampil).join(', ')}</Box>
            )}
            {a.mapel.length > 0 && (
              <Box component="ul" sx={{ m: '4px 0 0', p: 0, listStyle: 'none' }}>
                {a.mapel.map((x) => (
                  <Box
                    component="li"
                    key={x.nama}
                    sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '4px 12px', py: '8px', borderTop: `1px solid ${t.garis}`, borderRadius: '0px' }}
                  >
                    <span>{x.nama}</span>
                    <b>{teksMapel(a.kode, x)}</b>
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        ))}
        {izin && <Box component="p" sx={{ m: 0, color: t.t5 }}>{izin}</Box>}
      </Box>
    );
  };

  return (
    <DialogBk
      open={buka}
      onClose={onTutup}
      teksBatal="Tutup"
      judul={m?.nama ?? baris?.nama ?? 'Rincian murid'}
      keterangan={(m?.kelas || baris?.kelas) || undefined}
      utama={m ? (
        <Button variant="contained" onClick={() => navigate(`/dashboard/guru-bk/murid/${id}`)}>Buka profil murid</Button>
      ) : undefined}
    >
      {isi()}
    </DialogBk>
  );
};

RincianPerhatian.propTypes = {
  buka: PropTypes.bool.isRequired,
  id: PropTypes.string.isRequired,
  ke: PropTypes.number.isRequired,
  baris: PropTypes.shape({ nama: PropTypes.string, kelas: PropTypes.string }),
  onTutup: PropTypes.func.isRequired,
};

export default RincianPerhatian;
