import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useSearchParams } from 'react-router-dom';
import { Box, Button, InputAdornment, TextField, Typography } from '@mui/material';
import { IconArrowRight, IconSearch, IconUsers } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import AvatarInisial from 'src/components/dashboard-guru-bk/AvatarInisial';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useDaftarGuruStaff, useGuruOverview } from 'src/components/wali-mobile/useMobileWali';
import { JudulHalaman, KartuSesiPantau, KartuWali, KeadaanPantau, Kosong, TabPil } from 'src/apps/wali/pantau/komponen';

const JARAK = { xs: 2, lg: 2.5 };

const TAB = [
  { nilai: 'ringkasan', label: 'Ringkasan' },
  { nilai: 'wali-kelas', label: 'Wali kelas' },
  { nilai: 'guru', label: 'Guru mapel' },
  { nilai: 'staff', label: 'Staf' },
  { nilai: 'struktural', label: 'Pimpinan' },
];

const Orang = ({ nama, url, keterangan }) => (
  <Box component="li" sx={(theme) => ({ display: 'flex', alignItems: 'center', gap: 1.25, p: 1.25, borderRadius: '16px', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.75)', minWidth: 0 })}>
    {url ? <Box component="img" src={url} alt="" sx={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} /> : <AvatarInisial nama={nama} />}
    <Box sx={{ minWidth: 0 }}>
      <Typography noWrap sx={{ fontWeight: 600, fontSize: 15 }}>{nama}</Typography>
      {keterangan && <Typography noWrap sx={{ fontSize: 13, color: 'text.secondary' }}>{keterangan}</Typography>}
    </Box>
  </Box>
);
Orang.propTypes = { nama: PropTypes.string, url: PropTypes.string, keterangan: PropTypes.node };

const Grid2 = ({ children }) => (
  <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0,1fr))' } }}>
    {children}
  </Box>
);
Grid2.propTypes = { children: PropTypes.node };

const Lihat = ({ onClick }) => (
  <Button onClick={onClick} endIcon={<IconArrowRight size={16} />} sx={{ borderRadius: '999px', fontWeight: 600, minHeight: 40, '&:hover': { color: 'primary.main' } }}>
    Lihat semua
  </Button>
);
Lihat.propTypes = { onClick: PropTypes.func };

const Ringkasan = ({ q, keTab }) => {
  const data = useGuruOverview({ q });
  return (
    <KeadaanPantau query={data} kosong={(d) => !d?.sekolah} pesanKosong="Data guru dan staf belum tersedia." bingkai tinggi={360}>
      {(d) => {
        const p = d.preview;
        return (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK }}>
            <KartuWali judul="Wali kelas" aksi={<Lihat onClick={() => keTab('wali-kelas')} />} tunda={40}>
              {p.wali_kelas?.length ? (
                <Grid2>{p.wali_kelas.map((w) => <Orang key={w.wali_kelas_id} nama={w.nama} url={w.url_profil} keterangan={`Wali kelas ${w.kelas}`} />)}</Grid2>
              ) : (
                <Kosong>Belum ada data wali kelas.</Kosong>
              )}
            </KartuWali>
            <KartuWali judul="Guru mata pelajaran" subjudul={q ? `Hasil pencarian "${q}"` : `${d.meta?.pagination?.total ?? p.guru_mapel?.length ?? 0} guru`} aksi={<Lihat onClick={() => keTab('guru')} />} tunda={80}>
              {p.guru_mapel?.length ? (
                <Grid2>{p.guru_mapel.map((g) => <Orang key={g.pegawai_id} nama={g.nama} url={g.url_profil} keterangan={g.mapel_list?.join(', ') || g.mapel} />)}</Grid2>
              ) : (
                <Kosong>{q ? 'Tidak ada guru yang cocok.' : 'Belum ada data guru.'}</Kosong>
              )}
            </KartuWali>
            <Box sx={{ display: 'grid', gap: JARAK, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' } }}>
              <KartuWali judul="Pimpinan sekolah" aksi={<Lihat onClick={() => keTab('struktural')} />} tunda={120}>
                <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1 }}>
                  {p.struktural?.map((s) => <Orang key={`${s.pegawai_id}-${s.jabatan}`} nama={s.nama} url={s.url_profil} keterangan={s.jabatan} />)}
                </Box>
              </KartuWali>
              <KartuWali judul="Staf & tenaga kependidikan" aksi={<Lihat onClick={() => keTab('staff')} />} tunda={160}>
                <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1 }}>
                  {p.staff?.map((s) => <Orang key={s.pegawai_id} nama={s.nama} url={s.url_profil} keterangan={s.jabatan} />)}
                </Box>
              </KartuWali>
            </Box>
          </Box>
        );
      }}
    </KeadaanPantau>
  );
};
Ringkasan.propTypes = { q: PropTypes.string, keTab: PropTypes.func };

