import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Avatar, Box, Button, CircularProgress, IconButton, Snackbar, TextField, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconCamera, IconDeviceFloppy, IconPencil } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import AvatarInisial from 'src/components/dashboard-guru-bk/AvatarInisial';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { lavender, UNGU_TUA } from 'src/components/glass/gayaDasbor';
import { ada, pesanMobile, validasiFoto } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useAkunWali, useUbahProfil } from 'src/components/wali-mobile/useMobileWali';
import { ChipStatus, JudulHalaman, KartuSesiPantau, KartuWali, KeadaanPantau } from 'src/apps/wali/pantau/komponen';

const JARAK = { xs: 2, lg: 2.5 };
const FIELD = [
  { kunci: 'nama_wali', label: 'Nama lengkap', wajib: true },
  { kunci: 'hubungan', label: 'Hubungan dengan anak', contoh: 'Ayah, Ibu, atau Wali' },
  { kunci: 'pekerjaan', label: 'Pekerjaan' },
  { kunci: 'nomor_telepon', label: 'Nomor telepon', tipe: 'tel' },
  { kunci: 'alamat', label: 'Alamat', multiline: true },
];

const gayaInput = { '& .MuiOutlinedInput-root': { borderRadius: '16px', bgcolor: 'background.paper', fontSize: 16 }, '& .MuiFormHelperText-root': { fontSize: 13.5 } };

const FotoProfil = ({ url, nama, ukuran = 96 }) => (
  <Avatar
    src={url || undefined}
    alt={url ? `Foto ${nama}` : undefined}
    sx={(theme) => ({ width: ukuran, height: ukuran, fontSize: ukuran / 2.8, fontWeight: 700, color: UNGU_TUA, bgcolor: lavender(theme.palette.mode, true) })}
  >
    {inisial(nama)}
  </Avatar>
);
FotoProfil.propTypes = { url: PropTypes.string, nama: PropTypes.string, ukuran: PropTypes.number };

const FormProfil = ({ awal, onSelesai, onBatal }) => {
  const ubah = useUbahProfil();
  const fileRef = useRef(null);
  const [f, setF] = useState(() => Object.fromEntries(FIELD.map((x) => [x.kunci, awal[x.kunci] || ''])));
  const [foto, setFoto] = useState(null);
  const [pratinjau, setPratinjau] = useState(null);
  const [galat, setGalat] = useState({});
  const [galatServer, setGalatServer] = useState('');

  const pilihFoto = (file) => {
    const g = validasiFoto(file);
    setGalat((p) => ({ ...p, foto: g }));
    if (g || !file) return;
    setFoto(file);
    setPratinjau(URL.createObjectURL(file));
  };

  const simpan = async (e) => {
    e.preventDefault();
    setGalatServer('');
    if (!f.nama_wali.trim()) {
      setGalat((p) => ({ ...p, nama_wali: 'Nama wajib diisi.' }));
      return;
    }
    const fd = new FormData();
    // Hanya field yang berubah; email tidak pernah dikirim (PRD §7.2).
    FIELD.forEach(({ kunci }) => {
      if (f[kunci].trim() !== (awal[kunci] || '')) fd.append(kunci, f[kunci].trim());
    });
    if (foto) fd.append('foto_profil', foto);
    if (![...fd.keys()].length) {
      onSelesai('Tidak ada perubahan.');
      return;
    }
    try {
      const res = await ubah.mutateAsync(fd);
      onSelesai(res?.msg || 'Profil berhasil diperbarui.');
    } catch (err) {
      setGalatServer(err?.response?.status === 413 ? 'Ukuran foto terlalu besar. Maksimal 1 MB.' : pesanMobile(err, 'Profil gagal disimpan.'));
    }
  };

  return (
    <Box component="form" noValidate onSubmit={simpan} sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2 }}>
      {galatServer && <Alert severity="error" sx={{ borderRadius: '16px' }}>{galatServer}</Alert>}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box sx={{ position: 'relative' }}>
          <FotoProfil url={pratinjau || awal.url_profil} nama={f.nama_wali || 'Wali'} ukuran={80} />
          <IconButton aria-label="Ganti foto profil" onClick={() => fileRef.current?.click()} sx={{ position: 'absolute', right: -6, bottom: -6, width: 36, height: 36, bgcolor: UNGU_TUA, color: '#fff', '&:hover': { bgcolor: UNGU_TUA } }}>
            <IconCamera size={18} />
          </IconButton>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png" hidden onChange={(e) => { pilihFoto(e.target.files?.[0]); e.target.value = ''; }} />
        </Box>
        <Box>
          <Typography sx={{ fontWeight: 600, fontSize: 15 }}>Foto profil</Typography>
          <Typography sx={{ fontSize: 13.5, color: galat.foto ? 'error.main' : 'text.secondary' }}>{galat.foto || 'JPG atau PNG, maksimal 1 MB.'}</Typography>
        </Box>
      </Box>
      <TextField label="Email" value={awal.email || ''} disabled helperText="Email tidak dapat diubah. Hubungi sekolah bila perlu diganti." sx={gayaInput} />
      {FIELD.map((x) => (
        <TextField
          key={x.kunci}
          label={x.label}
          value={f[x.kunci]}
          type={x.tipe || 'text'}
          placeholder={x.contoh}
          multiline={x.multiline}
          minRows={x.multiline ? 2 : undefined}
          required={x.wajib}
          error={Boolean(galat[x.kunci])}
          helperText={galat[x.kunci]}
          onChange={(e) => { setF((p) => ({ ...p, [x.kunci]: e.target.value })); setGalat((p) => ({ ...p, [x.kunci]: '' })); }}
          sx={gayaInput}
        />
      ))}
      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        <Button onClick={onBatal} sx={{ minHeight: 48, borderRadius: '999px', px: 2.5, fontWeight: 600, '&:hover': { color: 'primary.main' } }}>Batal</Button>
        <Button type="submit" disabled={ubah.isPending} variant="contained" disableElevation startIcon={ubah.isPending ? <CircularProgress size={18} color="inherit" /> : <IconDeviceFloppy size={20} />} sx={{ minHeight: 48, borderRadius: '999px', px: 3, fontWeight: 700, '&:hover': { color: '#fff' } }}>
          {ubah.isPending ? 'Menyimpan…' : 'Simpan'}
        </Button>
      </Box>
    </Box>
  );
};
FormProfil.propTypes = { awal: PropTypes.object.isRequired, onSelesai: PropTypes.func.isRequired, onBatal: PropTypes.func.isRequired };

