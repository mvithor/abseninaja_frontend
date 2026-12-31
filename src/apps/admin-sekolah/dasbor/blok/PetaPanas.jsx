// Peta panas (hal 10): sel 31 x 28 berangka, satu perhentian Tab, panah menggeser, Enter atau ketukan membuka popover.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { Box, ButtonBase, Tooltip } from '@mui/material';
import { PERMUKAAN, TINTA } from '../../../../theme/admin/token.js';
import { angkaTanggal, hariPendek, judulTanggal } from '../aturan/waktu.js';
import { formatAngka } from '../sumber/muat.js';
import { LEGENDA_PETA, geserSel, tingkatWarna } from '../sumber/peta.js';
import LapisanPopover from '../umum/LapisanPopover.jsx';
import { PONSEL } from '../umum/layar.js';
import { huruf, hurufJudul, tombolKecil } from '../umum/rancangan.js';

const LANGKAH = [100, 200, 300, 400, 500];
// Angka tinta gelap di latar terang; tingkat tertinggi putih dan tebal.
const gayaTingkat = (tingkat) => (t) => ({
  bgcolor: t.admin.merek[LANGKAH[tingkat]],
  color: tingkat === 4 ? PERMUKAAN.kertas : TINTA[900],
  fontWeight: tingkat === 4 ? 600 : 400,
});

/** Peta kartu yang meregang: kepala tabel dan jarak baris paling renggang (sel 56 + jeda 32). */
const KEPALA_REGANG = 48;
const BARIS_REGANG = 88;

