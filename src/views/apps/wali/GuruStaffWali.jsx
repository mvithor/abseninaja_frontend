import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Box, Button, ButtonBase, InputBase, Typography } from '@mui/material';
import { IconSearch, IconUsers } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useJadwalBeranda, useNamaAnakBeranda, useStatusBeranda } from 'src/components/wali-mobile/useMobileWali';
import { JudulHalaman, KartuSesiPantau, KeadaanPantau, Kosong, PilihAnak } from 'src/apps/wali/pantau/komponen';
import { HURUF_ISI, HURUF_JUDUL, warnaDesain } from 'src/apps/wali/pantau/warna';
import { adaPilihAnak, susunAnak } from 'src/apps/wali/dasbor/dataBeranda';
import { URL_WALI } from 'src/apps/wali/navWali';
import DialogGuru from 'src/apps/wali/guru/DialogGuru';
import { jamHariIni, saringOrang, susunOrang, waliKelasAnak } from 'src/apps/wali/guru/dataGuru';
import { KartuOrang, KartuWaliKelas } from 'src/apps/wali/guru/KartuGuru';
import useDirektori from 'src/apps/wali/guru/useDirektori';

const SARINGAN = ['guru', 'wali-kelas', 'staff', 'struktural'];

const bingkaiKosong = (theme) => {
  const w = warnaDesain(theme);
  return { bgcolor: w.kertas, border: `1px solid ${w.garis}`, borderRadius: '12px', p: { xs: '22px 18px', sm: '28px 32px' } };
};

