import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box, Button } from '@mui/material';
import { IconSend } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { jagaMutasiSesi } from 'src/utils/cacheSesi';
import { BK_API } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { formatTanggalWaktu, isKonflik, pesanGalat } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import Dropdown from '../../../admin-sekolah/dasbor/umum/Dropdown.jsx';
import { useToast } from '../../../admin-sekolah/dasbor/umum/konteksToast.js';
import { PONSEL_BK, RADIUS, RADIUS_TAG, useToken } from '../../tampilan/tokenBk';
import { BATAS_BALASAN, TEMPLATE_BALASAN, potongKata } from '../pengaduanUtil';
import { Bagian, Isian, IsianTeks } from './bagianLaci';
import { GAYA_DROPDOWN_LACI, GAYA_TOMBOL_LACI } from './gayaLaci';

// Server menganggap tanda mengetik kedaluwarsa sesudah 6 detik; batas waktu pendek agar permintaan tidak menumpuk.
const JEDA_MENGETIK_MS = 3000;
const BATAS_WAKTU_MENGETIK_MS = 5000;
const PILIH_TEMPLATE = 'Pilih template, lalu ubah sesuai kebutuhan';

// Percakapan dua arah dengan pelapor anonim. Balasan BK dibaca pelapor lewat kode tiket.
const PercakapanPelapor = ({ pengaduan, timezone, bisaBalas }) => {
  const t = useToken();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [isi, setIsi] = useState('');
  const [error, setError] = useState('');
  const mengetikTerakhir = useRef(null);

  const mutation = useMutation(
    jagaMutasiSesi({
      mutationFn: async () => (await axiosInstance.post(`${BK_API}/pengaduan/${pengaduan.id}/balasan`, { isi: isi.trim() })).data,
      onSuccess: () => {
        setIsi('');
        setError('');
        queryClient.invalidateQueries({ queryKey: ['bk-pengaduan'] });
        queryClient.invalidateQueries({ queryKey: ['bk-pengaduan-detail', pengaduan.id] });
        // Kode tiket dikosongkan induk selagi akses belum dapat diperiksa ulang.
        const lewat = pengaduan.kode_tiket ? ` lewat kode tiket ${pengaduan.kode_tiket}` : '';
        toast({ judul: 'Balasan terkirim', teks: `Hanya terbaca pelapor${lewat}.` });
      },
      onError: (err) => {
        // 409: pengaduan sudah selesai/ditutup oleh BK lain; segarkan supaya status di layar sesuai.
        if (isKonflik(err)) queryClient.invalidateQueries({ queryKey: ['bk-pengaduan-detail', pengaduan.id] });
        setError(pesanGalat(err, 'Balasan gagal dikirim'));
      },
    }),
  );

  // Hanya dipanggil dari ketikan (tanpa timer). Gagal apa pun didiamkan dan tidak dicoba ulang.
  const tandaiMengetik = (teks) => {
    if (!teks.trim() || mutation.isPending) return;
    const sejak = Date.now() - mengetikTerakhir.current;
    if (mengetikTerakhir.current !== null && sejak >= 0 && sejak < JEDA_MENGETIK_MS) return;
    mengetikTerakhir.current = Date.now();
    axiosInstance
      .post(`${BK_API}/pengaduan/${pengaduan.id}/mengetik`, undefined, { timeout: BATAS_WAKTU_MENGETIK_MS })
      .catch(() => {});
  };

  const idBalasan = `ad-rp-${pengaduan.id}`;
  const idTemplate = `ad-tp-${pengaduan.id}`;
  const kecil = { fontSize: 13, lineHeight: 1.6, color: t.t5 };

  return (
    <Bagian judul="Percakapan dengan pelapor">
      {pengaduan.percakapan.length === 0 ? (
        <Box component="p" sx={{ m: '0 0 20px', p: '14px 16px', borderRadius: `${RADIUS}px`, bgcolor: t.kabut, fontSize: 14, lineHeight: 1.7, color: t.t7 }}>
          Belum ada percakapan. Balasan pertama sebaiknya menenangkan dan menjelaskan langkah yang akan diambil.
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: '12px', mb: '20px' }}>
          {pengaduan.percakapan.map((m) => {
            const dariBk = m.dari === 'bk';
            return (
              <Box
                key={m.id}
                sx={{
                  maxWidth: '90%',
                  p: '12px 16px',
                  borderRadius: '12px',
                  fontSize: 14,
                  lineHeight: 1.65,
                  ...(dariBk
                    ? { alignSelf: 'flex-end', bgcolor: t.m50, border: `1px solid ${t.m100}` }
                    : { alignSelf: 'flex-start', bgcolor: t.kabut }),
                  [PONSEL_BK]: { maxWidth: '96%' },
                }}
              >
                <Box component="small" sx={{ display: 'block', mb: '4px', fontSize: 13, lineHeight: 1.5, color: t.t5 }}>
                  {dariBk ? m.bk?.nama || 'BK' : 'Pelapor (anonim)'} · {formatTanggalWaktu(m.waktu, timezone)}
                </Box>
                <Box component="p" sx={{ m: 0, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{m.isi}</Box>
              </Box>
            );
          })}
        </Box>
      )}

      {bisaBalas ? (
        <>
          {pengaduan.percakapan.length === 0 && (
            <Isian
              untuk={idTemplate}
              label={
                <>
                  Template balasan pertama{' '}
                  <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 20, px: '6px', borderRadius: `${RADIUS_TAG}px`, bgcolor: t.kabut, color: t.t7, fontSize: 11, lineHeight: 1 }}>
                    Contoh
                  </Box>
                </>
              }
            >
              <Dropdown
                id={idTemplate}
                label="Template balasan pertama"
                teks={PILIH_TEMPLATE}
                opsi={TEMPLATE_BALASAN.map((teks, i) => ({ nilai: String(i), teks: potongKata(teks, 64) }))}
                onPilih={(i) => setIsi(TEMPLATE_BALASAN[Number(i)])}
                sxTombol={GAYA_DROPDOWN_LACI}
              />
            </Isian>
          )}
          <Isian label="Balasan untuk pelapor" untuk={idBalasan}>
            <IsianTeks
              multiline
              value={isi}
              onChange={(e) => {
                setIsi(e.target.value);
                tandaiMengetik(e.target.value);
              }}
              placeholder="Tulis balasan untuk pelapor. Jangan mencantumkan nama murid lain."
              inputProps={{ id: idBalasan, maxLength: BATAS_BALASAN }}
            />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: '12px', mt: '8px' }}>
              <Box component="span" sx={kecil}>Hanya terbaca pelapor lewat kode tiket {pengaduan.kode_tiket}.</Box>
              <Box component="span" sx={{ ...kecil, whiteSpace: 'nowrap' }}>{isi.length}/{BATAS_BALASAN}</Box>
            </Box>
          </Isian>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: '16px' }}>
            <Button
              variant="contained"
              startIcon={<IconSend size={16} />}
              disabled={isi.trim().length < 2 || mutation.isPending}
              onClick={() => mutation.mutate()}
              sx={GAYA_TOMBOL_LACI}
            >
              {mutation.isPending ? 'Mengirim...' : 'Kirim balasan'}
            </Button>
          </Box>
        </>
      ) : (
        <Box sx={kecil}>Pengaduan sudah selesai/ditutup. Ubah status ke aktif untuk membalas.</Box>
      )}
      {error && <Alert severity="error" sx={{ mt: '8px' }}>{error}</Alert>}
    </Bagian>
  );
};

PercakapanPelapor.propTypes = {
  pengaduan: PropTypes.object.isRequired,
  timezone: PropTypes.string,
  bisaBalas: PropTypes.bool,
};

export default PercakapanPelapor;
