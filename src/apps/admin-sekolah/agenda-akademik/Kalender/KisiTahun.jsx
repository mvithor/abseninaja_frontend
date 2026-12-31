// Tampilan Tahun: 12 kartu bulan (Januari sampai Desember). Dipakai bersama halaman admin sekolah (agenda) dan super
// admin (libur). Komponen ini hanya menggambar dan meneruskan pilihan; data, dialog, dan penyimpanan ada di halaman.
// Hari berisi tampil sebagai kotak berwarna sifat (latar tipis, titik di bawah angka) tanpa garis tepi; informasi
// tidak hanya lewat warna: titik dan warna dilengkapi jumlah di sudut kartu dan nama aksesibel tiap hari.
import {
  memo, useEffect, useMemo, useRef, useState,
} from 'react';
import PropTypes from 'prop-types';
import { Box, Button, CircularProgress, Skeleton, Typography } from '@mui/material';
import IkonStatus from './IkonStatus';
import { warnaKotakHari } from './gayaTahun';
import { pindahTanggal, tanggalAktif } from './rovingTahun';
import { warnaIkon } from './susunKalender';
import { HARI_SINGKAT, kisiTahun, warnaSifat } from './susunTahun';

// min(100%, 248px): satu kolom tidak pernah lebih lebar dari wadahnya (lebar sempit, zoom 200%).
const KOLOM_KARTU = 'repeat(auto-fill, minmax(min(100%, 248px), 1fr))';
// Satu objek tetap agar prop `sel` bawaan tidak berganti identitas tiap render (kartu di-memo).
const TANPA_SEL = Object.freeze({});

const gayaHari = (theme, { warna, hariIni, redup, libur }) => ({
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  justifySelf: 'center',
  width: '100%',
  maxWidth: 34,
  height: 30,
  p: 0,
  border: 0,
  borderRadius: '6px',
  font: 'inherit',
  fontSize: '0.8125rem',
  lineHeight: 1,
  cursor: 'pointer',
  // Warna dari gayaTahun.js (kontras diuji). Tanpa opacity: garis fokus dan ikon tidak ikut memudar.
  ...warnaKotakHari(theme.palette, { warna, hariIni, libur, redup }),
  ...(hariIni ? { fontWeight: 600 } : {}),
  '&:hover:not(:disabled)': {
    backgroundColor: hariIni ? theme.palette.primary.dark : (warna ? theme.palette[warna].light : theme.palette.action.hover),
    ...(warna && !hariIni ? { filter: 'brightness(0.95)' } : {}),
  },
  '&:focus-visible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: '1px' },
  '&:disabled': { cursor: 'default' },
});

const KerangkaTahun = ({ label }) => (
  <Box role="status" aria-busy="true" aria-label={label} sx={{ position: 'relative' }}>
    <Box sx={{ display: 'grid', gridTemplateColumns: KOLOM_KARTU, gap: 2 }}>
      {Array.from({ length: 12 }, (_, i) => <Skeleton key={i} variant="rectangular" height={220} sx={{ borderRadius: 2 }} />)}
    </Box>
    <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
      <CircularProgress aria-label={label} />
    </Box>
  </Box>
);

KerangkaTahun.propTypes = { label: PropTypes.string.isRequired };

const GalatTahun = ({ pesan, onCobaLagi }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, py: 6 }}>
    <Typography color="error" fontWeight={600} align="center" role="alert">{pesan}</Typography>
    <Button onClick={onCobaLagi}>Coba lagi</Button>
  </Box>
);

GalatTahun.propTypes = { pesan: PropTypes.string, onCobaLagi: PropTypes.func.isRequired };

