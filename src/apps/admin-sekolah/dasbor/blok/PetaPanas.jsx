// Peta panas (hal 10): sel 31 x 28 berangka, satu perhentian Tab, panah menggeser, Enter atau ketukan membuka popover.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase, Typography } from '@mui/material';
import { PERMUKAAN, TINTA } from '../../../../theme/admin/token.js';
import { angkaTanggal, hariPendek, judulTanggal } from '../aturan/waktu.js';
import { formatAngka } from '../sumber/muat.js';
import { LEGENDA_PETA, geserSel, tingkatWarna } from '../sumber/peta.js';
import LapisanPopover from '../umum/LapisanPopover.jsx';

const LANGKAH = [100, 200, 300, 400, 500];
// Angka tinta gelap di latar terang; tingkat tertinggi putih dan tebal.
const gayaTingkat = (tingkat) => (t) => ({
  bgcolor: t.admin.merek[LANGKAH[tingkat]],
  color: tingkat === 4 ? PERMUKAAN.kertas : TINTA[900],
  fontWeight: tingkat === 4 ? 700 : 400,
});

const sembunyi = { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' };

export const LegendaPeta = () => (
  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 0.5, mt: 1.5 }}>
    <Typography variant="caption" color="text.secondary">Sedikit</Typography>
    {LEGENDA_PETA.map((teks, tingkat) => (
      <Box key={teks} component="span" sx={[{ px: 0.5, borderRadius: '6px', fontSize: '0.8125rem' }, gayaTingkat(tingkat)]}>{teks}</Box>
    ))}
    <Typography variant="caption" color="text.secondary">Banyak</Typography>
  </Box>
);

const IsiSel = ({ kelas, sel }) => (
  <>
    <Typography variant="subtitle2">{kelas.nama}</Typography>
    <Typography variant="body2" color="text.secondary">{judulTanggal(sel.tanggal)}</Typography>
    {sel.tidakHadir === null ? (
      <Typography variant="body2" sx={{ mt: 1 }}>
        {sel.kbm === false ? 'Tidak wajib hadir pada hari ini.' : 'Belum ada data.'}
      </Typography>
    ) : (
      <Box component="dl" sx={{ m: 0, mt: 1 }}>
        {[
          ['Sakit', sel.sakit],
          ['Izin', sel.izin],
          ['Tanpa keterangan', sel.tanpaKeterangan],
          ['Tidak hadir', sel.tidakHadir],
        ].map(([label, nilai]) => (
          <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5, borderTop: '1px solid', borderColor: 'divider', borderRadius: 0 }}>
            <Typography variant="body2" component="dt">{label}</Typography>
            <Typography variant="subtitle2" component="dd" sx={{ m: 0 }}>{formatAngka(nilai)}</Typography>
          </Box>
        ))}
      </Box>
    )}
    {kelas.jumlahMurid !== null && (
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{`Murid di kelas ini: ${formatAngka(kelas.jumlahMurid)}`}</Typography>
    )}
    {!sel.lengkap && <Typography variant="body2" color="text.secondary">Data hari ini belum lengkap.</Typography>}
  </>
);
IsiSel.propTypes = { kelas: PropTypes.object.isRequired, sel: PropTypes.object.isRequired };