const ProfilWali = () => {
  const { status, pesan } = useSesiMobile();
  const q = useAkunWali();
  const [ubah, setUbah] = useState(false);
  const [toast, setToast] = useState('');
  return (
    <PageContainer title="Profil · Orang Tua / Wali" description="Profil orang tua / wali">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK }}>
        <JudulHalaman judul="Profil saya" sub="Data diri Bapak/Ibu yang tercatat di sekolah." />
        {status !== 'aktif' ? (
          <KartuSesiPantau sesi={status} pesan={pesan} />
        ) : (
          <KeadaanPantau query={q} kosong={(d) => !d?.data?.length} pesanKosong="Profil belum tersedia." bingkai tinggi={320}>
            {(d) => {
              const w = d.data[0];
              const utama = d.data.some((r) => r.is_wali_utama);
              return (
                <Grid container spacing={JARAK}>
                  <Grid size={{ xs: 12, lg: 7 }}>
                    <KartuWali
                      judul={ubah ? 'Ubah profil' : 'Data diri'}
                      aksi={!ubah && utama ? (
                        <Button onClick={() => setUbah(true)} startIcon={<IconPencil size={18} />} sx={{ minHeight: 40, borderRadius: '999px', fontWeight: 600, '&:hover': { color: 'primary.main' } }}>Ubah</Button>
                      ) : null}
                      tunda={60}
                    >
                      {ubah ? (
                        <FormProfil awal={w} onBatal={() => setUbah(false)} onSelesai={(m) => { setUbah(false); setToast(m); }} />
                      ) : (
                        <>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                            <FotoProfil url={w.url_profil} nama={w.nama_wali} ukuran={72} />
                            <Box sx={{ minWidth: 0 }}>
                              <Typography sx={{ fontWeight: 700, fontSize: 19 }}>{w.nama_wali}</Typography>
                              <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>{w.email}</Typography>
                            </Box>
                          </Box>
                          <Box component="dl" sx={{ m: 0, display: 'grid', gap: 1 }}>
                            {FIELD.slice(1).map((x) => (
                              <Box key={x.kunci} sx={(theme) => ({ p: 1.5, borderRadius: '16px', bgcolor: lavender(theme.palette.mode) })}>
                                <Typography component="dt" sx={{ fontSize: 12.5, color: 'text.secondary' }}>{x.label}</Typography>
                                <Typography component="dd" sx={{ m: 0, fontSize: 15, fontWeight: 600 }}>{ada(w[x.kunci]) ? w[x.kunci] : 'Belum diisi'}</Typography>
                              </Box>
                            ))}
                          </Box>
                          {!utama && (
                            <Alert severity="info" variant="outlined" sx={{ mt: 2, borderRadius: '16px' }}>
                              Hanya wali utama yang dapat mengubah profil. Hubungi sekolah bila ada data yang perlu diperbaiki.
                            </Alert>
                          )}
                        </>
                      )}
                    </KartuWali>
                  </Grid>
                  <Grid size={{ xs: 12, lg: 5 }}>
                    <KartuWali judul="Anak" subjudul={`${d.data.length} anak terhubung`} tunda={100}>
                      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1 }}>
                        {d.data.map((r) => (
                          <Box component="li" key={r.siswa_id} sx={(theme) => ({ display: 'flex', alignItems: 'center', gap: 1.25, p: 1.25, borderRadius: '16px', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.05)' : '#fff' })}>
                            <AvatarInisial nama={r.nama_siswa} />
                            <Typography sx={{ flex: 1, fontWeight: 600, fontSize: 15 }}>{r.nama_siswa}</Typography>
                            <ChipStatus nada={r.is_wali_utama ? 'primer' : 'netral'}>{r.is_wali_utama ? 'Wali utama' : 'Wali'}</ChipStatus>
                          </Box>
                        ))}
                      </Box>
                    </KartuWali>
                  </Grid>
                </Grid>
              );
            }}
          </KeadaanPantau>
        )}
      </Box>
      <Snackbar open={Boolean(toast)} autoHideDuration={4000} onClose={() => setToast('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} message={toast} sx={{ bottom: { xs: 96, lg: 24 } }} slotProps={{ content: { sx: { borderRadius: '14px', fontSize: 15, fontWeight: 600 } } }} />
    </PageContainer>
  );
};

export default ProfilWali;