const DaftarLengkap = ({ jenis, q }) => {
  const data = useDaftarGuruStaff(jenis, jenis === 'struktural' ? '' : q);
  const kosong = (d) => (jenis === 'struktural' ? !d?.kepala_sekolah && !d?.waka?.length : jenis === 'staff' ? !d?.items?.length : !d?.groups?.length);
  return (
    <KartuWali tunda={40}>
      <KeadaanPantau query={data} kosong={kosong} pesanKosong={q ? 'Tidak ada yang cocok dengan pencarian.' : 'Belum ada data.'} ikonKosong={IconUsers} tinggi={360}>
        {(d) => {
          if (jenis === 'struktural')
            return (
              <Grid2>
                {[d.kepala_sekolah, ...(d.waka || [])].filter(Boolean).map((s, i) => <Orang key={`${s.pegawai_id ?? 'ks'}-${i}`} nama={s.nama} url={s.url_profil} keterangan={s.jabatan} />)}
              </Grid2>
            );
          if (jenis === 'staff') return <Grid2>{d.items.map((s) => <Orang key={s.pegawai_id} nama={s.nama} url={s.url_profil} keterangan={s.jabatan} />)}</Grid2>;
          return (
            <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2, opacity: data.isPlaceholderData ? 0.6 : 1 }}>
              {d.groups.map((g) => (
                <Box key={g.tingkat}>
                  <Typography component="h3" sx={{ fontWeight: 700, fontSize: 15, mb: 1, color: 'text.secondary' }}>Kelas {g.tingkat}</Typography>
                  <Grid2>
                    {g.items.map((x) => (
                      <Orang key={x.wali_kelas_id ?? x.guru_mata_pelajaran_id} nama={x.nama} url={x.url_profil} keterangan={jenis === 'guru' ? `${x.mapel} · ${x.kelas}` : `Wali kelas ${x.kelas}`} />
                    ))}
                  </Grid2>
                </Box>
              ))}
            </Box>
          );
        }}
      </KeadaanPantau>
    </KartuWali>
  );
};
DaftarLengkap.propTypes = { jenis: PropTypes.string.isRequired, q: PropTypes.string };

const GuruStaffWali = () => {
  const { status, pesan } = useSesiMobile();
  const [sp, setSp] = useSearchParams();
  const tab = sp.get('tab') || 'ringkasan';
  const [cari, setCari] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQ(cari.trim()), 400);
    return () => clearTimeout(t);
  }, [cari]);
  const keTab = (v) =>
    setSp((prev) => {
      const n = new URLSearchParams(prev);
      if (v === 'ringkasan') n.delete('tab');
      else n.set('tab', v);
      return n;
    });

  return (
    <PageContainer title="Guru & Staff · Orang Tua / Wali" description="Guru dan staf sekolah">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK }}>
        <JudulHalaman judul="Guru & Staff" sub="Kenali wali kelas, guru mata pelajaran, dan staf sekolah anak." />
        {status !== 'aktif' ? (
          <KartuSesiPantau sesi={status} pesan={pesan} />
        ) : (
          <>
            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
              <TabPil label="Kelompok" nilai={tab} onUbah={keTab} opsi={TAB} />
              {tab !== 'struktural' && (
                <TextField
                  size="small"
                  placeholder={tab === 'staff' ? 'Cari nama staf' : tab === 'wali-kelas' ? 'Cari nama atau kelas' : 'Cari nama guru atau mapel'}
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                  inputProps={{ 'aria-label': 'Cari guru atau staf' }}
                  InputProps={{ startAdornment: <InputAdornment position="start"><IconSearch size={18} /></InputAdornment> }}
                  sx={{ flex: 1, minWidth: 220, '& .MuiOutlinedInput-root': { borderRadius: '999px', bgcolor: 'background.paper', minHeight: 46 } }}
                />
              )}
            </Box>
            {tab === 'ringkasan' ? <Ringkasan q={q} keTab={keTab} /> : <DaftarLengkap jenis={tab} q={q} />}
          </>
        )}
      </Box>
    </PageContainer>
  );
};

export default GuruStaffWali;
