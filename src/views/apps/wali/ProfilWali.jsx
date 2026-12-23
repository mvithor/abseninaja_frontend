import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { Alert, Box, Button, ButtonBase, Snackbar, Typography } from '@mui/material';
import {
  IconAlertTriangle, IconArrowRight, IconBriefcase, IconCamera, IconLock, IconMail, IconMapPin, IconPencil, IconPhone, IconShieldCheck,
  IconUser, IconUsers,
} from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { pesanMobile, validasiFoto } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useAkunWali, useNamaAnakBeranda, useStatusBeranda, useUbahProfil } from 'src/components/wali-mobile/useMobileWali';
import { rekamSesi } from 'src/utils/cacheSesi';
import { JudulHalaman, KartuSesiPantau, KartuWali, KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import { HURUF_ISI, HURUF_JUDUL, warnaDesain } from 'src/apps/wali/pantau/warna';
import { adaPilihAnak, panggilanAnak, sapaan, susunAnak } from 'src/apps/wali/dasbor/dataBeranda';
import { ISI_DATA_ANAK_SIAP, URL_DATA_ANAK } from 'src/apps/wali/navWali';
import { STATUS_LATAR, STATUS_TEKS } from 'src/theme/admin/token';
import { belumDiisi, gabungAnak, ISIAN, LABEL, labelHubungan, susunKiriman } from 'src/apps/wali/profil/dataProfil';
import FormDiri from 'src/apps/wali/profil/FormDiri';
import { gayaTombol } from 'src/apps/wali/profil/gayaProfil';
import KeamananAkun from 'src/apps/wali/profil/KeamananAkun';

const IKON = { nama_wali: IconUser, hubungan: IconUsers, pekerjaan: IconBriefcase, nomor_telepon: IconPhone, alamat: IconMapPin };
const KOTAK = { p: { xs: '18px 16px', sm: '24px' } };
const LEBAR = '@media (min-width:1101px)';

const bulat = (ukuran, fontSize) => (theme) => {
  const w = warnaDesain(theme);
  return {
    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden', width: ukuran, height: ukuran,
    borderRadius: '50%', bgcolor: w.merek100, color: w.merekTeks, fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize, lineHeight: 1,
  };
};

/** Foto, nama, dan peran. Foto baru dipratinjau lalu disimpan tersendiri lewat rute profil yang sama. */
const KartuIdentitas = ({ akun, utama, onSelesai }) => {
  const ubah = useUbahProfil();
  const [foto, setFoto] = useState(null);
  const [galat, setGalat] = useState('');
  const pratinjau = useRef(null);
  const [url, setUrl] = useState(null);
  const lepasPratinjau = () => {
    if (pratinjau.current) URL.revokeObjectURL(pratinjau.current);
    pratinjau.current = null;
  };
  useEffect(() => lepasPratinjau, []);

  const batal = () => {
    lepasPratinjau();
    setUrl(null);
    setFoto(null);
    setGalat('');
  };
  const pilih = (file) => {
    const g = validasiFoto(file);
    setGalat(g);
    if (g || !file) return;
    lepasPratinjau();
    pratinjau.current = URL.createObjectURL(file);
    setUrl(pratinjau.current);
    setFoto(file);
  };
  const mengirim = useRef(false);
  const pakai = async () => {
    if (mengirim.current) return;
    mengirim.current = true;
    setGalat('');
    const masihSah = rekamSesi();
    try {
      const res = await ubah.mutateAsync(susunKiriman({}, [], foto));
      if (!masihSah()) return;
      batal();
      onSelesai(res?.msg || 'Profil berhasil diperbarui.');
    } catch (err) {
      if (!masihSah()) return;
      setGalat(err?.response?.status === 413 ? 'Ukuran foto terlalu besar. Maksimal 1 MB.' : pesanMobile(err, 'Foto gagal disimpan.'));
    } finally {
      mengirim.current = false;
    }
  };

  const gambar = url || akun.url_profil;
  return (
    <KartuWali sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', p: '28px 24px' }}>
      <Box sx={{ position: 'relative' }}>
        <Box sx={bulat(104, 32)}>
          {gambar ? <Box component="img" src={gambar} alt={`Foto ${akun.nama_wali}`} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span aria-hidden="true">{inisial(akun.nama_wali)}</span>}
        </Box>
        {utama && (
          <Box
            component="label"
            title="Ganti foto"
            sx={(theme) => {
              const w = warnaDesain(theme);
              return {
                position: 'absolute', right: -8, bottom: -4, display: 'grid', placeItems: 'center', width: 44, height: 44, boxSizing: 'border-box',
                border: `3px solid ${w.kertas}`, borderRadius: '50%', bgcolor: w.merek, color: '#fff', cursor: 'pointer',
                '&:focus-within': { outline: `2px solid ${w.merek}`, outlineOffset: 2 },
              };
            }}
          >
            <IconCamera size={18} aria-hidden />
            <Box
              component="input"
              type="file"
              accept="image/jpeg,image/png"
              aria-label="Ganti foto profil, JPG atau PNG maksimal 1 MB"
              onChange={(e) => { pilih(e.target.files?.[0]); e.target.value = ''; }}
              sx={{ position: 'absolute', inset: 0, width: '100%', opacity: 0, cursor: 'pointer' }}
            />
          </Box>
        )}
      </Box>
      <Typography component="h2" sx={{ mt: '16px', fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: 16, overflowWrap: 'anywhere' }}>{akun.nama_wali}</Typography>
      <Typography sx={(theme) => ({ mb: '10px', fontSize: 13, color: warnaDesain(theme).redup, overflowWrap: 'anywhere' })}>{akun.email}</Typography>
      <Box
        component="span"
        sx={(theme) => {
          const w = warnaDesain(theme);
          return { display: 'inline-flex', alignItems: 'center', gap: '5px', height: 24, px: '8px', borderRadius: '6px', fontWeight: 600, fontSize: 12, bgcolor: utama ? w.merek100 : w.kabut, color: utama ? w.merekTeks : w.teksKuat };
        }}
      >
        {utama && <IconShieldCheck size={14} aria-hidden />}
        {utama ? 'Wali utama' : 'Wali'}
      </Box>
      {galat && <Typography role="alert" sx={(theme) => ({ mt: '14px', fontSize: 12, color: warnaDesain(theme).galatTeks })}>{galat}</Typography>}
      {foto && (
        <Box role="status" sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px', mt: '14px' }}>
          <Typography sx={{ flex: '1 1 100%', fontSize: 13 }}>Foto baru belum disimpan.</Typography>
          <Button onClick={pakai} disabled={ubah.isPending} disableElevation sx={gayaTombol('utama')}>{ubah.isPending ? 'Menyimpan…' : 'Pakai foto'}</Button>
          <Button onClick={batal} disabled={ubah.isPending} sx={gayaTombol('polos')}>Batal</Button>
        </Box>
      )}
    </KartuWali>
  );
};
KartuIdentitas.propTypes = { akun: PropTypes.object.isRequired, utama: PropTypes.bool, onSelesai: PropTypes.func.isRequired };

const Baris = ({ ikon, label, nilai }) => {
  const Ikon = ikon;
  return (
    <Box sx={(theme) => ({ display: 'flex', alignItems: 'flex-start', gap: '14px', p: '12px 14px', borderRadius: '12px', bgcolor: warnaDesain(theme).kabut })}>
      <Box aria-hidden sx={(theme) => { const w = warnaDesain(theme); return { display: 'grid', placeItems: 'center', flexShrink: 0, width: 36, height: 36, borderRadius: '10px', bgcolor: w.merek100, color: w.merekTeks }; }}>
        <Ikon size={18} />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography component="dt" sx={(theme) => ({ fontSize: 12, color: warnaDesain(theme).redup })}>{label}</Typography>
        <Typography component="dd" sx={(theme) => ({ m: 0, fontSize: 14, fontWeight: nilai ? 600 : 400, overflowWrap: 'anywhere', color: nilai ? 'inherit' : theme.palette.mode === 'dark' ? 'warning.main' : STATUS_TEKS.terlambat })}>
          {nilai || 'Belum diisi'}
        </Typography>
      </Box>
    </Box>
  );
};
Baris.propTypes = { ikon: PropTypes.elementType.isRequired, label: PropTypes.string.isRequired, nilai: PropTypes.string };

/** Banner di atas halaman: terkunci (bukan wali utama) atau ada data kontak yang kosong. */
const Banner = ({ utama, kurang, sapa, onLengkapi }) => {
  if (utama && !kurang.length) return null;
  return (
    <Box
      sx={(theme) => {
        const w = warnaDesain(theme);
        const gelap = theme.palette.mode === 'dark';
        return {
          display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 16px', p: '10px 12px 10px 16px', borderRadius: '12px', fontSize: 13,
          bgcolor: utama && !gelap ? STATUS_LATAR.terlambat : w.merek50, color: utama && !gelap ? STATUS_TEKS.terlambat : w.teks,
        };
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px', minHeight: 44, flex: '1 1 260px' }}>
        {utama ? <IconAlertTriangle size={18} aria-hidden /> : <IconLock size={18} aria-hidden />}
        <span>
          {utama
            ? `Belum diisi: ${kurang.map((k) => LABEL[k].toLowerCase()).join(' dan ')}. Sekolah memakainya untuk menghubungi ${sapa}.`
            : 'Hanya wali utama yang dapat mengubah profil. Hubungi sekolah bila ada data yang perlu diperbaiki.'}
        </span>
      </Box>
      {utama && <Button onClick={() => onLengkapi(kurang[0])} disableElevation sx={gayaTombol('utama')}>Lengkapi</Button>}
    </Box>
  );
};
Banner.propTypes = { utama: PropTypes.bool, kurang: PropTypes.array.isRequired, sapa: PropTypes.string.isRequired, onLengkapi: PropTypes.func.isRequired };

const DaftarAnak = ({ daftar, kelas }) => (
  <KartuWali judul="Anak" subjudul={`${daftar.length} anak terhubung${ISI_DATA_ANAK_SIAP ? '. Pilih untuk membuka datanya' : ''}`} sx={KOTAK}>
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: '8px' }}>
      {daftar.map((r) => (
        <Box component="li" key={r.siswa_id}>
          <ButtonBase
            {...(ISI_DATA_ANAK_SIAP ? { component: Link, to: `${URL_DATA_ANAK}?anak=${r.siswa_id}` } : { disabled: true })}
            sx={(theme) => {
              const w = warnaDesain(theme);
              return {
                display: 'flex', justifyContent: 'flex-start', gap: '12px', width: '100%', minHeight: 64, p: '10px 14px', borderRadius: '12px',
                bgcolor: w.kabut, color: w.teks, textAlign: 'left', fontFamily: HURUF_ISI, '&:hover': { bgcolor: w.merek100, color: w.teks },
                '&.Mui-focusVisible': { outline: `2px solid ${w.merek}`, outlineOffset: 2 },
              };
            }}
          >
            <Box aria-hidden sx={bulat(40, 13)}>{inisial(r.nama_siswa)}</Box>
            <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
              <Box component="b" sx={{ display: 'block', fontSize: 14 }}>{r.nama_siswa}</Box>
              <Box component="small" sx={(theme) => ({ display: 'block', fontSize: 12, color: warnaDesain(theme).redup })}>
                {(r.tautan
                  ? [kelas.get(r.siswa_id), r.tautan.is_wali_utama ? 'Wali utama' : 'Wali', labelHubungan(r.tautan.hubungan)]
                  : [kelas.get(r.siswa_id), r.sekolah]
                ).filter(Boolean).join(' · ')}
              </Box>
            </Box>
            {ISI_DATA_ANAK_SIAP && <Box component="span" aria-hidden sx={(theme) => ({ display: 'flex', color: warnaDesain(theme).merekTeks })}><IconArrowRight size={18} /></Box>}
          </ButtonBase>
        </Box>
      ))}
    </Box>
  </KartuWali>
);
DaftarAnak.propTypes = { daftar: PropTypes.array.isRequired, kelas: PropTypes.instanceOf(Map).isRequired };

const ProfilWali = () => {
  const { status, pesan } = useSesiMobile();
  const q = useAkunWali();
  const qAnak = useNamaAnakBeranda();
  const qStatus = useStatusBeranda();
  // null: tampilan baca; selain itu nama isian yang difokuskan saat formulir dibuka.
  const [ubah, setUbah] = useState(null);
  const [toast, setToast] = useState('');

  return (
    <PageContainer title="Profil · Orang Tua / Wali" description="Profil orang tua / wali">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: { xs: '24px', sm: '32px' }, fontFamily: HURUF_ISI }}>
        <JudulHalaman judul="Profil saya" sub="Data diri yang tercatat di sekolah" />
        {status !== 'aktif' ? (
          <KartuSesiPantau sesi={status} pesan={pesan} />
        ) : (
          <KeadaanPantau query={q} kosong={(d) => !d?.data?.length} pesanKosong="Profil belum tersedia." bingkai tinggi={320}>
            {(d) => {
              const akun = d.data[0];
              const utama = d.data.some((r) => r.is_wali_utama);
              const sapa = sapaan(d);
              const kelas = new Map(susunAnak(qAnak.data, qStatus.data).map((a) => [a.id, a.kelas]));
              // Menulis ke anak lain memerlukan server yang menerbitkan pilih anak.
              const lain = adaPilihAnak(qAnak.data) ? d.data.slice(1).filter((r) => r.is_wali_utama) : [];
              const selesai = (m) => { setUbah(null); setToast(m); };
              return (
                <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '20px' }}>
                  <Banner utama={utama} kurang={ubah === null ? belumDiisi(akun) : []} sapa={sapa} onLengkapi={setUbah} />
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: '20px', [LEBAR]: { display: 'grid', gridTemplateColumns: 'minmax(0, 360px) minmax(0, 1fr)', alignItems: 'start' } }}>
                    <Box sx={{ display: 'contents', [LEBAR]: { display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 } }}>
                      <Box sx={{ order: 1 }}><KartuIdentitas akun={akun} utama={utama} onSelesai={setToast} /></Box>
                      <Box sx={{ order: 3 }}><DaftarAnak daftar={gabungAnak(qAnak.data?.data, d.data)} kelas={kelas} /></Box>
                    </Box>
                    <Box sx={{ display: 'contents', [LEBAR]: { display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 } }}>
                      <Box sx={{ order: 2 }}>
                        <KartuWali
                          judul={ubah !== null ? 'Ubah data diri' : 'Data diri'}
                          aksi={ubah === null && utama ? (
                            <Button onClick={() => setUbah('nama_wali')} startIcon={<IconPencil size={16} />} sx={gayaTombol('lunak')}>Ubah data</Button>
                          ) : null}
                          sx={KOTAK}
                        >
                          {ubah !== null && utama ? (
                            <FormDiri
                              akun={akun}
                              daftar={d.data}
                              salinKe={lain.length ? panggilanAnak(lain.map((r) => r.nama_siswa)).join(' dan ') : undefined}
                              sapa={sapa}
                              fokus={ubah}
                              onSelesai={selesai}
                              onBatal={() => setUbah(null)}
                            />
                          ) : (
                            <Box component="dl" sx={{ m: 0, display: 'grid', gap: '8px' }}>
                              {ISIAN.map((k) => <Baris key={k} ikon={IKON[k]} label={LABEL[k]} nilai={k === 'hubungan' ? labelHubungan(akun[k]) : akun[k]} />)}
                              <Baris ikon={IconMail} label="Email" nilai={akun.email} />
                            </Box>
                          )}
                        </KartuWali>
                      </Box>
                      <Box sx={{ order: 4 }}><KeamananAkun onSukses={setToast} /></Box>
                    </Box>
                  </Box>
                </Box>
              );
            }}
          </KeadaanPantau>
        )}
      </Box>
      <Snackbar open={Boolean(toast)} autoHideDuration={5000} onClose={() => setToast('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} sx={{ bottom: { xs: 96, lg: 24 } }}>
        <Alert severity="info" icon={false} onClose={() => setToast('')} sx={{ borderRadius: '12px', fontSize: 14, fontWeight: 600 }}>{toast}</Alert>
      </Snackbar>
    </PageContainer>
  );
};

export default ProfilWali;
