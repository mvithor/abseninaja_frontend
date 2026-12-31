import PropTypes from 'prop-types';
import { Box, Button, Dialog, IconButton, Typography } from '@mui/material';
import { IconCalendar, IconUser, IconUsers, IconX } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { HURUF_ISI, HURUF_JUDUL, warnaDesain } from 'src/apps/wali/pantau/warna';
import { jamMingguan, mapelDiKelas, mapelSemua, nada } from './dataGuru';
import { useJadwalMingguan } from './useDirektori';
import { AvatarOrang, Sampul, Tag } from './KartuGuru';
import { NADA } from './warnaGuru';

const Sub = ({ children }) => (
  <Typography component="h3" sx={(theme) => ({ mt: '24px', mb: '12px', '&:first-of-type': { mt: '8px' }, fontWeight: 600, fontSize: 13, color: warnaDesain(theme).redup })}>{children}</Typography>
);
Sub.propTypes = { children: PropTypes.node };

const Teks = ({ children }) => <Typography sx={(theme) => ({ fontSize: 13, lineHeight: 1.75, color: warnaDesain(theme).teksKuat })}>{children}</Typography>;
Teks.propTypes = { children: PropTypes.node };

const daftarPolos = { listStyle: 'none', m: 0, p: 0, display: 'grid', gap: '8px' };

