import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Box, ButtonBase, InputAdornment, Pagination, TextField, Typography } from '@mui/material';
import { IconChevronRight, IconSearch, IconTrophy } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { ubinIkon, ORANYE_TUA } from 'src/components/glass/gayaDasbor';
import { ada, formatTanggal } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useJumlahPrestasi, usePrestasi } from 'src/components/wali-mobile/useMobileWali';
import { ChipStatus, JudulHalaman, KartuSesiPantau, KartuWali, KeadaanPantau, TabPil } from 'src/apps/wali/pantau/komponen';
import { URL_WALI } from 'src/apps/wali/navWali';

const JARAK = { xs: 2, lg: 2.5 };
const LIMIT = 10;

const PrestasiWali = () => {
  const navigate = useNavigate();
  const { status, pesan } = useSesiMobile();
  const [sp, setSp] = useSearchParams();
  const jenis = sp.get('jenis') || 'SEMUA';
  const page = Number(sp.get('page')) || 1;
  const [cari, setCari] = useState(sp.get('q') || '');
  const qTeks = sp.get('q') || '';
  const ubah = (pasangan) =>
    setSp((prev) => {
      const n = new URLSearchParams(prev);
      Object.entries(pasangan).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k)));
      if (!('page' in pasangan)) n.delete('page');
      return n;
    });

  // Pencarian setelah berhenti mengetik 400 ms.
  useEffect(() => {
    const t = setTimeout(() => {
      const v = cari.trim();
      if (v === qTeks) return;
      setSp((prev) => {
        const n = new URLSearchParams(prev);
        if (v) n.set('q', v);
        else n.delete('q');
        n.delete('page');
        return n;
      });
    }, 400);
    return () => clearTimeout(t);
  }, [cari, qTeks, setSp]);

  const jumlah = useJumlahPrestasi();
  const q = usePrestasi({ jenis, page, q: qTeks });
  const totalHal = q.data?.meta?.total_pages || 1;
  const total = (jumlah.data?.AKADEMIK || 0) + (jumlah.data?.NON_AKADEMIK || 0);

  return (
    <PageContainer title="Prestasi · Orang Tua / Wali" description="Prestasi anak">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK, maxWidth: { lg: 920 }, mx: { lg: 'auto' }, width: '100%' }}>
        <JudulHalaman judul="Prestasi" sub="Prestasi akademik dan non-akademik anak pada semester ini." />
        {status !== 'aktif' ? (
          <KartuSesiPantau sesi={status} pesan={pesan} />
        ) : (
          <KeadaanPantau query={jumlah} ikonKosong={IconTrophy} bingkai tinggi={200}>
            {() => (
              <>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
                  <TabPil
                    label="Jenis prestasi"
                    nilai={jenis}
                    onUbah={(v) => ubah({ jenis: v === 'SEMUA' ? '' : v })}
                    opsi={[
                      { nilai: 'SEMUA', label: `Semua (${total})` },
                      { nilai: 'AKADEMIK', label: `Akademik (${jumlah.data?.AKADEMIK ?? 0})` },
                      { nilai: 'NON_AKADEMIK', label: `Non-akademik (${jumlah.data?.NON_AKADEMIK ?? 0})` },
                    ]}
                  />
                  <TextField
                    size="small"
                    placeholder="Cari prestasi, penyelenggara, tingkat…"
                    value={cari}
                    onChange={(e) => setCari(e.target.value)}
                    inputProps={{ 'aria-label': 'Cari prestasi' }}
                    InputProps={{ startAdornment: <InputAdornment position="start"><IconSearch size={18} /></InputAdornment> }}
                    sx={{ flex: 1, minWidth: 220, '& .MuiOutlinedInput-root': { borderRadius: '999px', bgcolor: 'background.paper', minHeight: 46 } }}
                  />
                </Box>
                <KartuWali tunda={60}>
                  <KeadaanPantau query={q} kosong={(d) => !d?.data?.length} pesanKosong={qTeks ? 'Tidak ada prestasi yang cocok.' : 'Belum ada prestasi yang tercatat semester ini.'} ikonKosong={IconTrophy} tinggi={300}>
                    {(d) => (
                      <Box sx={{ display: 'grid', gap: 1, opacity: q.isPlaceholderData ? 0.6 : 1 }}>
                        {d.data.map((p) => (
                          <ButtonBase
                            key={p.id}
                            onClick={() => navigate(`${URL_WALI}/prestasi/${p.id}`)}
                            sx={(theme) => ({ justifyContent: 'flex-start', textAlign: 'left', gap: 1.5, p: 1.5, borderRadius: '20px', bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.75)', '&:hover': { bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.08)' : '#fff' } })}
                          >
                            <Box aria-hidden sx={(theme) => ubinIkon(theme, ORANYE_TUA, 48)}>
                              <IconTrophy size={24} />
                            </Box>
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                              <Typography sx={{ fontWeight: 700, fontSize: 15.5, lineHeight: 1.35 }}>{p.nama_prestasi}</Typography>
                              <Typography sx={{ fontSize: 13.5, color: 'text.secondary', mt: 0.25 }}>
                                {[p.penyelenggara, formatTanggal(p.tanggal_pencapaian)].filter(ada).join(' · ')}
                              </Typography>
                              <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 0.75 }}>
                                {ada(p.peringkat) && <ChipStatus nada="peringatan">{p.peringkat}</ChipStatus>}
                                {ada(p.tingkat) && <ChipStatus nada="primer">{p.tingkat}</ChipStatus>}
                                <ChipStatus nada="netral">{p.kategori_sifat === 'AKADEMIK' ? 'Akademik' : 'Non-akademik'}</ChipStatus>
                                {p.ekskul?.nama_ekskul && <ChipStatus nada="info">{p.ekskul.nama_ekskul}</ChipStatus>}
                              </Box>
                            </Box>
                            <IconChevronRight size={20} aria-hidden />
                          </ButtonBase>
                        ))}
                        {totalHal > 1 && (
                          <Box sx={{ display: 'flex', justifyContent: 'center', pt: 1 }}>
                            <Pagination count={totalHal} page={page} onChange={(_, p) => ubah({ page: p > 1 ? String(p) : '' })} shape="rounded" size="large" />
                          </Box>
                        )}
                      </Box>
                    )}
                  </KeadaanPantau>
                </KartuWali>
              </>
            )}
          </KeadaanPantau>
        )}
      </Box>
    </PageContainer>
  );
};

export default PrestasiWali;