const GuruStaffWali = () => {
  const { status, pesan } = useSesiMobile();
  const [sp, setSp] = useSearchParams();
  const [cari, setCari] = useState('');
  const [buka, setBuka] = useState(null);

  const qAnak = useNamaAnakBeranda();
  const qStatus = useStatusBeranda();
  const qJadwal = useJadwalBeranda();
  const daftarAnak = susunAnak(qAnak.data, qStatus.data);
  // Anak terpilih di `?anak=`, sama dengan halaman wali lain; bawaan anak pertama.
  const anak = daftarAnak.find((a) => a.id === sp.get('anak')) || daftarAnak[0] || null;
  const pilihAnak = (id) => {
    setBuka(null);
    setSp(
      (prev) => {
        const n = new URLSearchParams(prev);
        n.set('anak', id);
        return n;
      },
      { replace: true },
    );
  };
  // Server lama mengabaikan `siswa_id`; tanpa penanda fitur, direktori sekolah bawaan yang dipakai.
  const bisaPilih = adaPilihAnak(qAnak.data);
  const siswaId = bisaPilih ? anak?.id ?? null : null;
  const sekolahId = bisaPilih ? qAnak.data?.data?.find((a) => a.siswa_id === anak?.id)?.sekolah_id ?? null : null;
  // Tanpa daftar anak, direktori yang diminta milik sekolah akun; bila alamat menyebut satu anak, itu bisa sekolah lain.
  const galatAnak = Boolean(sp.get('anak')) && qAnak.isError && !qAnak.data;
  const direktori = useDirektori({ siswaId, sekolahId, aktif: !qAnak.isPending && !galatAnak });
  const orang = useMemo(() => (direktori.data ? susunOrang({ guru: direktori.data.guru, waliKelas: direktori.data['wali-kelas'], staff: direktori.data.staff, struktural: direktori.data.struktural }) : []), [direktori.data]);

  // Tanpa kelas anak (status gagal dimuat) tidak ada saringan "Guru anak"; daftarnya jatuh ke semua guru.
  const kelas = anak?.kelas || null;
  const tab = sp.get('tab');
  const saring = SARINGAN.includes(tab) ? tab : kelas ? 'anak' : 'guru';
  const pilihSaring = (v) =>
    setSp((prev) => {
      const n = new URLSearchParams(prev);
      if (v === 'anak') n.delete('tab');
      else n.set('tab', v);
      return n;
    });
  const chips = [
    ...(kelas ? [['anak', `Guru ${anak.panggil}`]] : []),
    ['guru', 'Semua guru'], ['wali-kelas', 'Wali kelas'], ['staff', 'Staf'], ['struktural', 'Pimpinan'],
  ];

  const q = cari.trim();
  const utama = waliKelasAnak(orang, kelas);
  const tampil = saringOrang(orang, saring, { kelas, q }).filter((o) => !(saring === 'anak' && !q && o.id === utama?.id));
  const jadwalAnak = qJadwal.data?.anak?.find((a) => a.siswa?.id === anak?.id);
  const orangDibuka = orang.find((o) => o.id === buka);
  const hariIni = anak ? new Intl.DateTimeFormat('id-ID', { weekday: 'long', timeZone: anak.zona }).format(new Date()) : null;

  return (
    <PageContainer title="Guru & Staf · Orang Tua / Wali" description="Guru dan staf sekolah">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: { xs: '24px', sm: '32px' }, fontFamily: HURUF_ISI }}>
        <JudulHalaman judul="Guru & Staf" sub={`Orang-orang di sekolah yang mendampingi ${anak?.panggil || 'anak'}`} />
        {status !== 'aktif' ? (
          <KartuSesiPantau sesi={status} pesan={pesan} />
        ) : galatAnak ? (
          <KeadaanPantau query={qAnak} tinggi={360} bingkai>{() => null}</KeadaanPantau>
        ) : (
          <>
            {daftarAnak.length > 1 && (
              <PilihAnak daftar={daftarAnak.map((a) => ({ id: a.id, nama: a.nama, sub: a.kelas }))} terpilih={anak.id} onPilih={pilihAnak} />
            )}
            {daftarAnak.length === 1 && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <Box aria-hidden sx={(theme) => ({ width: 40, height: 40, flexShrink: 0, borderRadius: '50%', display: 'grid', placeItems: 'center', fontWeight: 600, fontSize: 13, bgcolor: warnaDesain(theme).merek100, color: warnaDesain(theme).merekTeks })}>
                  {inisial(anak.nama)}
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: 15 }}>{anak.nama}</Typography>
                  {kelas && <Typography sx={(theme) => ({ fontSize: 14, color: warnaDesain(theme).redup })}>{kelas}</Typography>}
                </Box>
              </Box>
            )}
            <KeadaanPantau query={{ ...direktori, isPending: direktori.isPending || (!direktori.isError && qStatus.isPending) }} tinggi={360} bingkai>
              {() =>
                !orang.length ? (
                  <Box sx={bingkaiKosong}>
                    <Kosong ikon={IconUsers} judul="Data guru dan staf belum tersedia">Daftar muncul di sini setelah sekolah mengisinya.</Kosong>
                  </Box>
                ) : (
                  <Box sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: { xs: '24px', sm: '32px' } }}>
                    {kelas && (
                      <Box sx={{ mb: '24px' }}>
                        <KartuWaliKelas orang={utama} kelas={kelas} panggil={anak.panggil} onBuka={setBuka} />
                      </Box>
                    )}
                    <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, flexWrap: 'wrap', gap: '12px', alignItems: { xs: 'stretch', sm: 'center' }, mb: '20px' }}>
                      <Box role="group" aria-label="Kelompok" sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px', maxWidth: '100%' }}>
                        {chips.map(([nilai, label]) => (
                          <ButtonBase
                            key={nilai}
                            aria-pressed={saring === nilai}
                            onClick={() => pilihSaring(nilai)}
                            sx={(theme) => {
                              const w = warnaDesain(theme);
                              const aktif = saring === nilai;
                              return {
                                flex: { xs: '1 1 40%', sm: '0 0 auto' }, minHeight: 44, px: { xs: '12px', sm: '16px' }, borderRadius: '8px', whiteSpace: 'nowrap',
                                border: '1px solid', borderColor: aktif ? 'primary.dark' : w.garis, bgcolor: aktif ? 'primary.dark' : w.kertas, color: aktif ? '#fff' : w.teksKuat,
                                fontFamily: HURUF_ISI, fontWeight: 600, fontSize: 14, '&.Mui-focusVisible': { outline: `2px solid ${w.merek}`, outlineOffset: 2 },
                              };
                            }}
                          >
                            {label}
                          </ButtonBase>
                        ))}
                      </Box>
                      <Box
                        component="label"
                        sx={(theme) => {
                          const w = warnaDesain(theme);
                          return {
                            flex: { xs: '0 0 auto', sm: '1 1 260px' }, display: 'flex', alignItems: 'center', gap: '10px', minHeight: 48, px: '14px', borderRadius: '12px',
                            border: `1px solid ${w.garis}`, bgcolor: w.kertas, color: w.redup, '&:focus-within': { borderColor: w.merek, boxShadow: `0 0 0 3px ${w.merek100}` },
                          };
                        }}
                      >
                        <IconSearch size={18} aria-hidden />
                        <InputBase
                          type="search"
                          value={cari}
                          onChange={(e) => setCari(e.target.value)}
                          placeholder="Cari nama, mapel, atau kelas"
                          inputProps={{ 'aria-label': 'Cari nama, mata pelajaran, atau kelas' }}
                          sx={{ flex: 1, minWidth: 0, fontSize: 14, fontFamily: HURUF_ISI }}
                        />
                      </Box>
                    </Box>
                    {tampil.length ? (
                      <Box>
                        <Typography role="status" sx={(theme) => ({ mb: '12px', fontSize: 13, color: warnaDesain(theme).redup })}>{tampil.length} orang</Typography>
                        <Box
                          component="ul"
                          sx={{
                            listStyle: 'none', m: 0, p: 0, display: 'grid', gap: { xs: '12px', sm: '16px' },
                            gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(auto-fill, minmax(min(100%, 208px), 1fr))' },
                            '@media (max-width:339px)': { gridTemplateColumns: 'minmax(0, 1fr)' },
                          }}
                        >
                          {tampil.map((o) => <KartuOrang key={o.id} orang={o} saring={saring} kelas={kelas} jam={jamHariIni(jadwalAnak, o)} onBuka={setBuka} />)}
                        </Box>
                      </Box>
                    ) : (
                      <Box sx={bingkaiKosong}>
                        {q ? (
                          <>
                            <Kosong ikon={IconSearch} judul="Tidak ada yang cocok">Coba nama, mata pelajaran, atau kelas lain.</Kosong>
                            <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                              <Button variant="outlined" onClick={() => setCari('')} sx={{ minHeight: 44, px: '20px', borderRadius: '12px', fontWeight: 600 }}>Hapus pencarian</Button>
                            </Box>
                          </>
                        ) : (
                          <Kosong ikon={IconUsers} judul="Belum ada data">Daftar muncul setelah sekolah mengisinya.</Kosong>
                        )}
                      </Box>
                    )}
                  </Box>
                )
              }
            </KeadaanPantau>
          </>
        )}
      </Box>
      {orangDibuka && (
        <DialogGuru orang={orangDibuka} anak={anak} siswaId={siswaId} hariIni={hariIni} urlJadwal={`${URL_WALI}/jadwal${anak ? `?anak=${encodeURIComponent(anak.id)}` : ''}`} onTutup={() => setBuka(null)} />
      )}
    </PageContainer>
  );
};

export default GuruStaffWali;