const sembunyi = { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' };

/** `diKaki`: legenda di kaki dialog (.hl tanpa jarak atas, tidak dipusatkan). */
export const LegendaPeta = ({ diKaki = false }) => (
  <Box
    sx={(t) => ({
      display: 'flex', alignItems: 'center', justifyContent: diKaki ? 'flex-start' : 'center', flexWrap: 'wrap', gap: '6px',
      mt: diKaki ? 0 : '12px', fontSize: '14px', color: t.admin.warna.tinta500,
      ...(diKaki && { [PONSEL]: { justifyContent: 'center', mb: '4px' } }),
    })}
  >
    <span>Sedikit</span>
    {LEGENDA_PETA.map((teks, tingkat) => (
      <Box
        key={teks}
        component="span"
        sx={[{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 20, borderRadius: '6px', fontSize: '13px' }, gayaTingkat(tingkat), { fontWeight: 400 }]}
      >
        {teks}
      </Box>
    ))}
    <span>Banyak</span>
  </Box>
);
LegendaPeta.propTypes = { diKaki: PropTypes.bool };

const BarisPop = ({ warna, label, nilai }) => (
  <Box sx={(t) => ({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', p: '8px 0', borderTop: `1px solid ${t.admin.warna.garis}`, borderRadius: 0, fontSize: '15px' })}>
    <span>
      <Box component="i" aria-hidden sx={(t) => ({ display: 'inline-block', width: 10, height: 10, borderRadius: '3px', mr: '8px', background: t.admin.status[warna] })} />
      {label}
    </span>
    <b>{nilai}</b>
  </Box>
);
BarisPop.propTypes = { warna: PropTypes.string.isRequired, label: PropTypes.string.isRequired, nilai: PropTypes.string.isRequired };

const hariRingkas = (tanggal) => `${hariPendek(tanggal)} ${angkaTanggal(tanggal)}`;

const IsiSel = ({ kelas, sel }) => {
  // Murid wajib hari itu; `jumlahMurid` adalah murid sekarang, hanya dipakai bila server belum mengirim murid wajib per sel.
  const penyebut = sel.muridWajib ?? kelas.jumlahMurid;
  let ringkas = `${formatAngka(sel.tidakHadir)}${penyebut !== null ? ` dari ${formatAngka(penyebut)}` : ''} murid tidak hadir`;
  if (sel.tidakHadir === null) ringkas = sel.kbm === false ? 'Tidak wajib hadir pada hari ini.' : 'Belum ada data.';
  return (
    <>
      <Box component="h3" sx={{ m: '0 0 2px', ...hurufJudul('15px') }}>{`${kelas.nama}, ${hariRingkas(sel.tanggal)}`}</Box>
      <Box sx={(t) => ({ fontSize: '14px', color: t.admin.warna.tinta500 })}>{ringkas}</Box>
      {sel.tidakHadir !== null && (
        <>
          <BarisPop warna="sakit" label="Sakit terkonfirmasi" nilai={formatAngka(sel.sakit)} />
          <BarisPop warna="izin" label="Izin terkonfirmasi" nilai={formatAngka(sel.izin)} />
          <BarisPop warna="alpa" label="Tanpa keterangan" nilai={formatAngka(sel.tanpaKeterangan)} />
        </>
      )}
      {!sel.lengkap && <Box sx={(t) => ({ mt: '8px', fontSize: '14px', color: t.admin.warna.tinta500 })}>Data hari ini belum lengkap.</Box>}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: '8px', mt: '12px' }}>
        <ButtonBase component={Link} to="/dashboard/admin-sekolah/absensi" sx={tombolKecil(false)}>Lihat murid di Absensi</ButtonBase>
      </Box>
    </>
  );
};
IsiSel.propTypes = { kelas: PropTypes.object.isRequired, sel: PropTypes.object.isRequired };

/** Tabel peta di dialog (.hm-lg): kolom kelas 64, total 64, kepala lengket, sel mengisi kolom. */
const petaBesar = (t) => {
  const w = t.admin.warna;
  return {
    width: '100%', tableLayout: 'fixed', borderCollapse: 'separate', borderSpacing: '4px', m: 0,
    '& thead th:first-of-type': { width: 64 },
    '& thead th': {
      position: 'sticky', top: 0, zIndex: 2, background: w.kertas, p: '8px 0 6px', boxShadow: `0 1px 0 ${w.garis}`, borderRadius: 0,
      textAlign: 'center', color: w.tinta500, ...huruf('12px', { fontWeight: 600, lineHeight: 1.25 }),
    },
    '& tbody th': {
      width: 64, p: '0 4px 0 0', textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
      color: w.tinta700, ...huruf('12px', { fontWeight: 600, lineHeight: 1.25 }),
    },
    '& .jml': { width: 64, p: 0, textAlign: 'center', color: w.tinta500, ...huruf('12px', { fontWeight: 600, lineHeight: 1 }) },
    '& thead th.jml': { p: '8px 0 6px' },
    [PONSEL]: { minWidth: 430 },
  };
};

/** Sorotan baris dan kepala kolom saat sel ditunjuk. */
const sorotSel = (jumlahKolom) => (t) => ({
  '& tbody tr:hover th': { color: t.admin.warna.tinta900 },
  '& tbody tr:hover button:not(:hover)': { boxShadow: `0 0 0 1px ${t.admin.merek[300]}` },
  ...Object.fromEntries(Array.from({ length: jumlahKolom }, (_v, i) => [
    `&:has(tbody td:nth-of-type(${i + 1}) button:hover) thead th:nth-of-type(${i + 2})`, { color: t.admin.warna.tinta900 },
  ])),
});

/** `regang`: peta kartu mengisi tinggi yang tersedia; baris berbagi sisanya sama rata dan sel ikut tinggi sampai batasnya. */
const PetaPanas = ({ hari, kelas, hariIni, judul, besar = false, regang = false }) => {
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
    <Box sx={{ overflowX: besar ? 'visible' : 'auto', borderRadius: 0, ...(regang && { flexGrow: 1, maxHeight: KEPALA_REGANG + kelas.length * BARIS_REGANG }) }}>
      <Box
        component="table"
        role="grid"
        onKeyDown={tombol}
        sx={[
          besar ? petaBesar : { width: '100%', borderCollapse: 'separate', borderSpacing: '4px', m: '0 -4px' },
          sorotSel(hari.length),
          regang && { height: '100%', borderSpacing: '4px 6px' },
        ]}
      >
        <Box component="caption" sx={sembunyi}>{judul}</Box>
        <thead>
          <tr>
            <Box component="th" scope="col" sx={{ p: 0 }}><Box component="span" sx={sembunyi}>Kelas</Box></Box>
            {hari.map((h) => (
              <Box
                component="th"
                scope="col"
                key={h.tanggal}
                className={h.tanggal === hariIni ? 'hari' : undefined}
                sx={(t) => ({
                  p: '0 0 4px', ...huruf('12px', { fontWeight: h.tanggal === hariIni ? 700 : 600, lineHeight: 1.25 }),
                  color: h.tanggal === hariIni ? t.admin.warna.tinta900 : t.admin.warna.tinta500,
                  // Kepala lengket di dialog memakai gaya tabelnya; hanya warna hari ini yang menimpa.
                  ...(besar && h.tanggal === hariIni && { '&&': { color: t.admin.warna.tinta900 } }),
                })}
              >
                {hariPendek(h.tanggal)}<br />{angkaTanggal(h.tanggal)}
              </Box>
            ))}
            {besar && <th scope="col" className="jml">{`${hari.length} hari`}</th>}
          </tr>
        </thead>
        <tbody>
          {kelas.map((k, i) => (
            <tr key={k.id}>
              <Box component="th" scope="row" title={besar ? k.nama : undefined} sx={besar ? undefined : { p: 0, pr: 0.5, textAlign: 'left', fontSize: '0.8125rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
                {k.nama}
              </Box>
              {k.harian.map((sel, j) => {
                const tingkat = tingkatWarna(sel.tidakHadir);
                const keadaanSel = sel.tidakHadir === null
                  ? (sel.kbm === false ? 'tidak wajib hadir' : 'belum ada data')
                  : `${sel.tidakHadir} murid tidak hadir`;
                return (
                  <Box component="td" key={sel.tanggal} sx={{ p: 0, textAlign: 'center' }}>
                    <Tooltip title={`${k.nama}, ${hariRingkas(sel.tanggal)}: ${keadaanSel}`} disableInteractive>
                      <ButtonBase
                        ref={(simpul) => simpulRef.current.set(`${i}:${j}`, simpul)}
                        tabIndex={i === baris && j === kolom ? 0 : -1}
                        aria-label={`${k.nama}, ${judulTanggal(sel.tanggal)}: ${keadaanSel}`}
                        aria-haspopup="dialog"
                        onClick={(e) => {
                          setAktif({ baris: i, kolom: j });
                          setBuka({ id: k.id, tanggal: sel.tanggal, anchor: e.currentTarget });
                        }}
                        sx={[
                          {
                            width: '100%', height: 28, borderRadius: '6px', fontVariantNumeric: 'tabular-nums',
                            ...huruf('14px', { lineHeight: 1 }),
                            ...(!besar && { maxWidth: 31, minWidth: 22, fontSize: '0.8125rem' }),
                            ...(regang && { height: '100%', minHeight: 28, maxHeight: 56 }),
                          },
                          tingkat === null
                            // Sel kosong bertanda (bukan 0): tidak wajib hadir atau belum ada data.
                            ? (t) => ({ border: `1px dashed ${t.admin.warna.garisKontrol}`, color: t.admin.warna.tinta500 })
                            : gayaTingkat(tingkat),
                          (t) => ({
                            '&:hover, &.Mui-focusVisible': { boxShadow: `0 0 0 2px ${t.admin.warna.tinta900}` },
                            ...(selBuka && buka.id === k.id && buka.tanggal === sel.tanggal && { '&&': { boxShadow: `0 0 0 2px ${t.admin.merek[800]}` } }),
                          }),
                        ]}
                      >
                        {tingkat === null ? '-' : sel.tidakHadir}
                      </ButtonBase>
                    </Tooltip>
                  </Box>
                );
              })}
              {besar && <td className="jml">{k.total === null ? '-' : formatAngka(k.total)}</td>}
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
  besar: PropTypes.bool,
  regang: PropTypes.bool,
};

export default PetaPanas;
