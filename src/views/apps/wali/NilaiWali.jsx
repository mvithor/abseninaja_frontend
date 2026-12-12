import { useState } from 'react';
import { Alert, Box, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconChartBarOff } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { isiBergaris, lavender } from 'src/components/glass/gayaDasbor';
import { KATEGORI_NILAI, nadaKeteranganNilai } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useNamaAnak, useNilai, useOpsiNilai } from 'src/components/wali-mobile/useMobileWali';
import { ChipStatus, JudulHalaman, KartuSesiPantau, KartuWali, KeadaanPantau, KotakAngka, TabPil } from 'src/apps/wali/pantau/komponen';

const JARAK = { xs: 2, lg: 2.5 };

const NilaiWali = () => {
  const { status, pesan } = useSesiMobile();
  const qOpsi = useOpsiNilai();
  const qAnak = useNamaAnak();
  const opsi = qOpsi.data?.data;
  const [semester, setSemester] = useState(null);
  const [kategori, setKategori] = useState('TUGAS_HARIAN');
  const [posisi, setPosisi] = useState(1);
  const semesterAktif = semester || opsi?.semester_aktif?.semester || 'ganjil';
  const q = useNilai({ kategori, semester: semesterAktif, posisi });
  const meta = q.data?.meta;
  const jumlahAnak = qAnak.data?.data?.length || 1;

  const ubahKategori = (k) => {
    setKategori(k);
    setPosisi(1);
  };

  return (
    <PageContainer title="Nilai · Orang Tua / Wali" description="Nilai anak per mata pelajaran">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK }}>
        <JudulHalaman
          judul="Nilai"
          sub={opsi ? `${opsi.kelas?.nama_kelas || ''} · Tahun ajaran ${opsi.tahun_ajaran?.tahun_ajaran || '-'}` : 'Nilai anak per mata pelajaran.'}
          aksi={
            opsi ? (
              <TabPil
                label="Semester"
                nilai={semesterAktif}
                onUbah={(v) => { setSemester(v); setPosisi(1); }}
                opsi={['ganjil', 'genap'].filter((s) => opsi.semester?.[s]).map((s) => ({ nilai: s, label: `Semester ${s}` }))}
              />
            ) : null
          }
        />
        {status !== 'aktif' ? (
          <KartuSesiPantau sesi={status} pesan={pesan} />
        ) : (
          <KeadaanPantau query={qOpsi} tinggi={80}>
            {() => (
              <>
                {jumlahAnak > 1 && (
                  <Alert severity="info" variant="outlined" sx={{ borderRadius: '16px', bgcolor: 'background.paper' }}>
                    Nilai ini untuk anak di kelas <b>{opsi?.kelas?.nama_kelas}</b>. Nilai anak lain belum dapat ditampilkan di halaman ini.
                  </Alert>
                )}
                <TabPil label="Kategori nilai" nilai={kategori} onUbah={ubahKategori} opsi={KATEGORI_NILAI.map((k) => ({ nilai: k.kode, label: k.label }))} />
                {meta?.butuh_posisi && meta.max_posisi > 1 && (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                    <Typography sx={{ fontSize: 14.5, fontWeight: 600, color: 'text.secondary' }}>Penilaian ke-</Typography>
                    <TabPil label="Urutan penilaian" nilai={meta.posisi_dipilih || posisi} onUbah={setPosisi} opsi={Array.from({ length: meta.max_posisi }, (_, i) => ({ nilai: i + 1, label: String(i + 1) }))} />
                  </Box>
                )}
                <KeadaanPantau query={q} kosong={(d) => !d?.data?.length} pesanKosong="Belum ada nilai untuk kategori ini." ikonKosong={IconChartBarOff} tinggi={360} bingkai>
                  {(d) => {
                    const terisi = d.data.filter((r) => r.nilai != null);
                    const rata = terisi.length ? Math.round(terisi.reduce((a, r) => a + r.nilai, 0) / terisi.length) : null;
                    const lulus = d.data.filter((r) => r.keterangan === 'Lulus').length;
                    const belum = d.data.filter((r) => r.keterangan === 'Tidak Lulus').length;
                    return (
                      <Grid container spacing={JARAK} sx={{ opacity: q.isPlaceholderData ? 0.6 : 1 }}>
                        <Grid size={{ xs: 12, lg: 4 }}>
                          <KartuWali judul="Ringkasan" tunda={60}>
                            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(3, minmax(0,1fr))', lg: '1fr' }, gap: 1 }}>
                              <KotakAngka label="Rata-rata" nilai={rata ?? '–'} nada="primer" sub={`${terisi.length} dari ${d.data.length} mapel bernilai`} />
                              <KotakAngka label="Mencapai KKM" nilai={lulus} nada="sukses" />
                              <KotakAngka label="Di bawah KKM" nilai={belum} nada={belum ? 'galat' : 'netral'} />
                            </Box>
                          </KartuWali>
                        </Grid>
                        <Grid size={{ xs: 12, lg: 8 }}>
                          <KartuWali judul={`${KATEGORI_NILAI.find((k) => k.kode === kategori)?.label}${meta?.butuh_posisi ? ` ke-${meta.posisi_dipilih}` : ''}`} tunda={100}>
                            <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                              {d.data.map((r) => (
                                <Box component="li" key={r.offering_id} sx={(theme) => ({ py: 1.25, borderBottom: '1px solid', borderColor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(110,122,170,0.12)', '&:last-of-type': { borderBottom: 0 } })}>
                                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                    <Box sx={{ flex: 1, minWidth: 0 }}>
                                      <Typography sx={{ fontWeight: 600, fontSize: 15 }}>{r.mata_pelajaran}</Typography>
                                      <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>KKM {r.kkm ?? '–'}</Typography>
                                    </Box>
                                    <Typography sx={{ width: 48, textAlign: 'right', fontSize: 20, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: r.nilai == null ? 'text.disabled' : 'text.primary' }}>{r.nilai ?? '–'}</Typography>
                                    <Box sx={{ width: 104, display: 'flex', justifyContent: 'flex-end' }}>
                                      <ChipStatus nada={nadaKeteranganNilai(r.keterangan)}>{r.keterangan === '-' ? 'Belum ada' : r.keterangan}</ChipStatus>
                                    </Box>
                                  </Box>
                                  {r.nilai != null && (
                                    <Box sx={(theme) => ({ mt: 0.75, height: 6, borderRadius: '999px', bgcolor: lavender(theme.palette.mode, true), overflow: 'hidden' })} aria-hidden>
                                      <Box sx={{ height: '100%', width: `${Math.min(100, r.nilai)}%`, borderRadius: '999px', ...isiBergaris }} />
                                    </Box>
                                  )}
                                </Box>
                              ))}
                            </Box>
                          </KartuWali>
                        </Grid>
                      </Grid>
                    );
                  }}
                </KeadaanPantau>
              </>
            )}
          </KeadaanPantau>
        )}
      </Box>
    </PageContainer>
  );
};

export default NilaiWali;
