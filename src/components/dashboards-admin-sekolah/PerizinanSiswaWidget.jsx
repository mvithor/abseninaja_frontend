import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Box, Typography, Chip, CircularProgress, IconButton,
  Avatar, useTheme, Divider,
} from '@mui/material';
import { IconCheck, IconX, IconArrowRight } from '@tabler/icons-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import SemesterKosong from 'src/components/semester-kosong/SemesterKosong';
import { adalahTanpaSemesterAktif } from 'src/utils/semesterKosong';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import useKeputusanIzin, { analisisGalatKeputusan } from 'src/hooks/useKeputusanIzin';

const fetchPerizinanSiswa = async () => {
  const res = await axiosInstance.get('/api/v1/admin-sekolah/perizinan-siswa');
  return Array.isArray(res.data.data) ? res.data.data : [];
};

const updateStatus = async ({ id, status }) => {
  await axiosInstance.put(`/api/v1/admin-sekolah/perizinan-siswa/${id}`, { status, catatan_admin: '' });
};

const initials = (name = '') =>
  name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';

const JENIS_COLOR = {
  Sakit: { bg: '#FEE2E2', color: '#991B1B' },
  Izin: { bg: '#DBEAFE', color: '#1E40AF' },
  Alpha: { bg: '#FEF3C7', color: '#92400E' },
};

const PerizinanSiswaWidget = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const qc = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['perizinanSiswa'],
    queryFn: fetchPerizinanSiswa,
    staleTime: 30000,
  });

  const menunggu = (data ?? []).filter((d) => d.status === 'Menunggu');
  const pending = menunggu.slice(0, 4);
  const pendingTotal = menunggu.length;

  const keputusan = useKeputusanIzin();
  const { lepasSelain } = keputusan;

  // Baris yang sudah diputuskan (200) baru dibuka lagi bila daftar termuat dan baris itu tidak lagi Menunggu.
  useEffect(() => {
    if (data) lepasSelain(new Set(data.filter((d) => d.status === 'Menunggu').map((d) => d.id)));
  }, [data, lepasSelain]);

  const mutation = useMutation({
    mutationFn: updateStatus,
    // Luring langsung gagal, bukan dijeda lalu terkirim sendiri saat daring.
    networkMode: 'always',
    retry: false,
    onSuccess: (_jawaban, { id }) => {
      keputusan.berhasil(id);
      qc.invalidateQueries({ queryKey: ['perizinanSiswa'] });
    },
    onError: (err) => {
      const hasil = analisisGalatKeputusan(err);
      if (hasil.jenis === 'belum_pasti') qc.invalidateQueries({ queryKey: ['perizinanSiswa'] });
      keputusan.catat(hasil);
    },
    onSettled: keputusan.selesai,
  });

  const putuskan = (id, status) => {
    if (keputusan.mulai(id)) mutation.mutate({ id, status });
  };
  const tombolNonaktif = mutation.isPending || keputusan.dijeda;

  const cardBg = isDark ? theme.palette.action.hover : theme.palette.background.paper;

  return (
    <Box
      sx={{
        p: 2,
        borderRadius: '10px',
        backgroundColor: cardBg,
        boxShadow: theme.shadows[1],
        border: isDark ? `1px solid ${theme.palette.divider}` : 'none',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="subtitle2" fontWeight={700}>
            Perizinan siswa
          </Typography>
          {pendingTotal > 0 && (
            <Chip
              label={`${pendingTotal} pending`}
              size="small"
              sx={{ fontSize: '0.65rem', height: 18, backgroundColor: '#FEE2E2', color: '#991B1B', fontWeight: 600 }}
            />
          )}
        </Box>
      </Box>

      {keputusan.pesan && (
        <AlertOtomatis
          severity={keputusan.pesan.jenis === 'ditolak' ? 'error' : 'warning'}
          durasi={0}
          tombolTutup
          onTutup={keputusan.tutup}
          sx={{ mb: 1.5 }}
        >
          {keputusan.pesan.teks}
        </AlertOtomatis>
      )}

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
          <CircularProgress size={20} />
        </Box>
      ) : adalahTanpaSemesterAktif(error) ? (
        <SemesterKosong peran="admin" ringkas />
      ) : pending.length === 0 ? (
        <Typography variant="body2" sx={{ color: 'text.disabled', textAlign: 'center', py: 2 }}>
          Tidak ada perizinan menunggu
        </Typography>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.8 }}>
          {pending.map((item, i) => {
            const jenisColor = JENIS_COLOR[item.jenis_izin] || { bg: '#F3F4F6', color: '#374151' };
            return (
              <Box key={item.id}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.5 }}>
                  <Avatar
                    sx={{ width: 32, height: 32, fontSize: '0.7rem', backgroundColor: 'primary.main', color: 'primary.contrastText', flexShrink: 0 }}
                  >
                    {initials(item.nama_siswa)}
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="caption" fontWeight={700} noWrap sx={{ display: 'block' }}>
                      {item.nama_siswa || '-'}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }} noWrap>
                      {item.kelas} ·{' '}
                      <Box
                        component="span"
                        sx={{
                          backgroundColor: jenisColor.bg,
                          color: jenisColor.color,
                          px: 0.5,
                          borderRadius: '4px',
                          fontWeight: 600,
                        }}
                      >
                        {item.jenis_izin}
                      </Box>{' '}
                      {item.tanggal_izin}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', gap: 0.5, flexShrink: 0 }}>
                    <IconButton
                      size="small"
                      disabled={tombolNonaktif || keputusan.tersimpan(item.id)}
                      onClick={() => putuskan(item.id, 'Disetujui')}
                      sx={{
                        backgroundColor: '#D1FAE5', color: '#065F46', borderRadius: '6px',
                        px: 1, py: 0.5,
                        '&:hover': { backgroundColor: '#A7F3D0' },
                        fontSize: '0.7rem', fontWeight: 600,
                      }}
                    >
                      <IconCheck size={13} />
                      <Typography variant="caption" fontWeight={700} sx={{ ml: 0.3 }}>OK</Typography>
                    </IconButton>
                    <IconButton
                      size="small"
                      disabled={tombolNonaktif || keputusan.tersimpan(item.id)}
                      onClick={() => putuskan(item.id, 'Ditolak')}
                      sx={{
                        backgroundColor: '#FEE2E2', color: '#991B1B', borderRadius: '6px',
                        '&:hover': { backgroundColor: '#FECACA' },
                      }}
                    >
                      <IconX size={13} />
                    </IconButton>
                  </Box>
                </Box>
                {i < pending.length - 1 && <Divider sx={{ mt: 0.5 }} />}
              </Box>
            );
          })}
        </Box>
      )}

      <Box
        component={Link}
        to="/dashboard/admin-sekolah/perizinan-siswa"
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0.4, color: 'primary.main', textDecoration: 'none', fontSize: '0.75rem', fontWeight: 600, mt: 1 }}
      >
        Lihat semua <IconArrowRight size={13} />
      </Box>
    </Box>
  );
};

export default PerizinanSiswaWidget;
