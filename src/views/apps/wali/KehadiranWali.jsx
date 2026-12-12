import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconCalendarOff } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { bulanIni, formatJam, formatTanggal, nadaKehadiran, rapikanStatus, STATUS_KEHADIRAN } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useHistoryMapel, useRekapKehadiran, useRiwayatKehadiran } from 'src/components/wali-mobile/useMobileWali';
import { CatatanAnakPertama, ChipStatus, JudulHalaman, KartuSesiPantau, KartuWali, KeadaanPantau, KotakAngka, PilihAnak, TabPil } from 'src/apps/wali/pantau/komponen';
import NavigasiBulan from 'src/apps/wali/pantau/NavigasiBulan';
import useAnakPantau from 'src/apps/wali/pantau/useAnakPantau';

const JARAK = { xs: 2, lg: 2.5 };

const Rekap = ({ siswaId }) => {
  const q = useRekapKehadiran(siswaId);
  return (
    <KartuWali judul="Rekap semester ini" subjudul={q.data?.semester ? `Semester ${q.data.semester.semester} ${q.data.semester.tahun_ajaran}` : ' '} tunda={60}>
      <KeadaanPantau query={q} tinggi={220}>
        {(d) => {
          const angka = d.data || {};
          const total = Object.values(angka).reduce((a, b) => a + (Number(b) || 0), 0);
          const masuk = (angka.Hadir || 0) + (angka.Terlambat || 0);
          const pct = total ? Math.round((masuk / total) * 100) : 0;
          return (
            <>
              <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 1.5 }}>
                <Typography sx={{ fontSize: 40, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.02em' }}>{pct}%</Typography>
                <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>kehadiran dari {total} hari sekolah</Typography>
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
                {STATUS_KEHADIRAN.map((s) => (
                  <KotakAngka key={s.kode} label={s.kode} nilai={angka[s.kode] ?? 0} nada={s.nada} />
                ))}
              </Box>
            </>
          );
        }}
      </KeadaanPantau>
    </KartuWali>
  );
};
Rekap.propTypes = { siswaId: PropTypes.string };