// Diekspor hanya untuk uji sambungan; halaman memakai KisiTahun.
export const KartuBulan = memo(({
  tahun, bulan, hariIni, hari, sel, jumlah, satuan, terkunci, namaHari, onBukaBulan, onPilihHari,
}) => {
  const idJudul = `judul-bulan-${bulan.bulan}`;
  // Roving tabindex per kartu: hanya tanggal aktif yang menjadi perhentian Tab (dan judul bulan); sisanya -1. Pilihan
  // pemakai tinggal di kartu ini (tidak mengubah prop), jadi render ulang kartu lain dan `memo` tidak terganggu.
  const [pilihan, setPilihan] = useState(null);
  const aktif = tanggalAktif(bulan.hari, hariIni, pilihan);
  const kartu = useRef(null);
  // Tanggal tujuan gerak papan ketik; difokuskan sesudah render karena tombolnya baru boleh menerima fokus bila tabindex-nya sudah berganti.
  const fokusKe = useRef(null);
  useEffect(() => {
    const tujuan = fokusKe.current;
    if (!tujuan) return;
    fokusKe.current = null;
    kartu.current?.querySelector(`[data-ymd="${tujuan}"]`)?.focus();
  });
  const gerak = (e, ymd) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
    const tujuan = pindahTanggal(bulan.hari, ymd, e.key);
    if (tujuan === null) return;
    e.preventDefault();
    if (tujuan === ymd) return;
    fokusKe.current = tujuan;
    setPilihan(tujuan);
  };
  // Nama aksesibel dihitung ulang hanya bila fungsinya berganti (tahun atau penanda berubah), bukan tiap render.
  const namaTanggal = useMemo(() => bulan.hari.map((ymd) => namaHari(ymd)), [bulan, namaHari]);
  return (
    <Box
      component="section"
      ref={kartu}
      aria-labelledby={idJudul}
      sx={{ minWidth: 0, p: 1.5, borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper' }}
    >
      <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1, mb: 1 }}>
        <Typography component="h3" id={idJudul} variant="subtitle1" fontWeight={600} sx={{ m: 0 }}>
          <Box
            component="button"
            type="button"
            disabled={terkunci}
            aria-label={`${bulan.nama} ${tahun}, buka tampilan Bulan`}
            onClick={() => onBukaBulan(bulan.bulan)}
            sx={(theme) => ({
              p: 0, border: 0, bgcolor: 'transparent', font: 'inherit', color: 'inherit', cursor: 'pointer', borderRadius: '4px',
              '&:hover:not(:disabled)': { textDecoration: 'underline' },
              '&:focus-visible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: '2px' },
              '&:disabled': { cursor: 'default' },
            })}
          >
            {bulan.nama}
          </Box>
        </Typography>
        {jumlah > 0 ? <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>{`${jumlah} ${satuan}`}</Typography> : null}
      </Box>
      {/* Nama hari hanya penunjuk visual: tiap tombol hari sudah memuat nama hari lengkap. */}
      <Box aria-hidden="true" sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', mb: 0.5 }}>
        {HARI_SINGKAT.map((h) => (
          <Typography key={h} component="span" variant="caption" align="center" fontWeight={600} color="text.secondary">{h}</Typography>
        ))}
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', rowGap: 0.5 }}>
        {bulan.hari.map((ymd, i) => {
          const isi = hari[ymd];
          const penanda = sel[ymd] ?? {};
          const warna = isi ? warnaSifat(isi.sifat) : null;
          const sekarang = ymd === hariIni;
          return (
            <Box
              key={ymd}
              component="button"
              type="button"
              disabled={terkunci}
              data-ymd={ymd}
              tabIndex={ymd === aktif ? 0 : -1}
              aria-label={namaTanggal[i]}
              aria-current={sekarang ? 'date' : undefined}
              onClick={() => onPilihHari(ymd)}
              onFocus={() => setPilihan(ymd)}
              onKeyDown={(e) => gerak(e, ymd)}
              sx={(theme) => ({
                ...gayaHari(theme, {
                  warna, hariIni: sekarang, libur: penanda.libur, redup: penanda.luarSemester && !isi,
                }),
                ...(i === 0 ? { gridColumnStart: bulan.awal + 1 } : {}),
              })}
            >
              <span>{Number(ymd.slice(8))}</span>
              {isi ? (
                <Box
                  component="span"
                  aria-hidden="true"
                  sx={{
                    position: 'absolute', bottom: 3, left: '50%', width: 4, height: 4, ml: '-2px', borderRadius: '50%',
                    bgcolor: sekarang ? 'primary.contrastText' : warnaIkon(warna),
                  }}
                />
              ) : null}
              {penanda.khusus ? (
                <IkonStatus
                  nama="IconUsers"
                  warnaLangsung={sekarang ? 'primary.contrastText' : 'text.secondary'}
                  ukuran={9}
                  sx={{ position: 'absolute', top: 1, left: 1 }}
                />
              ) : null}
              {penanda.polaBermasalah ? (
                <IkonStatus
                  nama="IconAlertTriangle"
                  warna={sekarang ? undefined : 'warning'}
                  warnaLangsung={sekarang ? 'primary.contrastText' : undefined}
                  ukuran={9}
                  sx={{ position: 'absolute', top: 1, right: 1 }}
                />
              ) : null}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
});

KartuBulan.displayName = 'KartuBulan';

KartuBulan.propTypes = {
  tahun: PropTypes.number.isRequired,
  bulan: PropTypes.shape({
    bulan: PropTypes.string.isRequired, nama: PropTypes.string.isRequired, awal: PropTypes.number.isRequired, hari: PropTypes.array.isRequired,
  }).isRequired,
  hariIni: PropTypes.string.isRequired,
  hari: PropTypes.object.isRequired,
  sel: PropTypes.object.isRequired,
  jumlah: PropTypes.number.isRequired,
  satuan: PropTypes.string.isRequired,
  terkunci: PropTypes.bool.isRequired,
  namaHari: PropTypes.func.isRequired,
  onBukaBulan: PropTypes.func.isRequired,
  onPilihHari: PropTypes.func.isRequired,
};

/**
 * @param hari hasil `petaTahun().hari`: tanggal -> { entri, sifat }
 * @param jumlahBulan hasil `petaTahun().jumlahBulan`
 * @param sel penanda sel per tanggal (libur mingguan, di luar semester, pola); kosong untuk super admin
 * @param satuan kata di sudut kartu: 'agenda' atau 'libur'
 * @param namaHari fungsi tanggal -> nama aksesibel tombol hari; stabilkan (useCallback) agar kartu tidak dirender ulang
 * @param onBukaBulan dan onPilihHari juga harus stabil
 * @param terkunci seluruh tombol dimatikan (hasil belum pasti atau sedang mengirim)
 */
const KisiTahun = ({
  tahun, hariIni, hari, jumlahBulan, sel = TANPA_SEL, satuan = 'agenda', namaHari, terkunci = false, memuat = false, galat = '',
  labelMemuat, onCobaLagi, onBukaBulan, onPilihHari,
}) => {
  const bulan = useMemo(() => kisiTahun(tahun), [tahun]);

  if (galat) return <GalatTahun pesan={galat} onCobaLagi={onCobaLagi} />;
  if (memuat) return <KerangkaTahun label={labelMemuat} />;

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: KOLOM_KARTU, gap: 2 }}>
      {bulan.map((b) => (
        <KartuBulan
          key={b.bulan}
          tahun={tahun}
          bulan={b}
          hariIni={hariIni}
          hari={hari}
          sel={sel}
          jumlah={jumlahBulan[b.bulan] ?? 0}
          satuan={satuan}
          terkunci={terkunci}
          namaHari={namaHari}
          onBukaBulan={onBukaBulan}
          onPilihHari={onPilihHari}
        />
      ))}
    </Box>
  );
};

KisiTahun.propTypes = {
  tahun: PropTypes.number.isRequired,
  hariIni: PropTypes.string.isRequired,
  hari: PropTypes.object.isRequired,
  jumlahBulan: PropTypes.object.isRequired,
  sel: PropTypes.object,
  satuan: PropTypes.string,
  namaHari: PropTypes.func.isRequired,
  terkunci: PropTypes.bool,
  memuat: PropTypes.bool,
  galat: PropTypes.string,
  labelMemuat: PropTypes.string.isRequired,
  onCobaLagi: PropTypes.func.isRequired,
  onBukaBulan: PropTypes.func.isRequired,
  onPilihHari: PropTypes.func.isRequired,
};

export default KisiTahun;
