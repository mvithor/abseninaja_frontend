import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import { IconCalendarOff, IconCoffee } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { UNGU_TUA } from 'src/components/glass/gayaDasbor';
import { formatJam, hariIni, NADA_STATUS_HARI_INI, nadaBadge, nadaKehadiran, rentangJam } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useHariAktif, useJadwalHari, useJadwalHariIni } from 'src/components/wali-mobile/useMobileWali';
import { CatatanAnakPertama, ChipStatus, JudulHalaman, KartuSesiPantau, KartuWali, KeadaanPantau, PilihAnak, TabPil } from 'src/apps/wali/pantau/komponen';

const JARAK = { xs: 2, lg: 2.5 };

/** Satu blok pelajaran (dipakai mode hari ini dan mingguan). */
const BlokJadwal = ({ waktu, judul, guru, badge, status, catatan, istirahat, sedang }) => (
  <Box
    component="li"
    sx={(theme) => ({
      display: 'grid',
      gridTemplateColumns: { xs: '84px minmax(0,1fr)', sm: '110px minmax(0,1fr) auto' },
      alignItems: 'center',
      columnGap: 1.5,
      rowGap: 0.75,
      p: 1.5,
      borderRadius: '18px',
      bgcolor: sedang ? (theme.palette.mode === 'dark' ? 'rgba(124,122,245,0.18)' : '#fff') : istirahat ? 'transparent' : theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.7)',
      boxShadow: sedang && theme.palette.mode !== 'dark' ? '0 6px 18px rgba(94,92,230,0.16)' : 'none',
      outline: sedang ? `2px solid ${UNGU_TUA}` : 'none',
      border: istirahat ? `1px dashed ${theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.16)' : 'rgba(110,122,170,0.3)'}` : 'none',
    })}
  >
    <Typography sx={{ fontSize: 14, fontWeight: 700, color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{waktu}</Typography>
    <Box sx={{ minWidth: 0, display: 'flex', alignItems: 'center', gap: 1 }}>
      {istirahat && <IconCoffee size={18} aria-hidden />}
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontWeight: istirahat ? 600 : 700, fontSize: 15.5, color: istirahat ? 'text.secondary' : 'text.primary' }}>{judul}</Typography>
        {guru && <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{guru}</Typography>}
        {catatan && <Typography sx={{ fontSize: 13, color: 'text.primary', fontWeight: 600 }}>{catatan}</Typography>}
      </Box>
    </Box>
    {(badge || status) && (
      <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', gridColumn: { xs: '2', sm: 'auto' }, justifyContent: { sm: 'flex-end' } }}>
        {status && <ChipStatus nada={nadaKehadiran(status)}>{status}</ChipStatus>}
        {badge && !(status && ['SELESAI', 'HADIR'].includes(badge.code)) && <ChipStatus nada={nadaBadge(badge.code)}>{badge.text}</ChipStatus>}
      </Box>
    )}
  </Box>
);
BlokJadwal.propTypes = { waktu: PropTypes.node, judul: PropTypes.node, guru: PropTypes.node, badge: PropTypes.object, status: PropTypes.string, catatan: PropTypes.node, istirahat: PropTypes.bool, sedang: PropTypes.bool };

const HariIni = () => {
  const q = useJadwalHariIni();
  const [pilihan, setPilihan] = useState(null);
  return (
    <KeadaanPantau query={q} kosong={(d) => !d?.anak?.length} pesanKosong="Belum ada anak yang terhubung." tinggi={360} bingkai>
      {(d) => {
        const anak = d.anak.find((a) => a.siswa.id === pilihan) || d.anak[0];
        const global = anak.jadwal.find((j) => j.absensi_global)?.absensi_global;
        return (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK }}>
            {d.anak.length > 1 && (
              <PilihAnak daftar={d.anak.map((a) => ({ id: a.siswa.id, nama: a.siswa.nama, sub: a.siswa.kelas }))} terpilih={anak.siswa.id} onPilih={setPilihan} />
            )}
            <KartuWali
              judul={`${anak.siswa.nama}`}
              subjudul={[anak.siswa.kelas, anak.tipeHari && anak.tipeHari !== 'Reguler' ? anak.tipeHari : null].filter(Boolean).join(' · ')}
              aksi={global?.label ? <ChipStatus besar nada={NADA_STATUS_HARI_INI[global.label] || 'netral'}>{global.label}{(global.label === 'Pulang' ? global.jam_pulang : global.jam_masuk) ? ` ${formatJam(global.label === 'Pulang' ? global.jam_pulang : global.jam_masuk)}` : ''}</ChipStatus> : null}
              tunda={80}
            >
              {anak.jadwal.length ? (
                <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1 }}>
                  {anak.jadwal.map((j) => {
                    const istirahat = j.kategori !== 'KBM';
                    return (
                      <BlokJadwal
                        key={j.id}
                        waktu={formatJam(j.waktu) || rentangJam(j.jam_mulai, j.jam_selesai)}
                        judul={j.mata_pelajaran}
                        guru={istirahat ? null : `${j.nama_guru || ''}${j.block_size > 1 ? ` · ${j.block_size} jam pelajaran` : ''}`}
                        badge={istirahat ? null : j.badge}
                        status={j.status_kehadiran_source === 'MAPEL' ? j.status_kehadiran_siswa : null}
                        catatan={j.blocked_by_perizinan ? j.blocked_reason || 'Guru berhalangan hadir' : null}
                        istirahat={istirahat}
                        sedang={j.badge?.code === 'BERLANGSUNG'}
                      />
                    );
                  })}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <IconCalendarOff size={32} aria-hidden />
                  <Typography sx={{ mt: 1, fontSize: 15 }}>Tidak ada pelajaran hari ini.</Typography>
                </Box>
              )}
            </KartuWali>
          </Box>
        );
      }}
    </KeadaanPantau>
  );
};