const BarisHari = ({ tanggal, status, keterangan }) => (
  <Box component="li" sx={(theme) => ({ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.25, borderBottom: '1px solid', borderColor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(110,122,170,0.12)', '&:last-of-type': { borderBottom: 0 } })}>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography sx={{ fontWeight: 600, fontSize: 15 }}>{formatTanggal(tanggal, { hari: true })}</Typography>
      {keterangan && <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{keterangan}</Typography>}
    </Box>
    <ChipStatus nada={nadaKehadiran(status)}>{status}</ChipStatus>
  </Box>
);
BarisHari.propTypes = { tanggal: PropTypes.string, status: PropTypes.string, keterangan: PropTypes.node };

// `keterangan` = jam masuk untuk Terlambat, catatan untuk Izin/Sakit (PRD §7.3).
const ketHarian = (r) => (r.status === 'Terlambat' && r.keterangan ? `Masuk pukul ${formatJam(r.keterangan)}` : r.keterangan);

const RiwayatHarian = ({ siswaId, bulan }) => {
  const q = useRiwayatKehadiran(siswaId, bulan);
  return (
    <KeadaanPantau query={q} kosong={(d) => !d?.data?.length} pesanKosong="Belum ada catatan kehadiran pada bulan ini." ikonKosong={IconCalendarOff} tinggi={300}>
      {(d) => (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, opacity: q.isPlaceholderData ? 0.6 : 1, transition: 'opacity .2s' }}>
          {d.data.map((r) => (
            <BarisHari key={r.tanggal} tanggal={r.tanggal} status={r.status} keterangan={ketHarian(r)} />
          ))}
        </Box>
      )}
    </KeadaanPantau>
  );
};
RiwayatHarian.propTypes = { siswaId: PropTypes.string, bulan: PropTypes.object };

const RiwayatMapel = ({ bulan, jumlahAnak }) => {
  const q = useHistoryMapel(bulan);
  return (
    <KeadaanPantau query={q} tinggi={300}>
      {(d) => (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2, opacity: q.isPlaceholderData ? 0.6 : 1 }}>
          <CatatanAnakPertama nama={d.siswa?.nama} jumlahAnak={jumlahAnak} />
          <Box>
            <Typography component="h3" sx={{ fontWeight: 700, fontSize: 15.5, mb: 1 }}>Tidak masuk sekolah</Typography>
            {d.global?.length ? (
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {d.global.map((g) => (
                  <Box key={g.id} sx={(theme) => ({ display: 'flex', alignItems: 'center', gap: 1, pl: 1.5, pr: 0.75, py: 0.5, borderRadius: '999px', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.06)' : '#fff' })}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{formatTanggal(g.tanggal)}</Typography>
                    <ChipStatus nada={nadaKehadiran(g.keterangan)}>{rapikanStatus(g.keterangan)}</ChipStatus>
                  </Box>
                ))}
              </Box>
            ) : (
              <Typography sx={{ fontSize: 14.5, color: 'text.secondary' }}>Tidak ada sakit, izin, atau tanpa keterangan pada bulan ini.</Typography>
            )}
          </Box>
          <Box>
            <Typography component="h3" sx={{ fontWeight: 700, fontSize: 15.5, mb: 1 }}>Kehadiran per mata pelajaran</Typography>
            {d.mapel?.length ? (
              <Box sx={{ display: 'grid', gap: 1.5 }}>
                {d.mapel.map((h) => (
                  <Box key={h.tanggal} sx={(theme) => ({ p: 1.5, borderRadius: '18px', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.7)' })}>
                    <Typography sx={{ fontWeight: 700, fontSize: 14, color: 'text.secondary', mb: 0.75 }}>{formatTanggal(h.tanggal, { hari: true })}</Typography>
                    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 0.75 }}>
                      {h.items.map((it) => (
                        <Box component="li" key={it.id} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography noWrap sx={{ fontSize: 14.5, fontWeight: 600 }}>{it.mapel}</Typography>
                            {it.catatan && <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>{it.catatan}</Typography>}
                          </Box>
                          <ChipStatus nada={nadaKehadiran(it.status)}>{it.status}</ChipStatus>
                        </Box>
                      ))}
                    </Box>
                  </Box>
                ))}
              </Box>
            ) : (
              <Typography sx={{ fontSize: 14.5, color: 'text.secondary' }}>Belum ada absensi mata pelajaran pada bulan ini.</Typography>
            )}
          </Box>
        </Box>
      )}
    </KeadaanPantau>
  );
};
RiwayatMapel.propTypes = { bulan: PropTypes.object, jumlahAnak: PropTypes.number };

const KehadiranWali = () => {
  const { status, pesan, timeZone } = useSesiMobile();
  const { q: qAnak, daftar, anak, pilih } = useAnakPantau();
  const kini = bulanIni(timeZone);
  const [bulan, setBulan] = useState(kini);
  const [tab, setTab] = useState('harian');

  return (
    <PageContainer title="Kehadiran · Orang Tua / Wali" description="Rekap dan riwayat kehadiran anak">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK }}>
        <JudulHalaman judul="Kehadiran" sub="Rekap semester dan riwayat kehadiran harian anak." />
        {status !== 'aktif' ? (
          <KartuSesiPantau sesi={status} pesan={pesan} />
        ) : (
          <KeadaanPantau query={qAnak} kosong={(d) => !d?.data?.length} pesanKosong="Belum ada anak yang terhubung dengan akun ini. Silakan hubungi pihak sekolah.">
            {() => (
              <>
                {daftar.length > 1 && <PilihAnak daftar={daftar} terpilih={anak?.id} onPilih={pilih} />}
                <Grid container spacing={JARAK}>
                  <Grid size={{ xs: 12, lg: 4 }}>
                    <Box sx={{ position: { lg: 'sticky' }, top: { lg: 96 } }}>
                      <Rekap siswaId={anak?.id} />
                    </Box>
                  </Grid>
                  <Grid size={{ xs: 12, lg: 8 }}>
                    <KartuWali tunda={120}>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, mb: 2 }}>
                        <TabPil
                          label="Jenis riwayat"
                          nilai={tab}
                          onUbah={setTab}
                          opsi={[
                            { nilai: 'harian', label: 'Harian' },
                            { nilai: 'mapel', label: 'Per mata pelajaran' },
                          ]}
                        />
                        <NavigasiBulan nilai={bulan} onUbah={setBulan} maks={kini} />
                      </Box>
                      {tab === 'harian' ? <RiwayatHarian siswaId={anak?.id} bulan={bulan} /> : <RiwayatMapel bulan={bulan} jumlahAnak={daftar.length} />}
                    </KartuWali>
                  </Grid>
                </Grid>
              </>
            )}
          </KeadaanPantau>
        )}
      </Box>
    </PageContainer>
  );
};

export default KehadiranWali;
