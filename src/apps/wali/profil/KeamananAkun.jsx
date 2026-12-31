import { useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation } from '@tanstack/react-query';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import { IconCheck, IconLock } from '@tabler/icons-react';
import {
  bangunPayloadGantiBiasa, PESAN_SANDI, pesanDariGalatSandi, validasiGantiBiasa,
} from 'src/apps/auth/sandi';
import { KartuWali } from 'src/apps/wali/pantau/komponen';
import { warnaDesain } from 'src/apps/wali/pantau/warna';
import { STATUS_LATAR, STATUS_TEKS } from 'src/theme/admin/token';
import axiosInstance from 'src/utils/axiosInstance';
import { syaratSandi } from './dataProfil';
import { gayaIsian, gayaKisiIsian, gayaTombol } from './gayaProfil';
import IsianProfil from './IsianProfil';

const URL_GANTI_SANDI = '/api/v1/auth/ganti-sandi';
const KOSONG = { sandiLama: '', sandiBaru: '', konfirmasi: '' };
const KOLOM = [
  { kunci: 'sandiLama', id: 'pw-lama', label: 'Sandi lama', isiOtomatis: 'current-password', penuh: true },
  { kunci: 'sandiBaru', id: 'pw-baru', label: 'Sandi baru', isiOtomatis: 'new-password' },
  { kunci: 'konfirmasi', id: 'pw-ulang', label: 'Ulangi sandi baru', isiOtomatis: 'new-password' },
];

/** Ganti sandi akun web di tempat, dengan aturan dan rute yang sama dengan halaman /akun/ganti-password. */
const KeamananAkun = ({ onSukses }) => {
  const [buka, setBuka] = useState(false);
  const [form, setForm] = useState(KOSONG);
  const [lihat, setLihat] = useState(false);
  const [galat, setGalat] = useState('');
  // Sandi sudah diganti tetapi sesi di perangkat lain gagal dikeluarkan: peringatan keamanan, tidak hilang sendiri.
  const [peringatan, setPeringatan] = useState('');

  const tutup = () => {
    setBuka(false);
    setForm(KOSONG);
    setLihat(false);
    setGalat('');
  };

  const ganti = useMutation({
    // gcTime 0: sandi lama dan baru tidak boleh tertinggal di cache mutasi.
    gcTime: 0,
    mutationFn: async (payload) => (await axiosInstance.post(URL_GANTI_SANDI, payload)).data,
    onSuccess: (respons) => {
      tutup();
      if (respons?.peringatan) setPeringatan(respons.peringatan);
      else onSukses(PESAN_SANDI.SUKSES_BIASA);
    },
    onError: (err) => setGalat(pesanDariGalatSandi(err)),
  });

  const kirim = (e) => {
    e.preventDefault();
    if (ganti.isPending) return;
    const pesan = validasiGantiBiasa(form);
    setGalat(pesan);
    if (!pesan) ganti.mutate(bangunPayloadGantiBiasa(form));
  };

  return (
    <KartuWali
      judul="Keamanan akun"
      subjudul={buka ? null : 'Ganti sandi secara berkala'}
      aksi={buka ? null : (
        <Button onClick={() => { setPeringatan(''); setBuka(true); }} startIcon={<IconLock size={16} />} sx={gayaTombol('lunak')}>Ganti sandi</Button>
      )}
      sx={{ p: { xs: '18px 16px', sm: '24px' } }}
    >
      {peringatan && <Alert severity="warning" onClose={() => setPeringatan('')} sx={{ borderRadius: '12px' }}>{peringatan}</Alert>}
      {buka && (
        <Box component="form" noValidate onSubmit={kirim}>
          {galat && <Alert severity="error" sx={{ mb: '16px', borderRadius: '12px' }}>{galat}</Alert>}
          <Box sx={gayaKisiIsian}>
            {KOLOM.map((k) => (
              <IsianProfil key={k.id} id={k.id} label={k.label} penuh={k.penuh}>
                <Box
                  component="input"
                  id={k.id}
                  type={lihat ? 'text' : 'password'}
                  autoComplete={k.isiOtomatis}
                  maxLength={200}
                  autoFocus={k.penuh}
                  value={form[k.kunci]}
                  onChange={(e) => { setForm((p) => ({ ...p, [k.kunci]: e.target.value })); setGalat(''); }}
                  sx={gayaIsian}
                />
              </IsianProfil>
            ))}
          </Box>
          <Box component="ul" aria-live="polite" sx={{ display: 'flex', flexWrap: 'wrap', gap: '6px 18px', m: '16px 0 0', p: 0, listStyle: 'none' }}>
            {syaratSandi(form).map(([teks, ok]) => (
              <Box component="li" key={teks} sx={(theme) => ({ display: 'flex', alignItems: 'center', gap: '8px', fontSize: 12, color: ok ? STATUS_TEKS.hadir : warnaDesain(theme).redup })}>
                <Box component="span" aria-hidden sx={(theme) => ({ display: 'grid', placeItems: 'center', width: 18, height: 18, borderRadius: '6px', border: '1px solid', borderColor: ok ? 'transparent' : warnaDesain(theme).garisKontrol, bgcolor: ok ? STATUS_LATAR.hadir : 'transparent' })}>
                  {ok && <IconCheck size={12} />}
                </Box>
                {teks}
                <Box component="span" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>{ok ? ', sudah terpenuhi' : ', belum'}</Box>
              </Box>
            ))}
          </Box>
          <Box sx={(theme) => ({ mt: '12px', fontSize: 12, color: warnaDesain(theme).redup })}>Setelah sandi diganti, akun ini keluar dari perangkat lain. Perangkat ini tetap masuk.</Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', mt: '20px' }}>
            <Box component="label" sx={{ display: 'flex', alignItems: 'center', gap: '10px', minHeight: 44, mr: 'auto', fontSize: 13, cursor: 'pointer' }}>
              <Box component="input" type="checkbox" checked={lihat} onChange={(e) => setLihat(e.target.checked)} sx={(theme) => ({ width: 20, height: 20, m: 0, accentColor: warnaDesain(theme).merek })} />
              Tampilkan sandi
            </Box>
            <Box sx={{ display: 'flex', gap: '8px', ml: 'auto' }}>
              <Button onClick={tutup} disabled={ganti.isPending} sx={gayaTombol('polos')}>Batal</Button>
              <Button type="submit" disabled={ganti.isPending} disableElevation startIcon={ganti.isPending ? <CircularProgress size={16} color="inherit" /> : null} sx={gayaTombol('utama')}>Ganti sandi</Button>
            </Box>
          </Box>
        </Box>
      )}
    </KartuWali>
  );
};

KeamananAkun.propTypes = { onSukses: PropTypes.func.isRequired };

export default KeamananAkun;
