import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton } from '@mui/material';
import { IconClock, IconMessage } from '@tabler/icons-react';
import { metaUrgensi, waktuRelatif } from 'src/components/pengaduan-bk/pengaduanConfig';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { LabelStatusBk, Tag } from '../tampilan/potonganBk';
import {
  FONT_ISI, KASAR_BK, LACI_BK, PONSEL_BK, RADIUS, RADIUS_TAG, campurWarna, useToken,
} from '../tampilan/tokenBk';
import { STATUS_AKTIF, namaTanpaGelar, potongKata, tungguKartu } from './pengaduanUtil';

export const JUMLAH_KARTU_AWAL = 8;
const PANJANG_CUPLIKAN_KARTU = 96;
const NADA_URGENSI = { darurat: 'darurat', tinggi: 'penanda', normal: 'polos' };
const NADA_STATUS = { selesai: 'sukses', ditutup: 'redup' };

/** Tag urgensi (rancangan .ad-u): tulisan saja. */
export const TagUrgensi = ({ kode }) => (
  <Tag nada={NADA_URGENSI[kode] || 'polos'}>{metaUrgensi(kode || 'normal').label}</Tag>
);
TagUrgensi.propTypes = { kode: PropTypes.string };

/** Label status (rancangan .ad-s): tulisan saja. */
export const LabelStatusPengaduan = ({ kode, label }) => (
  <LabelStatusBk nada={NADA_STATUS[kode] || 'utama'}>{label}</LabelStatusBk>
);
LabelStatusPengaduan.propTypes = { kode: PropTypes.string, label: PropTypes.string };

const tataPapan = (jumlah) => ({
  display: 'grid',
  gridTemplateColumns: `repeat(${jumlah}, minmax(288px, 1fr))`,
  gap: '20px',
  overflowX: 'auto',
  pb: '8px',
  alignItems: 'start',
  position: 'relative',
  [LACI_BK]: { gridTemplateColumns: `repeat(${jumlah}, minmax(272px, 1fr))` },
  [PONSEL_BK]: { gridTemplateColumns: `repeat(${jumlah}, minmax(280px, 92%))` },
});

/** Rangka memuat (rancangan .ad-sks): tiga kartu, satu kolom di 1100px. */
export const RangkaPapan = () => {
  const t = useToken();
  const baris = ({ height = 14, ...sx } = {}) => (
    <Skeleton
      variant="rectangular"
      animation="wave"
      height={height}
      sx={{ borderRadius: `${RADIUS_TAG}px`, '@media (prefers-reduced-motion: reduce)': { '&::after': { animation: 'none' } }, ...sx }}
    />
  );
  return (
    <Box
      aria-busy="true"
      aria-label="Memuat pengaduan"
      sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '20px', [LACI_BK]: { gridTemplateColumns: '1fr' } }}
    >
      {[0, 1, 2].map((i) => (
        <Box key={i} sx={{ display: 'flex', flexDirection: 'column', gap: '12px', p: '20px', border: `1px solid ${t.garis}`, borderRadius: `${RADIUS}px`, bgcolor: t.kertas }}>
          {baris({ width: '50%' })}
          {baris({ height: 48 })}
          {baris()}
        </Box>
      ))}
    </Box>
  );
};