const PetaPanas = ({ hari, kelas, hariIni, judul }) => {
  const [aktif, setAktif] = useState({ baris: 0, kolom: 0 });
  const [buka, setBuka] = useState(null);
  const simpulRef = useRef(new Map());
  // Posisi aktif dijepit: saringan di dialog dapat memperpendek daftar.
  // Popover mengikuti kelas dan TANGGAL, bukan urutan kolom: bila sel itu sudah tidak ada, popover tertutup.
  const kelasBuka = buka && kelas.find((k) => k.id === buka.id);
  const selBuka = kelasBuka?.harian.find((h) => h.tanggal === buka.tanggal);
  const baris = Math.min(aktif.baris, kelas.length - 1);
  const kolom = Math.min(aktif.kolom, hari.length - 1);

  // Sel yang hilang menutup popover untuk seterusnya; kalau tidak, ia terbuka sendiri saat selnya muncul lagi.
  useEffect(() => {
    if (!buka || selBuka) return;
    setBuka(null);
    // Pemicunya sudah dilepas: fokus dikembalikan ke sel aktif sesudah popover selesai menutup.
    if (buka.anchor?.isConnected === false) setTimeout(() => simpulRef.current.get(`${baris}:${kolom}`)?.focus(), 0);
  }, [buka, selBuka, baris, kolom]);

  const tombol = (e) => {
    const tujuan = geserSel({ baris, kolom }, e.key, kelas.length, hari.length);
    if (!tujuan) return;
    e.preventDefault();
    setAktif(tujuan);
    simpulRef.current.get(`${tujuan.baris}:${tujuan.kolom}`)?.focus();
  };

  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Box component="table" role="grid" onKeyDown={tombol} sx={{ width: '100%', borderCollapse: 'separate', borderSpacing: '4px', m: '0 -4px' }}>
        <Box component="caption" sx={sembunyi}>{judul}</Box>
        <thead>
          <tr>
            <Box component="th" scope="col" sx={{ p: 0 }}><Box component="span" sx={sembunyi}>Kelas</Box></Box>
            {hari.map((h) => (
              <Box
                component="th"
                scope="col"
                key={h.tanggal}
                sx={(t) => ({
                  p: 0, fontSize: '0.75rem', lineHeight: 1.35,
                  fontWeight: h.tanggal === hariIni ? 700 : 600,
                  color: h.tanggal === hariIni ? t.admin.warna.tinta900 : t.admin.warna.tinta500,
                })}
              >
                {hariPendek(h.tanggal)}<br />{angkaTanggal(h.tanggal)}
              </Box>
            ))}
          </tr>
        </thead>
        <tbody>
          {kelas.map((k, i) => (
            <tr key={k.id}>
              <Box component="th" scope="row" sx={{ p: 0, pr: 0.5, textAlign: 'left', fontSize: '0.8125rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
                {k.nama}
              </Box>
              {k.harian.map((sel, j) => {
                const tingkat = tingkatWarna(sel.tidakHadir);
                const label = `${k.nama}, ${judulTanggal(sel.tanggal)}: ${sel.tidakHadir === null
                  ? (sel.kbm === false ? 'tidak wajib hadir' : 'belum ada data')
                  : `${sel.tidakHadir} murid tidak hadir`}`;
                return (
                  <Box component="td" key={sel.tanggal} sx={{ p: 0, textAlign: 'center' }}>
                    <ButtonBase
                      ref={(simpul) => simpulRef.current.set(`${i}:${j}`, simpul)}
                      tabIndex={i === baris && j === kolom ? 0 : -1}
                      aria-label={label}
                      aria-haspopup="dialog"
                      onClick={(e) => {
                        setAktif({ baris: i, kolom: j });
                        setBuka({ id: k.id, tanggal: sel.tanggal, anchor: e.currentTarget });
                      }}
                      sx={[
                        { width: '100%', maxWidth: 31, minWidth: 22, height: 28, borderRadius: '6px', fontSize: '0.8125rem', fontVariantNumeric: 'tabular-nums' },
                        tingkat === null
                          // Sel kosong bertanda (bukan 0): tidak wajib hadir atau belum ada data.
                          ? (t) => ({ border: `1px dashed ${t.admin.warna.garisKontrol}`, color: t.admin.warna.tinta500 })
                          : gayaTingkat(tingkat),
                      ]}
                    >
                      {tingkat === null ? '-' : sel.tidakHadir}
                    </ButtonBase>
                  </Box>
                );
              })}
            </tr>
          ))}
        </tbody>
      </Box>
      <LapisanPopover
        anchorEl={selBuka ? buka.anchor : null}
        onClose={() => setBuka(null)}
        label="Rincian kelas"
      >
        {selBuka && <IsiSel kelas={kelasBuka} sel={selBuka} />}
      </LapisanPopover>
    </Box>
  );
};

PetaPanas.propTypes = {
  hari: PropTypes.arrayOf(PropTypes.object).isRequired,
  kelas: PropTypes.arrayOf(PropTypes.object).isRequired,
  hariIni: PropTypes.string.isRequired,
  judul: PropTypes.string.isRequired,
};

export default PetaPanas;
