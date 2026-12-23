import { useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { jagaMutasiSesi } from 'src/utils/cacheSesi';
import { BK_API } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { formatTanggalWaktu, pesanGalat } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { useToast } from '../../../admin-sekolah/dasbor/umum/konteksToast.js';
import { TombolGaris } from '../../tampilan/potonganBk';
import { useToken } from '../../tampilan/tokenBk';
import { Bagian, IsianTeks } from './bagianLaci';
import { GAYA_TOMBOL_LACI } from './gayaLaci';

// Catatan internal antar-BK. Tidak pernah terlihat oleh pelapor.
const CatatanInternal = ({ pengaduan, timezone }) => {
  const t = useToken();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [isi, setIsi] = useState('');
  const [error, setError] = useState('');

  const mutation = useMutation(
    jagaMutasiSesi({
      mutationFn: async () => (await axiosInstance.post(`${BK_API}/pengaduan/${pengaduan.id}/catatan`, { isi: isi.trim() })).data,
      onSuccess: () => {
        setIsi('');
        setError('');
        queryClient.invalidateQueries({ queryKey: ['bk-pengaduan-detail', pengaduan.id] });
        toast({ judul: 'Catatan internal tersimpan', teks: 'Tidak dikirim ke pelapor.' });
      },
      onError: (err) => setError(pesanGalat(err, 'Catatan gagal disimpan')),
    }),
  );

  // Server mengirim urutan lama ke baru; rancangan menaruh yang terbaru di atas.
  const catatan = [...pengaduan.catatan_internal].reverse();

  return (
    <Bagian judul="Catatan internal BK">
      <Box component="p" sx={{ m: '0 0 16px', fontSize: 13, lineHeight: 1.6, color: t.t5 }}>
        Hanya terlihat oleh BK, tidak dikirim ke pelapor.
      </Box>
      {catatan.length > 0 && (
        <Box component="ul" sx={{ listStyle: 'none', m: '0 0 16px', p: 0 }}>
          {catatan.map((c, i) => (
            <Box component="li" key={c.id} sx={{ py: '12px', borderRadius: '0px', ...(i === 0 ? { pt: 0 } : { borderTop: `1px solid ${t.garis}` }) }}>
              <Box component="small" sx={{ display: 'block', fontSize: 13, lineHeight: 1.6, color: t.t5 }}>
                {c.bk?.nama} · {formatTanggalWaktu(c.waktu, timezone)}
              </Box>
              <Box component="p" sx={{ m: '4px 0 0', fontSize: 14, lineHeight: 1.65, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{c.isi}</Box>
            </Box>
          ))}
        </Box>
      )}
      <IsianTeks
        value={isi}
        onChange={(e) => setIsi(e.target.value)}
        placeholder="Mis. sudah dikoordinasikan dengan wali kelas"
        inputProps={{ 'aria-label': 'Catatan internal', maxLength: 1000 }}
      />
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: '16px' }}>
        <TombolGaris disabled={isi.trim().length < 2 || mutation.isPending} onClick={() => mutation.mutate()} sx={GAYA_TOMBOL_LACI}>
          Simpan catatan
        </TombolGaris>
      </Box>
      {error && <Alert severity="error" sx={{ mt: '8px' }}>{error}</Alert>}
    </Bagian>
  );
};

CatatanInternal.propTypes = {
  pengaduan: PropTypes.object.isRequired,
  timezone: PropTypes.string,
};

export default CatatanInternal;