const KartuPengaduan = ({ p, terbuka, onBuka, onAmbil, bolehAmbil, sedangAmbil, onSeret, onSelesaiSeret }) => {
  const t = useToken();
  const kode = p.urgensi?.kode || 'normal';
  const daruratBaru = kode === 'darurat' && p.status?.kode === 'baru';
  const aktif = STATUS_AKTIF.includes(p.status?.kode);
  const tunggu = tungguKartu(p);
  const petugas = p.ditugaskan_ke?.nama;
  return (
    <Box
      component="li"
      draggable
      onDragStart={(e) => {
        e.dataTransfer?.setData('text/plain', p.id);
        onSeret(p);
      }}
      onDragEnd={onSelesaiSeret}
      sx={{
        border: `1px solid ${daruratBaru ? campurWarna(t.darurat, t.garis, 30) : t.garis}`,
        borderRadius: `${RADIUS}px`,
        bgcolor: daruratBaru ? campurWarna(t.darurat, t.kertas, 5) : t.kertas,
        '&:hover': { borderColor: t.m300 },
        ...(terbuka && { borderColor: t.m500, boxShadow: `inset 0 0 0 1px ${t.m500}`, '&:hover': { borderColor: t.m500 } }),
      }}
    >
      <ButtonBase
        onClick={() => onBuka(p)}
        aria-label={`Buka ${p.kode_tiket}, ${p.kategori?.label}`}
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          width: '100%',
          p: '16px 16px 12px',
          borderRadius: `${RADIUS}px ${RADIUS}px 0 0`,
          textAlign: 'left',
          font: `400 14px/1.6 ${FONT_ISI}`,
          cursor: 'grab',
          '&.Mui-focusVisible': { outline: `3px solid ${t.m300}`, outlineOffset: -3 },
        }}
      >
        <Box component="span" sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px 12px', mb: '8px' }}>
          <Box component="b" sx={{ font: `600 14px/1.5 ${FONT_ISI}`, color: t.t9 }}>{p.kategori?.label}</Box>
          <TagUrgensi kode={kode} />
        </Box>
        <Box
          component="span"
          sx={{ mb: '12px', fontSize: 14, lineHeight: 1.7, color: t.t7, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
        >
          {potongKata(p.cuplikan, PANJANG_CUPLIKAN_KARTU)}
        </Box>
        <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0 12px', fontSize: 13, lineHeight: 1.6, color: t.t5 }}>
          <span>
            {p.kode_tiket}
            {p.tingkat ? ` · Tingkat ${p.tingkat}` : ''}
          </span>
          <span>{waktuRelatif(p.dibuat_pada)}</span>
        </Box>
        {tunggu && (
          <Box
            component="small"
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              mt: '8px',
              fontSize: 13,
              lineHeight: 1.5,
              color: daruratBaru ? t.darurat : t.t5,
              fontWeight: daruratBaru ? 600 : 400,
              '& svg': { flex: '0 0 12px' },
            }}
          >
            <IconClock size={12} aria-hidden="true" />
            {tunggu}
          </Box>
        )}
      </ButtonBase>

      <Box
        onClick={() => onBuka(p)}
        sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px 12px', mx: '16px', pt: '12px', pb: '14px', borderTop: `1px solid ${t.garis}`, borderRadius: '0px', cursor: 'pointer' }}
      >
        <Box component="span" sx={{ whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '8px', minWidth: 0, fontSize: 14, lineHeight: 1.5, color: t.t7 }}>
          {petugas ? (
            <>
              <Box
                component="i"
                aria-hidden
                sx={{ flex: '0 0 24px', width: 24, height: 24, borderRadius: '8px', bgcolor: t.m100, color: t.m800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', font: `600 11px/1 ${FONT_ISI}` }}
              >
                {inisial(petugas)}
              </Box>
              {namaTanpaGelar(petugas)}
            </>
          ) : (
            'Belum ditugaskan'
          )}
        </Box>
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '12px' }}>
          {!petugas && aktif && bolehAmbil && (
            <ButtonBase
              onClick={(e) => {
                e.stopPropagation();
                onAmbil(p);
              }}
              disabled={sedangAmbil}
              sx={{
                minHeight: 32,
                px: '12px',
                border: `1px solid ${t.m500}`,
                borderRadius: '10px',
                bgcolor: t.kertas,
                color: t.m600,
                font: `600 13px/1 ${FONT_ISI}`,
                '&:hover': { bgcolor: t.m50 },
                '&.Mui-disabled': { opacity: 0.55 },
                [KASAR_BK]: { minHeight: 44, px: '16px' },
              }}
            >
              Ambil
            </ButtonBase>
          )}
          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: 14, color: t.t7 }}>
            <IconMessage size={14} aria-label="Jumlah pesan" />
            <Box component="b" sx={{ fontWeight: 600 }}>{p.jumlah_pesan ?? 0}</Box>
          </Box>
          {p.menunggu_balasan && (
            <Box component="em" sx={{ display: 'inline-flex', alignItems: 'center', gap: '6px', font: `600 12px/1.3 ${FONT_ISI}`, fontStyle: 'normal', color: t.m700, whiteSpace: 'nowrap' }}>
              <Box component="i" aria-hidden sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: t.m500 }} />
              Pesan baru
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
};

KartuPengaduan.propTypes = {
  p: PropTypes.object.isRequired,
  terbuka: PropTypes.bool,
  onBuka: PropTypes.func.isRequired,
  onAmbil: PropTypes.func.isRequired,
  bolehAmbil: PropTypes.bool,
  sedangAmbil: PropTypes.bool,
  onSeret: PropTypes.func.isRequired,
  onSelesaiSeret: PropTypes.func.isRequired,
};