const Mingguan = ({ timeZone, jumlahAnak }) => {
  const qHari = useHariAktif();
  const daftarHari = (qHari.data?.data || []).map((h) => h.nama_hari);
  const [dipilih, setDipilih] = useState(null);
  const sekarang = hariIni(timeZone);
  const hari = dipilih || (daftarHari.includes(sekarang) ? sekarang : daftarHari[0]);
  const q = useJadwalHari(hari);
  return (
    <KeadaanPantau query={qHari} kosong={() => !daftarHari.length} pesanKosong="Sekolah belum mengatur hari belajar." bingkai>
      {() => (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK }}>
          <TabPil label="Pilih hari" nilai={hari} onUbah={setDipilih} opsi={daftarHari.map((h) => ({ nilai: h, label: h === sekarang ? `${h} (hari ini)` : h }))} />
          <KartuWali judul={`Jadwal ${hari}`} subjudul={q.data?.siswa ? `${q.data.siswa.nama} · ${q.data.siswa.kelas}` : ' '} tunda={60}>
            <KeadaanPantau query={q} kosong={(d) => !d?.data?.length} pesanKosong={`Tidak ada pelajaran pada hari ${hari}.`} ikonKosong={IconCalendarOff} tinggi={320}>
              {(d) => (
                <Box sx={{ display: 'grid', gap: 1.5, opacity: q.isPlaceholderData ? 0.6 : 1 }}>
                  <CatatanAnakPertama nama={d.siswa?.nama} jumlahAnak={jumlahAnak} />
                  <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1 }}>
                    {d.data.map((j) => (
                      <BlokJadwal key={j.id} waktu={rentangJam(j.jam_mulai, j.jam_selesai)} judul={j.nama_mapel} guru={j.nama_guru} />
                    ))}
                  </Box>
                </Box>
              )}
            </KeadaanPantau>
          </KartuWali>
        </Box>
      )}
    </KeadaanPantau>
  );
};
Mingguan.propTypes = { timeZone: PropTypes.string, jumlahAnak: PropTypes.number };

const JadwalWali = () => {
  const { status, pesan, timeZone } = useSesiMobile();
  const [tab, setTab] = useState('hari-ini');
  const qJumlah = useJadwalHariIni();
  const jumlahAnak = qJumlah.data?.anak?.length || 1;
  return (
    <PageContainer title="Jadwal · Orang Tua / Wali" description="Jadwal pelajaran anak">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK, maxWidth: { lg: 860 }, mx: { lg: 'auto' }, width: '100%' }}>
        <JudulHalaman
          judul="Jadwal pelajaran"
          sub="Jadwal hari ini lengkap dengan status kehadiran per mata pelajaran."
          aksi={
            status === 'aktif' ? (
              <TabPil label="Tampilan jadwal" nilai={tab} onUbah={setTab} opsi={[{ nilai: 'hari-ini', label: 'Hari ini' }, { nilai: 'mingguan', label: 'Mingguan' }]} />
            ) : null
          }
        />
        {status !== 'aktif' ? <KartuSesiPantau sesi={status} pesan={pesan} /> : tab === 'hari-ini' ? <HariIni /> : <Mingguan timeZone={timeZone} jumlahAnak={jumlahAnak} />}
      </Box>
    </PageContainer>
  );
};

export default JadwalWali;
