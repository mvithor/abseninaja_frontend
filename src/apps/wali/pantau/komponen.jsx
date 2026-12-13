import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { Alert, Box, Button, ButtonBase, CircularProgress, Skeleton, TextField, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { IconArrowLeft, IconLock } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import AvatarInisial from 'src/components/dashboard-guru-bk/AvatarInisial';
import { lavender, permukaanDasborRingan, RADIUS_DASBOR, UNGU_TUA } from 'src/components/glass/gayaDasbor';
import { masukBertahap } from 'src/components/glass/glassGaya';
import { jenisGalatMobile, PESAN_KEADAAN, pesanMobile, responsTanpaAnak } from 'src/components/wali-mobile/mobileConfig';
import { masukMobile } from 'src/components/wali-mobile/apiMobile';
import { warnaNada } from './warna';

// Komponen bersama halaman pemantauan orang tua. Permukaan tanpa blur (performa ponsel), sudut 28px, sama
// dengan Beranda dan isian data.

/** Kartu permukaan portal wali. */
export const KartuWali = ({ judul, subjudul, aksi, children, sx, tunda = 0, component = 'section' }) => (
  <Box component={component} sx={[(theme) => ({ ...permukaanDasborRingan(theme), borderRadius: RADIUS_DASBOR, p: { xs: 2.25, sm: 2.75 }, minWidth: 0, ...masukBertahap(tunda) }), ...(Array.isArray(sx) ? sx : [sx])]}>
    {(judul || aksi) && (
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 2 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {judul && (
            <Typography component="h2" sx={{ fontWeight: 600, fontSize: { xs: 18, sm: 20 }, lineHeight: 1.3, letterSpacing: '-0.01em' }}>
              {judul}
            </Typography>
          )}
          {subjudul && <Typography sx={{ fontSize: 14, color: 'text.secondary', mt: 0.25 }}>{subjudul}</Typography>}
        </Box>
        {aksi}
      </Box>
    )}
    {children}
  </Box>
);

KartuWali.propTypes = { judul: PropTypes.node, subjudul: PropTypes.node, aksi: PropTypes.node, children: PropTypes.node, sx: PropTypes.oneOfType([PropTypes.object, PropTypes.func, PropTypes.array]), tunda: PropTypes.number, component: PropTypes.string };


/** Pil status berwarna (teks selalu ada, warna hanya penguat). */
export const ChipStatus = ({ nada = 'netral', children, besar = false, ikon }) => {
  const [fg, bg] = warnaNada(nada);
  const Ikon = ikon;
  return (
    <Box
      component="span"
      sx={(theme) => ({
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.5,
        px: besar ? 1.5 : 1.1,
        py: besar ? 0.6 : 0.3,
        borderRadius: '999px',
        fontSize: besar ? 14 : 12.5,
        fontWeight: 700,
        lineHeight: 1.3,
        whiteSpace: 'nowrap',
        color: theme.palette.mode === 'dark' ? alpha('#fff', 0.92) : fg,
        bgcolor: theme.palette.mode === 'dark' ? alpha(fg, 0.38) : bg,
      })}
    >
      {Ikon && <Ikon size={besar ? 16 : 14} aria-hidden />}
      {children}
    </Box>
  );
};

ChipStatus.propTypes = { nada: PropTypes.string, children: PropTypes.node, besar: PropTypes.bool, ikon: PropTypes.elementType };

/** Judul halaman + tombol kembali opsional. */
export const JudulHalaman = ({ judul, sub, kembali, aksi }) => {
  const navigate = useNavigate();
  return (
    <Box sx={{ ...masukBertahap(0) }}>
      {kembali && (
        <Button
          onClick={() => (typeof kembali === 'string' ? navigate(kembali) : navigate(-1))}
          startIcon={<IconArrowLeft size={20} />}
          sx={(theme) => ({ mb: 1.5, minHeight: 44, px: 2, borderRadius: '999px', fontWeight: 600, color: 'text.primary', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : '#fff', '&:hover': { color: 'text.primary', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.14)' : '#fff' } })}
        >
          Kembali
        </Button>
      )}
      <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 2, flexWrap: 'wrap' }}>
        <Box sx={{ flex: 1, minWidth: 220 }}>
          <Typography component="h1" sx={{ fontWeight: 600, fontSize: { xs: 24, lg: 30 }, lineHeight: 1.25, letterSpacing: '-0.02em' }}>
            {judul}
          </Typography>
          {sub && <Typography sx={{ fontSize: 15, color: 'text.secondary', mt: 0.5 }}>{sub}</Typography>}
        </Box>
        {aksi}
      </Box>
    </Box>
  );
};

JudulHalaman.propTypes = { judul: PropTypes.node.isRequired, sub: PropTypes.node, kembali: PropTypes.oneOfType([PropTypes.bool, PropTypes.string]), aksi: PropTypes.node };

/** Pemilih anak berbentuk pil (dipakai bila wali punya lebih dari satu anak). */
export const PilihAnak = ({ daftar, terpilih, onPilih }) => (
  <Box
    role="radiogroup"
    aria-label="Pilih anak"
    sx={(theme) => ({ ...permukaanDasborRingan(theme), display: 'flex', justifySelf: 'start', width: 'fit-content', maxWidth: '100%', gap: 0.5, p: 0.75, borderRadius: '999px', overflowX: 'auto', '&::-webkit-scrollbar': { display: 'none' } })}
  >
    {daftar.map((a) => {
      const aktif = a.id === terpilih;
      return (
        <ButtonBase
          key={a.id}
          role="radio"
          aria-checked={aktif}
          onClick={() => onPilih(a.id)}
          sx={(theme) => ({
            flex: '0 0 auto',
            gap: 1.25,
            minHeight: 52,
            pl: 0.75,
            pr: 2,
            borderRadius: '999px',
            justifyContent: 'flex-start',
            bgcolor: aktif ? (theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.14)' : '#fff') : 'transparent',
            boxShadow: aktif && theme.palette.mode !== 'dark' ? '0 4px 14px rgba(76,84,180,0.16)' : 'none',
            color: aktif ? 'text.primary' : 'text.secondary',
            '&.Mui-focusVisible': { outline: `3px solid ${theme.palette.primary.light}`, outlineOffset: 2 },
          })}
        >
          <AvatarInisial nama={a.nama} />
          <Box sx={{ textAlign: 'left' }}>
            <Typography sx={{ fontWeight: aktif ? 700 : 600, fontSize: 15, lineHeight: 1.25, color: 'inherit' }}>{a.nama.split(' ')[0]}</Typography>
            {a.sub && <Typography sx={{ fontSize: 13, lineHeight: 1.25, color: 'inherit', opacity: 0.85 }}>{a.sub}</Typography>}
          </Box>
        </ButtonBase>
      );
    })}
  </Box>
);

PilihAnak.propTypes = { daftar: PropTypes.array.isRequired, terpilih: PropTypes.string, onPilih: PropTypes.func.isRequired };

/** Catatan untuk endpoint "anak pertama saja" (PRD §6.2) bila wali punya lebih dari satu anak. */
export const CatatanAnakPertama = ({ nama, jumlahAnak }) =>
  jumlahAnak > 1 && nama ? (
    <Alert severity="info" variant="outlined" sx={{ borderRadius: '16px', bgcolor: 'background.paper' }}>
      Halaman ini menampilkan data <b>{nama}</b>. Data anak lain belum dapat ditampilkan di halaman ini.
    </Alert>
  ) : null;

CatatanAnakPertama.propTypes = { nama: PropTypes.string, jumlahAnak: PropTypes.number };

/**
 * Kartu ketika pemantauan belum aktif: sedang disiapkan, ditolak atau gagal saat login, atau sesinya belum ada. Aktivasi ulang
 * cukup dengan kata sandi akun web yang sedang masuk, tanpa keluar; kata sandinya tidak disimpan.
 */
export const KartuSesiPantau = ({ sesi, pesan }) => {
  const email = useSelector((state) => state.user?.email);
  const [sandi, setSandi] = useState('');
  const gagal = sesi === 'gagal';

  if (sesi === 'menyiapkan') {
    return (
      <KartuWali>
        <Box role="status" sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
          <CircularProgress size={28} />
          <Box>
            <Typography sx={{ fontWeight: 700, fontSize: 17 }}>Menyiapkan pemantauan anak</Typography>
            <Typography sx={{ fontSize: 15, color: 'text.secondary', mt: 0.5 }}>Kehadiran, jadwal, dan tugas akan tampil sebentar lagi.</Typography>
          </Box>
        </Box>
      </KartuWali>
    );
  }

  const aktifkan = (e) => {
    e.preventDefault();
    if (!sandi) return;
    void masukMobile({ email, password: sandi });
    setSandi('');
  };

  return (
    <KartuWali>
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
        <Box aria-hidden sx={(theme) => ({ width: 48, height: 48, flexShrink: 0, borderRadius: '16px', display: 'grid', placeItems: 'center', color: UNGU_TUA, bgcolor: lavender(theme.palette.mode, true) })}>
          <IconLock size={24} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 17 }}>{gagal ? 'Pemantauan anak belum aktif' : 'Aktifkan pemantauan anak'}</Typography>
          {gagal ? (
            <Alert severity="warning" sx={{ mt: 1, borderRadius: '16px' }}>
              {pesan || 'Akun ini belum dapat memakai fitur pemantauan. Silakan hubungi pihak sekolah.'}
            </Alert>
          ) : (
            <Typography sx={{ fontSize: 15, color: 'text.secondary', mt: 0.5 }}>
              Kehadiran, jadwal, tugas, dan nilai anak memerlukan sesi tersendiri.
            </Typography>
          )}
          <Box component="form" noValidate onSubmit={aktifkan} sx={{ mt: 2, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
            <TextField
              type="password"
              label="Kata sandi akun"
              name="password"
              autoComplete="current-password"
              value={sandi}
              onChange={(e) => setSandi(e.target.value)}
              sx={{ flex: '1 1 220px', '& .MuiOutlinedInput-root': { borderRadius: '16px', bgcolor: 'background.paper' } }}
            />
            <Button type="submit" variant="contained" disableElevation disabled={!sandi} sx={{ minHeight: 52, borderRadius: '999px', px: 3, fontWeight: 700 }}>
              {gagal ? 'Coba lagi' : 'Aktifkan'}
            </Button>
          </Box>
        </Box>
      </Box>
    </KartuWali>
  );
};

KartuSesiPantau.propTypes = { sesi: PropTypes.string, pesan: PropTypes.string };

/** Pesan keadaan kosong yang netral (bukan galat). */
export const Kosong = ({ children, ikon }) => {
  const Ikon = ikon;
  return (
    <Box sx={{ textAlign: 'center', py: 4, px: 2, color: 'text.secondary' }}>
      {Ikon && (
        <Box aria-hidden sx={(theme) => ({ width: 56, height: 56, mx: 'auto', mb: 1.5, borderRadius: '18px', display: 'grid', placeItems: 'center', color: UNGU_TUA, bgcolor: lavender(theme.palette.mode, true) })}>
          <Ikon size={26} />
        </Box>
      )}
      <Typography sx={{ fontSize: 15, maxWidth: 420, mx: 'auto' }}>{children}</Typography>
    </Box>
  );
};

Kosong.propTypes = { children: PropTypes.node, ikon: PropTypes.elementType };

/**
 * Empat keadaan wajib (PRD §5.2): memuat, galat, kosong, berisi. `children` berupa fungsi (data) => node.
 * `kosong(data)` mengembalikan true bila data kosong; pesan kosong di `pesanKosong`.
 */
export const KeadaanPantau = ({ query, children, kosong, pesanKosong, ikonKosong, tinggi = 160, bingkai = false, judul }) => {
  const bungkus = (isi) => (bingkai ? <KartuWali judul={judul}>{isi}</KartuWali> : isi);
  if (query.sesi && query.sesi !== 'aktif') return <KartuSesiPantau sesi={query.sesi} pesan={query.pesanSesi} />;
  if (query.isPending) return bungkus(<Skeleton variant="rounded" height={tinggi} sx={{ borderRadius: '20px' }} />);
  if (query.isError) {
    const jenis = jenisGalatMobile(query.error);
    if (jenis === 'tanpa-sesi') return <KartuSesiPantau sesi="kosong" />;
    if (PESAN_KEADAAN[jenis]) return bungkus(<Kosong ikon={ikonKosong}>{PESAN_KEADAAN[jenis]}</Kosong>);
    return bungkus(
      <Alert severity="error" sx={{ borderRadius: '16px' }} action={<Button color="inherit" onClick={() => query.refetch()}>Coba lagi</Button>}>
        {pesanMobile(query.error, 'Data gagal dimuat.')}
      </Alert>,
    );
  }
  const data = query.data;
  if (responsTanpaAnak(data)) return bungkus(<Kosong ikon={ikonKosong}>{PESAN_KEADAAN['tanpa-anak']}</Kosong>);
  if (kosong?.(data)) return bungkus(<Kosong ikon={ikonKosong}>{pesanKosong}</Kosong>);
  return children(data);
};

KeadaanPantau.propTypes = {
  query: PropTypes.object.isRequired,
  children: PropTypes.func.isRequired,
  kosong: PropTypes.func,
  pesanKosong: PropTypes.node,
  ikonKosong: PropTypes.elementType,
  tinggi: PropTypes.number,
  bingkai: PropTypes.bool,
  judul: PropTypes.node,
};

/** Kotak angka kecil (rekap). */
export const KotakAngka = ({ label, nilai, nada = 'netral', sub }) => {
  const [fg, bg] = warnaNada(nada);
  return (
    <Box sx={(theme) => ({ p: 1.75, borderRadius: '20px', bgcolor: theme.palette.mode === 'dark' ? alpha(fg, 0.22) : bg, minWidth: 0 })}>
      <Typography sx={(theme) => ({ fontSize: 13, fontWeight: 600, color: theme.palette.mode === 'dark' ? alpha('#fff', 0.85) : fg })}>{label}</Typography>
      <Typography sx={{ fontSize: 28, fontWeight: 700, lineHeight: 1.15, mt: 0.25, fontVariantNumeric: 'tabular-nums' }}>{nilai}</Typography>
      {sub && <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>{sub}</Typography>}
    </Box>
  );
};

KotakAngka.propTypes = { label: PropTypes.node, nilai: PropTypes.node, nada: PropTypes.string, sub: PropTypes.node };

/** Tab berbentuk pil (pilihan tunggal). */
export const TabPil = ({ opsi, nilai, onUbah, label }) => (
  <Box role="tablist" aria-label={label} sx={(theme) => ({ ...permukaanDasborRingan(theme), display: 'inline-flex', justifySelf: 'start', width: 'fit-content', maxWidth: '100%', gap: 0.5, p: 0.5, borderRadius: '999px', overflowX: 'auto', '&::-webkit-scrollbar': { display: 'none' } })}>
    {opsi.map((o) => {
      const aktif = o.nilai === nilai;
      return (
        <ButtonBase
          key={o.nilai}
          role="tab"
          aria-selected={aktif}
          onClick={() => onUbah(o.nilai)}
          sx={(theme) => ({
            flex: '0 0 auto',
            minHeight: 42,
            px: 2,
            gap: 0.75,
            borderRadius: '999px',
            fontSize: 14.5,
            fontWeight: aktif ? 700 : 600,
            color: aktif ? '#fff' : 'text.secondary',
            background: aktif ? `linear-gradient(135deg, #7C7AF5, ${UNGU_TUA})` : 'transparent',
            boxShadow: aktif ? '0 6px 14px rgba(94,92,230,0.28)' : 'none',
            '&.Mui-focusVisible': { outline: `3px solid ${theme.palette.primary.light}`, outlineOffset: 2 },
          })}
        >
          {o.label}
          {o.lencana ? (
            <Box component="span" sx={{ minWidth: 20, height: 20, px: 0.5, borderRadius: '999px', display: 'inline-grid', placeItems: 'center', fontSize: 12, fontWeight: 700, bgcolor: aktif ? 'rgba(255,255,255,0.28)' : '#E03131', color: '#fff' }}>
              {o.lencana > 99 ? '99+' : o.lencana}
            </Box>
          ) : null}
        </ButtonBase>
      );
    })}
  </Box>
);

TabPil.propTypes = { opsi: PropTypes.array.isRequired, nilai: PropTypes.any, onUbah: PropTypes.func.isRequired, label: PropTypes.string };
