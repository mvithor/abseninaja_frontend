import { useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material';
import { IconChevronDown, IconLock } from '@tabler/icons-react';
import { pesanMobile } from 'src/components/wali-mobile/mobileConfig';
import { useUbahProfil } from 'src/components/wali-mobile/useMobileWali';
import { warnaDesain } from 'src/apps/wali/pantau/warna';
import {
  anakLain, berubah, galatIsian, HUBUNGAN, isianAwal, KONTAK, LABEL, opsiPekerjaan, PEKERJAAN, susunKiriman,
} from './dataProfil';
import { gayaIsian, gayaKisiIsian, gayaTombol } from './gayaProfil';
import IsianProfil from './IsianProfil';
import useSalinKontak from './useSalinKontak';

const LAIN = '__lain';

// Select bawaan peramban dengan panah rancangan.
const Pilihan = ({ children, ...props }) => (
  <Box sx={{ position: 'relative' }}>
    <Box component="select" {...props} sx={[gayaIsian, { appearance: 'none', WebkitAppearance: 'none', pr: '40px', cursor: 'pointer' }]}>{children}</Box>
    <Box component="span" aria-hidden sx={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', display: 'flex', pointerEvents: 'none' }}>
      <IconChevronDown size={18} />
    </Box>
  </Box>
);
Pilihan.propTypes = { children: PropTypes.node };

/**
 * Ubah data diri. `salinKe` (nama anak lain) hanya diisi bila server dapat menulis ke anak tertentu; isian kontak yang
 * berubah lalu ditulis juga ke tautan anak itu.
 */
const FormDiri = ({ akun, daftar, salinKe, sapa, fokus, onSelesai, onBatal }) => {
  const ubah = useUbahProfil();
  const salin = useSalinKontak();
  const [isi, setIsi] = useState(() => isianAwal(akun));
  const [lain, setLain] = useState(() => Boolean(akun.pekerjaan) && !opsiPekerjaan(akun.pekerjaan));
  const [sama, setSama] = useState(true);
  const [galat, setGalat] = useState({});
  const [galatServer, setGalatServer] = useState('');
  const sibuk = ubah.isPending || salin.isPending;

  const atur = (kunci, nilai) => {
    setIsi((p) => ({ ...p, [kunci]: nilai }));
    setGalat((p) => ({ ...p, [kunci]: '' }));
  };

  const simpan = async (e) => {
    e.preventDefault();
    if (sibuk) return;
    setGalatServer('');
    const g = galatIsian(akun, isi);
    setGalat(g);
    if (Object.keys(g).length) return;
    const kunci = berubah(akun, isi);
    if (!kunci.length) {
      onSelesai('Tidak ada perubahan.');
      return;
    }
    let res;
    try {
      res = await ubah.mutateAsync(susunKiriman(isi, kunci));
    } catch (err) {
      setGalatServer(pesanMobile(err, 'Profil gagal disimpan.'));
      return;
    }
    const kontak = kunci.filter((k) => KONTAK.includes(k));
    if (salinKe && sama && kontak.length && res?.data?.siswa_id) {
      const gagal = [];
      for (const r of anakLain(daftar, res.data.siswa_id)) {
        try {
          await salin.mutateAsync({ siswaId: r.siswa_id, kiriman: susunKiriman(isi, kontak) });
        } catch {
          gagal.push(r.nama_siswa);
        }
      }
      if (gagal.length) {
        onSelesai(`Profil tersimpan, tetapi data untuk ${gagal.join(' dan ')} belum ikut berubah. Coba simpan lagi nanti.`);
        return;
      }
    }
    onSelesai(res?.msg || 'Profil berhasil diperbarui.');
  };

  const masukan = (kunci, props = {}) => (
    <Box
      component="input"
      id={`pf-${kunci}`}
      value={isi[kunci]}
      onChange={(e) => atur(kunci, e.target.value)}
      autoFocus={fokus === kunci}
      aria-invalid={galat[kunci] ? true : undefined}
      aria-describedby={galat[kunci] ? `pf-${kunci}-galat` : undefined}
      sx={gayaIsian}
      {...props}
    />
  );
  const bingkai = (kunci) => ({ id: `pf-${kunci}`, label: LABEL[kunci], galat: galat[kunci] });
  const pilihanKerja = lain ? LAIN : opsiPekerjaan(isi.pekerjaan) || '';

  return (
    <Box component="form" noValidate onSubmit={simpan}>
      {galatServer && <Alert severity="error" sx={{ mb: '16px', borderRadius: '12px' }}>{galatServer}</Alert>}
      <Box sx={gayaKisiIsian}>
        <IsianProfil {...bingkai('nama_wali')}>{masukan('nama_wali', { type: 'text', autoComplete: 'name', maxLength: 100 })}</IsianProfil>
        <IsianProfil {...bingkai('hubungan')}>
          <Pilihan id="pf-hubungan" value={isi.hubungan} onChange={(e) => atur('hubungan', e.target.value)} autoFocus={fokus === 'hubungan'}>
            {!HUBUNGAN.some(([v]) => v === isi.hubungan) && <option value={isi.hubungan} disabled>{isi.hubungan || 'Pilih jawaban'}</option>}
            {HUBUNGAN.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Pilihan>
        </IsianProfil>
        <IsianProfil {...bingkai('pekerjaan')}>
          <Pilihan
            id="pf-pekerjaan"
            value={pilihanKerja}
            autoFocus={fokus === 'pekerjaan'}
            onChange={(e) => {
              setLain(e.target.value === LAIN);
              atur('pekerjaan', e.target.value === LAIN ? '' : e.target.value);
            }}
          >
            <option value="">Belum diisi</option>
            {PEKERJAAN.map((p) => <option key={p} value={p}>{p}</option>)}
            <option value={LAIN}>Lainnya (tulis sendiri)</option>
          </Pilihan>
          {lain && (
            <Box component="input" type="text" maxLength={100} aria-label="Pekerjaan lainnya" placeholder="Tulis pekerjaannya" value={isi.pekerjaan} onChange={(e) => atur('pekerjaan', e.target.value)} sx={[gayaIsian, { mt: '8px' }]} />
          )}
        </IsianProfil>
        <IsianProfil {...bingkai('nomor_telepon')} keterangan={`Dipakai sekolah untuk menghubungi ${sapa}`}>
          {masukan('nomor_telepon', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', maxLength: 20 })}
        </IsianProfil>
        <IsianProfil {...bingkai('alamat')} penuh>
          {masukan('alamat', { component: 'textarea', rows: 3, autoComplete: 'street-address', placeholder: 'Jalan, nomor, desa, kecamatan', sx: [gayaIsian, { height: 'auto', py: '10px', resize: 'vertical' }] })}
        </IsianProfil>
      </Box>
      <Box sx={(theme) => ({ display: 'flex', gap: '12px', mt: '20px', p: '12px 14px', borderRadius: '12px', bgcolor: warnaDesain(theme).kabut })}>
        <IconLock size={18} aria-hidden />
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 600, fontSize: 14, overflowWrap: 'anywhere' }}>{akun.email}</Typography>
          <Typography sx={(theme) => ({ fontSize: 12, color: warnaDesain(theme).redup })}>Email tidak dapat diubah. Hubungi sekolah bila perlu diganti.</Typography>
        </Box>
      </Box>
      {salinKe && (
        <Box component="label" sx={{ display: 'flex', alignItems: 'flex-start', gap: '12px', minHeight: 44, mt: '16px', cursor: 'pointer' }}>
          <Box component="input" type="checkbox" checked={sama} onChange={(e) => setSama(e.target.checked)} sx={(theme) => ({ width: 20, height: 20, m: '2px 0 0', flexShrink: 0, accentColor: warnaDesain(theme).merek })} />
          <Box component="span" sx={{ fontSize: 14 }}>
            Pakai juga untuk data {salinKe}
            <Box component="small" sx={(theme) => ({ display: 'block', fontSize: 12, color: warnaDesain(theme).redup })}>Hubungan, pekerjaan, telepon, dan alamat tercatat per anak.</Box>
          </Box>
        </Box>
      )}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '8px', mt: '20px' }}>
        <Button onClick={onBatal} disabled={sibuk} sx={gayaTombol('polos')}>Batal</Button>
        <Button type="submit" disabled={sibuk} disableElevation startIcon={sibuk ? <CircularProgress size={16} color="inherit" /> : null} sx={gayaTombol('utama')}>
          {sibuk ? 'Menyimpan…' : 'Simpan'}
        </Button>
      </Box>
    </Box>
  );
};

FormDiri.propTypes = {
  akun: PropTypes.object.isRequired,
  daftar: PropTypes.array.isRequired,
  salinKe: PropTypes.string,
  sapa: PropTypes.string.isRequired,
  fokus: PropTypes.string,
  onSelesai: PropTypes.func.isRequired,
  onBatal: PropTypes.func.isRequired,
};

export default FormDiri;
