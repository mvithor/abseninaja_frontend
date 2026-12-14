import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, ButtonBase, CircularProgress, FormHelperText, IconButton, TextField, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconFileUpload, IconSend, IconX } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { lavender, UNGU_TUA } from 'src/components/glass/gayaDasbor';
import { daftarGalatServer, KATEGORI_IZIN, MAKS_ALASAN, pesanMobile, tanggalHariIni, validasiIzin } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useAjukanIzin, useAnakIzin, useJenisIzin } from 'src/components/wali-mobile/useMobileWali';
import { JudulHalaman, KartuSesiPantau, KartuWali, KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import { simpanIzinLokal } from 'src/apps/wali/pantau/izinLokal';
import { rekamSesi } from 'src/utils/cacheSesi';
import { URL_WALI } from 'src/apps/wali/navWali';

const JARAK = { xs: 2, lg: 2.5 };

/** Pilihan tunggal berbentuk kartu (lebih mudah disentuh daripada radio kecil). */
const PilihanKartu = ({ label, opsi, nilai, onUbah, galat, id }) => (
  <Box role="radiogroup" aria-labelledby={id} aria-invalid={Boolean(galat)}>
    <Typography id={id} sx={{ fontWeight: 700, fontSize: 15, mb: 1 }}>{label}</Typography>
    <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(opsi.length, 3)}, minmax(0,1fr))`, gap: 1 }}>
      {opsi.map((o) => {
        const aktif = String(o.nilai) === String(nilai);
        return (
          <ButtonBase
            key={o.nilai}
            role="radio"
            aria-checked={aktif}
            onClick={() => onUbah(o.nilai)}
            sx={(theme) => ({
              minHeight: 52,
              px: 1.5,
              borderRadius: '16px',
              fontWeight: 700,
              fontSize: 15,
              border: '2px solid',
              borderColor: aktif ? UNGU_TUA : theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(110,122,170,0.22)',
              bgcolor: aktif ? lavender(theme.palette.mode, true) : theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : '#fff',
              color: aktif ? UNGU_TUA : 'text.primary',
              '&.Mui-focusVisible': { outline: `3px solid ${theme.palette.primary.light}`, outlineOffset: 2 },
            })}
          >
            {o.label}
          </ButtonBase>
        );
      })}
    </Box>
    {galat && <FormHelperText error sx={{ fontSize: 13.5, mx: 0.5 }}>{galat}</FormHelperText>}
  </Box>
);
PilihanKartu.propTypes = { label: PropTypes.node, opsi: PropTypes.array.isRequired, nilai: PropTypes.any, onUbah: PropTypes.func.isRequired, galat: PropTypes.string, id: PropTypes.string.isRequired };

const gayaInput = { '& .MuiOutlinedInput-root': { borderRadius: '16px', bgcolor: 'background.paper', fontSize: 16 }, '& .MuiFormHelperText-root': { fontSize: 13.5 } };

const Formulir = ({ anak, jenis, timeZone, userId }) => {
  const navigate = useNavigate();
  const kirim = useAjukanIzin();
  const fileRef = useRef(null);
  const hariIni = tanggalHariIni(timeZone);
  const [f, setF] = useState({ siswa_id: anak.length === 1 ? anak[0].id : '', status_kehadiran_id: '', kategori_izin: 'Lainnya', tanggal_mulai: hariIni, tanggal_selesai: hariIni, alasan: '', lampiran: null });
  const [galat, setGalat] = useState({});
  const [galatServer, setGalatServer] = useState([]);
  const set = (k, v) => {
    setF((p) => ({ ...p, [k]: v, ...(k === 'tanggal_mulai' && p.tanggal_selesai < v ? { tanggal_selesai: v } : {}) }));
    setGalat((p) => ({ ...p, [k]: undefined }));
  };
  const jenisDipilih = jenis.find((j) => String(j.id) === String(f.status_kehadiran_id));
  const adalahIzin = jenisDipilih?.nama_status === 'Izin';

  const ajukan = async (e) => {
    e.preventDefault();
    setGalatServer([]);
    const g = validasiIzin(f);
    setGalat(g);
    if (Object.keys(g).length) return;
    const fd = new FormData();
    fd.append('siswa_id', f.siswa_id);
    fd.append('tanggal_mulai', f.tanggal_mulai);
    fd.append('tanggal_selesai', f.tanggal_selesai);
    fd.append('status_kehadiran_id', String(f.status_kehadiran_id));
    if (adalahIzin) fd.append('kategori_izin', f.kategori_izin);
    if (f.alasan.trim()) fd.append('alasan', f.alasan.trim());
    if (f.lampiran) fd.append('lampiran', f.lampiran);
    const masihSah = rekamSesi();
    try {
      const res = await kirim.mutateAsync(fd);
      // Akun berganti selagi mengirim: jangan menyimpan atau menampilkan apa pun untuk akun yang baru.
      if (!masihSah()) return;
      simpanIzinLokal(userId, res?.data || { id: `lokal-${Date.now()}`, tanggal_mulai: f.tanggal_mulai, tanggal_selesai: f.tanggal_selesai }, { jenis: jenisDipilih?.nama_status, nama_anak: anak.find((a) => a.id === f.siswa_id)?.nama, siswa_id: f.siswa_id });
      navigate(`${URL_WALI}/izin?anak=${encodeURIComponent(f.siswa_id)}`, { replace: true, state: { pesan: res?.msg || 'Perizinan berhasil diajukan.' } });
    } catch (err) {
      if (!masihSah()) return;
      const daftar = daftarGalatServer(err);
      setGalatServer(daftar.length ? daftar : [err?.response?.status === 415 ? 'Tipe lampiran tidak didukung. Gunakan PDF, JPG, atau PNG.' : pesanMobile(err, 'Pengajuan gagal dikirim.')]);
    }
  };

  return (
    <Box component="form" noValidate onSubmit={ajukan}>
      <Grid container spacing={JARAK}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <KartuWali tunda={60}>
            <Box sx={{ display: 'grid', gap: 2.5 }}>
              {galatServer.length > 0 && (
                <Alert severity="error" sx={{ borderRadius: '16px' }} role="alert">
                  {galatServer.length === 1 ? galatServer[0] : (
                    <Box component="ul" sx={{ m: 0, pl: 2 }}>
                      {galatServer.map((x) => <li key={x}>{x}</li>)}
                    </Box>
                  )}
                </Alert>
              )}
              {anak.length > 1 && <PilihanKartu id="izin-anak" label="Untuk anak" opsi={anak.map((a) => ({ nilai: a.id, label: a.nama }))} nilai={f.siswa_id} onUbah={(v) => set('siswa_id', v)} galat={galat.siswa_id} />}
              <PilihanKartu id="izin-jenis" label="Jenis" opsi={jenis.map((j) => ({ nilai: j.id, label: j.nama_status }))} nilai={f.status_kehadiran_id} onUbah={(v) => set('status_kehadiran_id', v)} galat={galat.status_kehadiran_id} />
              {adalahIzin && <PilihanKartu id="izin-kategori" label="Keperluan" opsi={KATEGORI_IZIN.map((k) => ({ nilai: k, label: k }))} nilai={f.kategori_izin} onUbah={(v) => set('kategori_izin', v)} />}
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                <TextField type="date" label="Mulai tanggal" value={f.tanggal_mulai} onChange={(e) => set('tanggal_mulai', e.target.value)} error={Boolean(galat.tanggal_mulai)} helperText={galat.tanggal_mulai} InputLabelProps={{ shrink: true }} sx={gayaInput} />
                <TextField type="date" label="Sampai tanggal" value={f.tanggal_selesai} onChange={(e) => set('tanggal_selesai', e.target.value)} inputProps={{ min: f.tanggal_mulai }} error={Boolean(galat.tanggal_selesai)} helperText={galat.tanggal_selesai} InputLabelProps={{ shrink: true }} sx={gayaInput} />
              </Box>
              <TextField
                label="Alasan (boleh dikosongkan)"
                multiline
                minRows={3}
                value={f.alasan}
                onChange={(e) => set('alasan', e.target.value.slice(0, MAKS_ALASAN + 50))}
                placeholder="Contoh: Demam sejak semalam, sudah dibawa ke puskesmas."
                error={Boolean(galat.alasan)}
                helperText={galat.alasan || `${f.alasan.length}/${MAKS_ALASAN}`}
                sx={gayaInput}
              />
              <Box>
                <Typography sx={{ fontWeight: 700, fontSize: 15, mb: 1 }}>Lampiran surat atau bukti (boleh dikosongkan)</Typography>
                <input ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png" hidden onChange={(e) => { set('lampiran', e.target.files?.[0] || null); e.target.value = ''; }} />
                {f.lampiran ? (
                  <Box sx={(theme) => ({ display: 'flex', alignItems: 'center', gap: 1, p: 1.25, borderRadius: '16px', bgcolor: lavender(theme.palette.mode) })}>
                    <IconFileUpload size={20} aria-hidden />
                    <Typography noWrap sx={{ flex: 1, fontWeight: 600, fontSize: 14.5 }}>{f.lampiran.name}</Typography>
                    <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{Math.max(1, Math.round(f.lampiran.size / 1024))} KB</Typography>
                    <IconButton aria-label="Hapus lampiran" onClick={() => set('lampiran', null)}><IconX size={18} /></IconButton>
                  </Box>
                ) : (
                  <Button onClick={() => fileRef.current?.click()} startIcon={<IconFileUpload size={20} />} variant="outlined" sx={{ minHeight: 48, borderRadius: '999px', px: 2.5, fontWeight: 600 }}>
                    Pilih file
                  </Button>
                )}
                <FormHelperText error={Boolean(galat.lampiran)} sx={{ fontSize: 13.5, mx: 0.5 }}>{galat.lampiran || 'PDF, JPG, atau PNG. Maksimal 5 MB.'}</FormHelperText>
              </Box>
            </Box>
          </KartuWali>
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <Box sx={{ position: { lg: 'sticky' }, top: { lg: 96 } }}>
            <KartuWali tunda={100}>
              <Button type="submit" fullWidth disabled={kirim.isPending} variant="contained" disableElevation startIcon={kirim.isPending ? <CircularProgress size={18} color="inherit" /> : <IconSend size={20} />} sx={{ minHeight: 56, borderRadius: '999px', fontWeight: 700, fontSize: 16, background: 'linear-gradient(135deg, #7C7AF5, #5E5CE6)', boxShadow: '0 8px 18px rgba(94,92,230,0.3)', '&:hover': { color: '#fff' } }}>
                {kirim.isPending ? 'Mengirim…' : 'Kirim pengajuan'}
              </Button>
              <Typography sx={{ fontSize: 13.5, color: 'text.secondary', mt: 1.5, textAlign: 'center' }}>
                Pengajuan berstatus menunggu sampai disetujui sekolah.
              </Typography>
            </KartuWali>
          </Box>
        </Grid>
      </Grid>
    </Box>
  );
};
Formulir.propTypes = { anak: PropTypes.array.isRequired, jenis: PropTypes.array.isRequired, timeZone: PropTypes.string, userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]) };

const AjukanIzinWali = () => {
  const { status, pesan, timeZone, userId } = useSesiMobile();
  const qAnak = useAnakIzin();
  const qJenis = useJenisIzin();
  return (
    <PageContainer title="Ajukan Izin · Orang Tua / Wali" description="Ajukan izin atau sakit untuk anak">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK }}>
        <JudulHalaman judul="Ajukan izin atau sakit" sub="Isi singkat saja. Sekolah akan memeriksa pengajuan ini." kembali={`${URL_WALI}/izin`} />
        {status !== 'aktif' ? (
          <KartuSesiPantau sesi={status} pesan={pesan} />
        ) : (
          <KeadaanPantau query={qAnak} kosong={(d) => !d?.data?.length} pesanKosong="Belum ada anak yang dapat diajukan izin." bingkai tinggi={320}>
            {(dAnak) => (
              <KeadaanPantau query={qJenis} kosong={(d) => !d?.data?.length} pesanKosong="Jenis izin belum diatur sekolah." bingkai tinggi={320}>
                {(dJenis) => <Formulir anak={dAnak.data} jenis={dJenis.data} timeZone={timeZone} userId={userId} />}
              </KeadaanPantau>
            )}
          </KeadaanPantau>
        )}
      </Box>
    </PageContainer>
  );
};

export default AjukanIzinWali;