/** "Bertemu <anak>": jam mengajar orang ini di kelas anak, hari ini disorot. */
const Bertemu = ({ orang, anak, siswaId, hariIni }) => {
  const jadwal = useJadwalMingguan({ siswaId, anakId: anak.id, aktif: true });
  const hari = jamMingguan(jadwal.data, anak.id, orang);
  const waliSaja = orang.wk.includes(anak.kelas) && !mapelDiKelas(orang, anak.kelas).length;
  if (jadwal.isPending) return <Box role="status"><Teks>Memuat jadwal mengajar...</Teks></Box>;
  if (jadwal.isError) {
    return (
      <Box role="alert" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }}>
        <Teks>Jadwal belum bisa dimuat.</Teks>
        <Button onClick={jadwal.refetch} sx={{ minHeight: 44, borderRadius: '12px', fontWeight: 600 }}>Coba lagi</Button>
      </Box>
    );
  }
  if (!hari.length) {
    return <Teks>{waliSaja ? `Mendampingi ${anak.panggil} sebagai wali kelas. Tidak mengajar mata pelajaran di kelas ini.` : 'Jadwal mengajar di kelas ini belum tercatat.'}</Teks>;
  }
  return (
    <Box component="ul" sx={daftarPolos}>
      {hari.map((h) => (
        <Box
          component="li"
          key={h.hari}
          sx={(theme) => {
            const w = warnaDesain(theme);
            return { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px', p: '12px 16px', borderRadius: '12px', bgcolor: h.hari === hariIni ? w.merek100 : w.kabut };
          }}
        >
          <Box component="span" sx={{ fontWeight: 600, fontSize: 14 }}>
            {h.hari}
            {h.hari === hariIni && <Box component="small" sx={(theme) => ({ display: 'block', fontSize: 12, color: warnaDesain(theme).merekTeks })}>Hari ini</Box>}
          </Box>
          <Box component="span" sx={{ display: 'grid', gap: '8px', textAlign: 'right' }}>
            {h.jam.map((j) => (
              <Box component="span" key={`${j.mulai}-${j.mapel}`} sx={{ display: 'block' }}>
                <Box component="b" sx={{ display: 'block', fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap' }}>{j.mulai} - {j.selesai}</Box>
                <Box component="small" sx={(theme) => ({ display: 'block', fontSize: 12, color: warnaDesain(theme).redup })}>{j.mapel}</Box>
              </Box>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
};
Bertemu.propTypes = { orang: PropTypes.object.isRequired, anak: PropTypes.object.isRequired, siswaId: PropTypes.string, hariIni: PropTypes.string };

/** Profil satu orang: dialog di layar lebar, lembar bawah di ponsel. */
const DialogGuru = ({ orang, anak, siswaId, hariIni, urlJadwal, onTutup }) => {
  const [warna, teks] = NADA[nada(orang.id)];
  const kelas = anak?.kelas;
  const waliAnak = Boolean(kelas) && orang.wk.includes(kelas);
  const diKelas = Boolean(kelas) && (waliAnak || mapelDiKelas(orang, kelas).length > 0);
  const mapel = mapelSemua(orang);
  const sub = orang.pim || orang.staf || (waliAnak ? `Wali kelas ${anak.panggil}` : orang.wk.length ? `Wali kelas ${orang.wk.join(', ')}` : 'Guru');
  const tugas = [
    orang.pim && [IconUser, orang.pim],
    orang.staf && [IconUser, orang.staf],
    ...orang.wk.map((k) => [IconUsers, `Wali kelas ${k}`]),
  ].filter(Boolean);
  return (
    <Dialog
      open
      onClose={onTutup}
      aria-labelledby="judul-guru"
      scroll="paper"
      sx={{ '& .MuiDialog-container': { alignItems: { xs: 'flex-end', sm: 'center' } } }}
      PaperProps={{
        sx: (theme) => ({
          width: { xs: '100%', sm: 560 }, maxWidth: { xs: '100%', sm: 'calc(100vw - 32px)' }, m: { xs: 0, sm: 2 }, maxHeight: { xs: '92vh', sm: 'calc(100vh - 32px)' },
          borderRadius: { xs: '12px 12px 0 0', sm: '20px' }, bgcolor: warnaDesain(theme).kertas, backgroundImage: 'none', fontFamily: HURUF_ISI, overflow: 'hidden',
        }),
      }}
    >
      <Box sx={{ position: 'relative', display: 'flex', alignItems: 'flex-end', gap: '16px', minHeight: 132, p: { xs: '56px 18px 16px', sm: '56px 24px 16px' }, color: '#fff', flexShrink: 0 }}>
        <Sampul warna={warna} sx={{ position: 'absolute', inset: 0 }} />
        <AvatarOrang orang={orang} ukuran={64} sx={{ position: 'relative', borderRadius: '20px', bgcolor: '#fff', color: teks }} />
        <Box sx={{ position: 'relative', flex: 1, minWidth: 0 }}>
          <Typography id="judul-guru" component="h2" sx={{ fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: 18, overflowWrap: 'anywhere' }}>{orang.nama}</Typography>
          <Typography sx={{ fontSize: 14, mt: '2px' }}>{sub}</Typography>
        </Box>
        <IconButton onClick={onTutup} aria-label="Tutup" sx={{ position: 'absolute', right: 14, top: 14, width: 44, height: 44, borderRadius: '12px', bgcolor: '#fff', color: warna, '&:hover': { bgcolor: '#fff' } }}>
          <IconX size={20} />
        </IconButton>
      </Box>
      <Box sx={{ overflowY: 'auto', p: { xs: '16px 18px', sm: '16px 28px' } }}>
        {diKelas && (
          <>
            <Sub>Bertemu {anak.panggil}</Sub>
            <Bertemu orang={orang} anak={anak} siswaId={siswaId} hariIni={hariIni} />
          </>
        )}
        {mapel.length > 0 && (
          <>
            <Sub>Mengajar</Sub>
            <Box component="dl" sx={{ m: 0, display: 'grid', gap: '12px' }}>
              {mapel.map((m) => (
                <Box key={m} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px 16px' }}>
                  <Box component="dt" sx={{ fontSize: 14 }}>{m}</Box>
                  <Box component="dd" sx={{ display: 'flex', flexWrap: 'wrap', gap: '6px', m: 0 }}>
                    {orang.ajar.filter(([n]) => n === m).map(([, k]) => <Tag key={k}>{k}</Tag>)}
                  </Box>
                </Box>
              ))}
            </Box>
          </>
        )}
        {tugas.length > 0 && (
          <>
            <Sub>Tugas di sekolah</Sub>
            <Box component="ul" sx={daftarPolos}>
              {tugas.map(([ikon, t]) => {
                const Ikon = ikon;
                return (
                  <Box component="li" key={t} sx={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: 14 }}>
                    <Box component="span" aria-hidden sx={(theme) => ({ display: 'flex', color: warnaDesain(theme).redup })}><Ikon size={18} /></Box>
                    {t}
                  </Box>
                );
              })}
            </Box>
          </>
        )}
      </Box>
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column-reverse', sm: 'row' }, justifyContent: 'flex-end', gap: '8px', p: { xs: '10px 18px 16px', sm: '12px 28px 24px' }, flexShrink: 0 }}>
        <Button onClick={onTutup} sx={{ minHeight: 44, px: '20px', borderRadius: '12px', fontWeight: 600 }}>Tutup</Button>
        {diKelas && (
          <Button component={Link} to={urlJadwal} variant="contained" disableElevation startIcon={<IconCalendar size={18} />} sx={{ minHeight: 44, px: '20px', borderRadius: '12px', fontWeight: 600 }}>
            Lihat jadwal {anak?.panggil || 'pelajaran'}
          </Button>
        )}
      </Box>
    </Dialog>
  );
};
DialogGuru.propTypes = { orang: PropTypes.object.isRequired, anak: PropTypes.object, siswaId: PropTypes.string, hariIni: PropTypes.string, urlJadwal: PropTypes.string.isRequired, onTutup: PropTypes.func.isRequired };

export default DialogGuru;
