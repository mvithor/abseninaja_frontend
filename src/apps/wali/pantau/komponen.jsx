import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { Alert, Box, Button, ButtonBase, CircularProgress, Skeleton, TextField, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { IconAlertTriangle, IconArrowLeft, IconInfoCircle, IconLock, IconRefresh } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { jenisGalatMobile, PESAN_KEADAAN, pesanMobile, responsTanpaAnak } from 'src/components/wali-mobile/mobileConfig';
import { masukMobile } from 'src/components/wali-mobile/apiMobile';
import { HURUF_ISI, HURUF_JUDUL, warnaDesain, warnaNada } from './warna';

// Komponen bersama halaman pemantauan orang tua, mengikuti rancangan (ortu.html): permukaan solid bergaris, sudut
// 12px, judul Poppins, isi Open Sans, tanpa bayangan dan tanpa animasi masuk.

const cincinFokus = (w) => ({ '&.Mui-focusVisible': { outline: `2px solid ${w.merek}`, outlineOffset: 2 } });

/** Kartu permukaan portal wali. `tunda` diterima demi pemakai lama; rancangan tidak memakai animasi masuk. */
export const KartuWali = ({ judul, subjudul, aksi, children, sx, component = 'section' }) => (
  <Box
    component={component}
    sx={[
      (theme) => {
        const w = warnaDesain(theme);
        return {
          bgcolor: w.kertas, border: `1px solid ${w.garis}`, borderRadius: '12px', p: { xs: '22px 18px', sm: '28px 32px' },
          minWidth: 0, fontFamily: HURUF_ISI,
        };
      },
      ...(Array.isArray(sx) ? sx : [sx]),
    ]}
  >
    {(judul || aksi) && (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px', mb: { xs: '16px', sm: '20px' }, '&:last-child': { mb: 0 } }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {judul && (
            <Typography component="h2" sx={{ fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: { xs: 16, sm: 18 }, lineHeight: 1.4 }}>
              {judul}
            </Typography>
          )}
          {subjudul && <Typography sx={(theme) => ({ fontSize: 14, color: warnaDesain(theme).redup, mt: '4px' })}>{subjudul}</Typography>}
        </Box>
        {aksi}
      </Box>
    )}
    {children}
  </Box>
);

KartuWali.propTypes = { judul: PropTypes.node, subjudul: PropTypes.node, aksi: PropTypes.node, children: PropTypes.node, sx: PropTypes.oneOfType([PropTypes.object, PropTypes.func, PropTypes.array]), tunda: PropTypes.number, component: PropTypes.string };