/**
 * Papan pengaduan per status (rancangan .ad-bd). Kartu bisa diseret ke kolom lain (`onPindah`) untuk mengubah status.
 * Identitas pelapor tidak pernah ada di data ini; yang tampil hanya kode tiket dan tingkat kelas pelapor.
 */
const PapanPengaduan = ({
  kolom, perKolom, terbuka, onBuka, onAmbil, onPindah, bolehAmbil, sedangAmbil, semuaKartu, onTampilkanSemua,
}) => {
  const t = useToken();
  const [diseret, setDiseret] = useState(null);
  const [kolomTujuan, setKolomTujuan] = useState(null);
  const selesaiSeret = () => {
    setDiseret(null);
    setKolomTujuan(null);
  };

  return (
    <Box sx={tataPapan(kolom.length)}>
      {kolom.map((k) => {
        const isi = perKolom[k.kode] || [];
        const tampil = semuaKartu ? isi : isi.slice(0, JUMLAH_KARTU_AWAL);
        return (
          <Box
            component="section"
            key={k.kode}
            aria-label={`${k.label}, ${isi.length} pengaduan`}
            onDragOver={(e) => {
              if (!diseret) return;
              e.preventDefault();
              if (kolomTujuan !== k.kode) setKolomTujuan(k.kode);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setKolomTujuan(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              const p = diseret;
              selesaiSeret();
              if (p && p.status?.kode !== k.kode) onPindah(p, k.kode);
            }}
            sx={{
              minWidth: 0,
              p: '16px',
              borderRadius: `${RADIUS}px`,
              bgcolor: t.kabut,
              ...(kolomTujuan === k.kode && { outline: `2px dashed ${t.m400}`, outlineOffset: -2 }),
            }}
          >
            <Box component="header" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', p: '0 4px 16px', borderRadius: '0px' }}>
              <Box component="h3" sx={{ m: 0, fontSize: 14, lineHeight: 1.4 }}>
                <LabelStatusPengaduan kode={k.kode} label={k.label} />
              </Box>
              <Box
                component="span"
                sx={{ minWidth: 24, height: 24, px: '6px', borderRadius: `${RADIUS_TAG}px`, bgcolor: t.kertas, border: `1px solid ${t.garis}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', font: `600 12px/1 ${FONT_ISI}`, color: t.t7 }}
              >
                {isi.length}
              </Box>
            </Box>
            <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {tampil.length === 0 ? (
                <Box component="li" sx={{ p: '20px 12px', border: `1px dashed ${t.garis}`, borderRadius: `${RADIUS}px`, fontSize: 14, lineHeight: 1.6, color: t.t5, textAlign: 'center' }}>
                  Tidak ada pengaduan di sini
                </Box>
              ) : (
                tampil.map((p) => (
                  <KartuPengaduan
                    key={p.id}
                    p={p}
                    terbuka={p.id === terbuka}
                    onBuka={onBuka}
                    onAmbil={onAmbil}
                    bolehAmbil={bolehAmbil}
                    sedangAmbil={sedangAmbil}
                    onSeret={setDiseret}
                    onSelesaiSeret={selesaiSeret}
                  />
                ))
              )}
            </Box>
            {isi.length > tampil.length && (
              <ButtonBase
                onClick={onTampilkanSemua}
                sx={{ display: 'flex', width: '100%', minHeight: 40, mt: '12px', borderRadius: `${RADIUS}px`, color: t.m600, font: `600 13px/1 ${FONT_ISI}`, [KASAR_BK]: { minHeight: 44 } }}
              >
                Tampilkan {isi.length - tampil.length} lagi
              </ButtonBase>
            )}
          </Box>
        );
      })}
    </Box>
  );
};

PapanPengaduan.propTypes = {
  kolom: PropTypes.arrayOf(PropTypes.shape({ kode: PropTypes.string, label: PropTypes.string })).isRequired,
  perKolom: PropTypes.object.isRequired,
  terbuka: PropTypes.string,
  onBuka: PropTypes.func.isRequired,
  onAmbil: PropTypes.func.isRequired,
  onPindah: PropTypes.func.isRequired,
  bolehAmbil: PropTypes.bool,
  sedangAmbil: PropTypes.bool,
  semuaKartu: PropTypes.bool,
  onTampilkanSemua: PropTypes.func.isRequired,
};

export default PapanPengaduan;