/** Tag status (teks selalu ada, warna hanya penguat). */
export const ChipStatus = ({ nada = 'netral', children, besar = false, ikon }) => {
  const [fg, bg] = warnaNada(nada);
  const Ikon = ikon;
  return (
    <Box
      component="span"
      sx={(theme) => ({
        display: 'inline-flex',
        alignItems: 'center',
        gap: besar ? '8px' : '5px',
        px: besar ? '12px' : '8px',
        minHeight: besar ? 36 : 24,
        borderRadius: besar ? '8px' : '6px',
        fontFamily: HURUF_ISI,
        fontSize: besar ? 13 : 12,
        fontWeight: 600,
        lineHeight: 1,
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
    <Box sx={{ fontFamily: HURUF_ISI, minWidth: 0 }}>
      {kembali && (
        <ButtonBase
          onClick={() => (typeof kembali === 'string' ? navigate(kembali) : navigate(-1))}
          sx={(theme) => {
            const w = warnaDesain(theme);
            return {
              mb: '12px', minHeight: 44, gap: '8px', pl: '12px', pr: '16px', borderRadius: '12px', bgcolor: w.kabut, color: w.teks,
              fontFamily: HURUF_ISI, fontWeight: 600, fontSize: 14, '&:hover': { bgcolor: w.merek100 }, ...cincinFokus(w),
            };
          }}
        >
          <IconArrowLeft size={18} aria-hidden />
          Kembali
        </ButtonBase>
      )}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'flex-end' }, justifyContent: 'space-between', flexWrap: 'wrap', gap: { xs: '14px', sm: '16px' } }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography component="h1" sx={{ fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: { xs: 20, sm: 26 }, lineHeight: { xs: 1.3, sm: 1.25 }, overflowWrap: 'anywhere' }}>
            {judul}
          </Typography>
          {sub && <Typography sx={(theme) => ({ fontSize: { xs: 14, sm: 15 }, color: warnaDesain(theme).redup, mt: '6px' })}>{sub}</Typography>}
        </Box>
        {aksi && <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px', '& > *': { flex: { xs: '1 1 auto', sm: '0 0 auto' } } }}>{aksi}</Box>}
      </Box>
    </Box>
  );
};

JudulHalaman.propTypes = { judul: PropTypes.node.isRequired, sub: PropTypes.node, kembali: PropTypes.oneOfType([PropTypes.bool, PropTypes.string]), aksi: PropTypes.node };

/** Pemilih anak bersegmen (dipakai bila wali punya lebih dari satu anak). */
export const PilihAnak = ({ daftar, terpilih, onPilih }) => (
  <Box
    role="radiogroup"
    aria-label="Pilih anak"
    sx={(theme) => ({
      display: 'flex', justifySelf: 'start', alignSelf: 'flex-start', width: { xs: '100%', sm: 'fit-content' }, maxWidth: '100%',
      gap: '4px', p: '4px', borderRadius: '12px', bgcolor: warnaDesain(theme).kabut, overflowX: 'auto', '&::-webkit-scrollbar': { display: 'none' },
    })}
  >
    {daftar.map((a) => {
      const aktif = a.id === terpilih;
      return (
        <ButtonBase
          key={a.id}
          role="radio"
          aria-checked={aktif}
          onClick={() => onPilih(a.id)}
          sx={(theme) => {
            const w = warnaDesain(theme);
            return {
              flex: { xs: '1 1 0', sm: '0 0 auto' }, minWidth: { xs: 112, sm: 0 }, justifyContent: 'flex-start', textAlign: 'left',
              minHeight: 48, gap: { xs: '8px', sm: '10px' }, p: { xs: '4px 10px 4px 6px', sm: '4px 16px 4px 8px' }, borderRadius: '8px',
              fontFamily: HURUF_ISI, color: aktif ? w.merekTeks : w.teksKuat, bgcolor: aktif ? w.kertas : 'transparent',
              boxShadow: aktif ? `0 0 0 1px ${w.garis}` : 'none', '&:hover': { bgcolor: aktif ? w.kertas : w.merek50 }, ...cincinFokus(w),
            };
          }}
        >
          <Box
            component="span"
            aria-hidden
            sx={(theme) => {
              const w = warnaDesain(theme);
              return { width: 32, height: 32, flexShrink: 0, borderRadius: '50%', display: 'grid', placeItems: 'center', fontWeight: 600, fontSize: 12, bgcolor: w.merek100, color: w.merekTeks };
            }}
          >
            {inisial(a.nama)}
          </Box>
          <Box component="span" sx={{ minWidth: 0 }}>
            <Typography component="span" noWrap sx={{ display: 'block', fontWeight: 600, fontSize: 14, lineHeight: 1.2, color: 'inherit' }}>{a.label || a.nama.split(' ')[0]}</Typography>
            {a.sub && <Typography component="span" noWrap sx={(theme) => ({ display: 'block', mt: '2px', fontSize: 12, lineHeight: 1.2, color: warnaDesain(theme).redup })}>{a.sub}</Typography>}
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
    <Alert
      severity="info"
      icon={<IconInfoCircle size={20} aria-hidden />}
      sx={(theme) => {
        const w = warnaDesain(theme);
        return { border: 0, borderRadius: '12px', bgcolor: w.merek50, color: w.teks, fontFamily: HURUF_ISI, fontSize: 14, alignItems: 'center', '& .MuiAlert-icon': { color: w.merek } };
      }}
    >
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
        <Box role="status" sx={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
          <CircularProgress size={28} />
          <Box>
            <Typography sx={{ fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: 16 }}>Menyiapkan pemantauan anak</Typography>
            <Typography sx={(theme) => ({ fontSize: 14, color: warnaDesain(theme).redup, mt: '4px' })}>Kehadiran, jadwal, dan tugas akan tampil sebentar lagi.</Typography>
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
      <Box sx={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
        <Box
          aria-hidden
          sx={(theme) => {
            const w = warnaDesain(theme);
            return { width: 44, height: 44, flexShrink: 0, borderRadius: '12px', display: 'grid', placeItems: 'center', color: w.merek, bgcolor: w.merek50 };
          }}
        >
          <IconLock size={22} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: 16 }}>{gagal ? 'Pemantauan anak belum aktif' : 'Aktifkan pemantauan anak'}</Typography>
          {gagal ? (
            <Alert severity="warning" sx={{ mt: '8px', borderRadius: '12px' }}>
              {pesan || 'Akun ini belum dapat memakai fitur pemantauan. Silakan hubungi pihak sekolah.'}
            </Alert>
          ) : (
            <Typography sx={(theme) => ({ fontSize: 14, color: warnaDesain(theme).redup, mt: '4px' })}>
              Kehadiran, jadwal, tugas, dan nilai anak memerlukan sesi tersendiri.
            </Typography>
          )}
          <Box component="form" noValidate onSubmit={aktifkan} sx={{ mt: '16px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
            <TextField
              type="password"
              label="Kata sandi akun"
              name="password"
              autoComplete="current-password"
              value={sandi}
              onChange={(e) => setSandi(e.target.value)}
              sx={{ flex: '1 1 220px', '& .MuiOutlinedInput-root': { borderRadius: '12px' } }}
            />
            <Button type="submit" variant="contained" disableElevation disabled={!sandi} sx={{ minHeight: 48, borderRadius: '12px', px: '20px', fontWeight: 600 }}>
              {gagal ? 'Coba lagi' : 'Aktifkan'}
            </Button>
          </Box>
        </Box>
      </Box>
    </KartuWali>
  );
};

KartuSesiPantau.propTypes = { sesi: PropTypes.string, pesan: PropTypes.string };

/** Pesan keadaan kosong yang netral (bukan galat). `judul` opsional menjadi baris tebal di atas penjelasan. */
export const Kosong = ({ children, ikon, judul }) => {
  const Ikon = ikon;
  return (
    <Box sx={(theme) => ({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', p: '20px 8px 12px', textAlign: 'center', fontFamily: HURUF_ISI, color: warnaDesain(theme).redup })}>
      {Ikon && (
        <Box
          aria-hidden
          sx={(theme) => {
            const w = warnaDesain(theme);
            return { width: 44, height: 44, mb: '2px', borderRadius: '12px', display: 'grid', placeItems: 'center', color: w.merek, bgcolor: w.merek50 };
          }}
        >
          <Ikon size={22} />
        </Box>
      )}
      {judul && <Typography component="b" sx={(theme) => ({ fontSize: 14, fontWeight: 600, color: warnaDesain(theme).teks })}>{judul}</Typography>}
      <Typography sx={{ fontSize: 14, maxWidth: 420 }}>{children}</Typography>
    </Box>
  );
};

Kosong.propTypes = { children: PropTypes.node, ikon: PropTypes.elementType, judul: PropTypes.node };

// Rangka memuat rancangan: judul pendek, blok besar, lalu baris-baris.
const Rangka = ({ tinggi }) => {
  const gaya = (theme) => ({ borderRadius: '8px', bgcolor: warnaDesain(theme).kabut, transform: 'none' });
  return (
    <Box role="status" aria-label="Memuat data" sx={{ display: 'flex', flexDirection: 'column', gap: '14px', minHeight: tinggi }}>
      <Skeleton animation="wave" variant="rounded" width="40%" height={24} sx={gaya} />
      <Skeleton animation="wave" variant="rounded" height={64} sx={[gaya, { flex: 1 }]} />
      <Skeleton animation="wave" variant="rounded" width="70%" height={18} sx={gaya} />
      <Skeleton animation="wave" variant="rounded" width="55%" height={18} sx={gaya} />
    </Box>
  );
};

Rangka.propTypes = { tinggi: PropTypes.number };

// Galat muat rancangan: panel merah muda berikon dengan tombol coba lagi.
const Galat = ({ pesan, onUlang }) => (
  <Box
    role="alert"
    sx={(theme) => {
      const w = warnaDesain(theme);
      return { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '16px', p: '20px 24px', borderRadius: '12px', bgcolor: w.galatLatar, color: w.teks, fontFamily: HURUF_ISI };
    }}
  >
    <Box aria-hidden component="span" sx={(theme) => ({ display: 'flex', color: warnaDesain(theme).galatTeks })}>
      <IconAlertTriangle size={24} />
    </Box>
    <Box sx={{ flex: '1 1 240px', minWidth: 0 }}>
      <Typography sx={{ fontWeight: 600, fontSize: 14 }}>Data belum bisa dimuat</Typography>
      <Typography sx={{ fontSize: 14 }}>{pesan}</Typography>
    </Box>
    <Button
      onClick={onUlang}
      startIcon={<IconRefresh size={16} />}
      sx={(theme) => {
        const w = warnaDesain(theme);
        return { minHeight: 44, px: '16px', borderRadius: '12px', border: `1px solid ${w.garis}`, bgcolor: w.kertas, color: w.teks, fontWeight: 600, fontSize: 13, '&:hover': { bgcolor: w.kabut, color: w.teks } };
      }}
    >
      Coba lagi
    </Button>
  </Box>
);

Galat.propTypes = { pesan: PropTypes.node, onUlang: PropTypes.func };

/**
 * Empat keadaan wajib (PRD §5.2): memuat, galat, kosong, berisi. `children` berupa fungsi (data) => node.
 * `kosong(data)` mengembalikan true bila data kosong; pesan kosong di `pesanKosong`.
 */
export const KeadaanPantau = ({ query, children, kosong, pesanKosong, judulKosong, ikonKosong, tinggi = 160, bingkai = false, judul }) => {
  const bungkus = (isi) => (bingkai ? <KartuWali judul={judul}>{isi}</KartuWali> : isi);
  if (query.sesi && query.sesi !== 'aktif') return <KartuSesiPantau sesi={query.sesi} pesan={query.pesanSesi} />;
  if (query.isPending) return bungkus(<Rangka tinggi={tinggi} />);
  if (query.isError) {
    const jenis = jenisGalatMobile(query.error);
    if (jenis === 'tanpa-sesi') return <KartuSesiPantau sesi="kosong" />;
    if (PESAN_KEADAAN[jenis]) return bungkus(<Kosong ikon={ikonKosong}>{PESAN_KEADAAN[jenis]}</Kosong>);
    return <Galat pesan={pesanMobile(query.error, 'Data gagal dimuat.')} onUlang={() => query.refetch()} />;
  }
  const data = query.data;
  if (responsTanpaAnak(data)) return bungkus(<Kosong ikon={ikonKosong}>{PESAN_KEADAAN['tanpa-anak']}</Kosong>);
  if (kosong?.(data)) return bungkus(<Kosong ikon={ikonKosong} judul={judulKosong}>{pesanKosong}</Kosong>);
  return children(data);
};

KeadaanPantau.propTypes = {
  query: PropTypes.object.isRequired,
  children: PropTypes.func.isRequired,
  kosong: PropTypes.func,
  pesanKosong: PropTypes.node,
  judulKosong: PropTypes.node,
  ikonKosong: PropTypes.elementType,
  tinggi: PropTypes.number,
  bingkai: PropTypes.bool,
  judul: PropTypes.node,
};

/** Kotak angka kecil (rekap). */
export const KotakAngka = ({ label, nilai, nada = 'netral', sub }) => {
  const [fg, bg] = warnaNada(nada);
  return (
    <Box sx={(theme) => ({ p: '16px 18px', borderRadius: '12px', bgcolor: theme.palette.mode === 'dark' ? alpha(fg, 0.22) : bg, minWidth: 0, fontFamily: HURUF_ISI })}>
      <Typography sx={(theme) => ({ fontSize: 13, fontWeight: 600, color: theme.palette.mode === 'dark' ? alpha('#fff', 0.85) : nada === 'netral' ? warnaDesain(theme).redup : fg })}>{label}</Typography>
      <Typography sx={{ fontFamily: HURUF_JUDUL, fontSize: { xs: 22, sm: 28 }, fontWeight: 600, lineHeight: 1.15, mt: '4px', fontVariantNumeric: 'tabular-nums' }}>{nilai}</Typography>
      {sub && <Typography sx={(theme) => ({ fontSize: 13, mt: '2px', color: warnaDesain(theme).redup })}>{sub}</Typography>}
    </Box>
  );
};

KotakAngka.propTypes = { label: PropTypes.node, nilai: PropTypes.node, nada: PropTypes.string, sub: PropTypes.node };

/** Tab bersegmen (pilihan tunggal). Opsi boleh membawa `lencana` (angka) dan `peringatan` (angka diberi warna galat). */
export const TabPil = ({ opsi, nilai, onUbah, label }) => (
  <Box
    role="tablist"
    aria-label={label}
    sx={(theme) => ({
      display: 'flex', justifySelf: 'start', width: { xs: '100%', sm: 'fit-content' }, maxWidth: '100%', gap: { xs: '8px', sm: '4px' },
      p: { xs: '2px', sm: '4px' }, borderRadius: '12px', bgcolor: { xs: 'transparent', sm: warnaDesain(theme).kabut },
      overflowX: 'auto', '&::-webkit-scrollbar': { display: 'none' },
    })}
  >
    {opsi.map((o) => {
      const aktif = o.nilai === nilai;
      return (
        <ButtonBase
          key={o.nilai}
          role="tab"
          aria-selected={aktif}
          onClick={() => onUbah(o.nilai)}
          sx={(theme) => {
            const w = warnaDesain(theme);
            return {
              flex: '0 0 auto', minHeight: 44, px: '14px', gap: '10px', borderRadius: '8px', fontFamily: HURUF_ISI, fontSize: 14,
              fontWeight: 600, whiteSpace: 'nowrap', color: aktif ? w.merekTeks : w.teksKuat,
              bgcolor: { xs: aktif ? w.merek100 : w.kabut, sm: aktif ? w.kertas : 'transparent' },
              boxShadow: { xs: 'none', sm: aktif ? `0 0 0 1px ${w.garis}` : 'none' },
              '&:hover': { bgcolor: aktif ? { xs: w.merek100, sm: w.kertas } : w.merek50 }, ...cincinFokus(w),
            };
          }}
        >
          {o.label}
          {o.lencana ? (
            <Box
              component="span"
              sx={(theme) => {
                const w = warnaDesain(theme);
                return {
                  minWidth: 24, height: 24, px: '6px', borderRadius: '6px', display: 'inline-grid', placeItems: 'center', fontSize: 12,
                  fontWeight: 600, fontVariantNumeric: 'tabular-nums',
                  bgcolor: o.peringatan ? w.galatLatar : { xs: w.kertas, sm: aktif ? w.merek100 : w.kertas },
                  color: o.peringatan ? w.galatTeks : aktif ? w.merekTeks : w.teksKuat,
                };
              }}
            >
              {o.lencana > 99 ? '99+' : o.lencana}
            </Box>
          ) : null}
        </ButtonBase>
      );
    })}
  </Box>
);

TabPil.propTypes = { opsi: PropTypes.array.isRequired, nilai: PropTypes.any, onUbah: PropTypes.func.isRequired, label: PropTypes.string };
