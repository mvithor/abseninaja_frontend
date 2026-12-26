import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconFilter } from '@tabler/icons-react';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import {
  JENIS_LAYANAN,
  KATEGORI_MASALAH,
  STATUS_PENANGANAN,
} from 'src/components/jurnal-bk/jurnalConfig';
import { FONT_ISI, KASAR_BK, LACI_BK, PONSEL_BK, RADIUS, RADIUS_TAG, useToken } from '../tampilan/tokenBk';
import InputCariBk from '../tampilan/InputCariBk';
import { TombolBatal } from '../tampilan/potonganBk';

const STATUS = [
  { kode: '', label: 'Semua' },
  { kode: STATUS_PENANGANAN.TINDAK_LANJUT, label: 'Perlu tindak lanjut' },
  { kode: STATUS_PENANGANAN.DIRUJUK, label: 'Dirujuk' },
  { kode: STATUS_PENANGANAN.SELESAI, label: 'Selesai' },
];

const PENULIS = [
  { nilai: 'semua', label: 'Semua BK' },
  { nilai: 'saya', label: 'Catatan saya' },
];

/**
 * Tiga baris saringan Jurnal Harian (rancangan .jr-fl): status berpenghitung dan penulis; pencarian dan rentang
 * tanggal; layanan, kategori, dan "Atur ulang". Di 720px baris ketiga dilipat di balik tombol Filter.
 *
 * Dropdown "Semua kelas" pada rancangan belum dipasang: `GET /jurnal` tidak menerima saringan kelas.
 */
const SaringJurnal = ({
  status,
  hitungStatus,
  onStatus,
  penulis,
  onPenulis,
  cari,
  onCari,
  labelRentang,
  pemilihRentang,
  jenisLayanan,
  kategori,
  onFilter,
  onAturUlang,
}) => {
  const t = useToken();
  const [dibuka, setDibuka] = useState(false);
  const aktifFilter = [jenisLayanan, kategori].filter(Boolean).length;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '16px', borderRadius: '0px', [PONSEL_BK]: { gap: '12px' } }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px 16px', borderRadius: '0px', [PONSEL_BK]: { flexDirection: 'column', alignItems: 'stretch', gap: '12px' } }}>
        <Box
          role="group"
          aria-label="Saring menurut status"
          sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px', borderRadius: '0px', [PONSEL_BK]: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' } }}
        >
          {STATUS.map((s) => {
            const aktif = status === s.kode;
            const n = hitungStatus[s.kode || 'semua'];
            return (
              <ButtonBase
                key={s.label}
                onClick={() => onStatus(s.kode)}
                aria-pressed={aktif}
                aria-label={`${s.label}${n == null ? '' : `: ${n} catatan`}`}
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '10px',
                  minHeight: 40,
                  p: n == null ? '0 16px' : '0 8px 0 16px',
                  border: `1px solid ${aktif ? t.m300 : t.garis}`,
                  borderRadius: '8px',
                  bgcolor: aktif ? t.m100 : t.kertas,
                  color: aktif ? t.m800 : t.t7,
                  font: `600 13px/1.3 ${FONT_ISI}`,
                  textAlign: 'left',
                  '&:hover': { bgcolor: aktif ? t.m100 : t.kabut },
                  [PONSEL_BK]: { justifyContent: 'space-between', gap: '6px', p: '0 8px 0 12px', fontSize: '14px' },
                  [KASAR_BK]: { minHeight: 44 },
                }}
              >
                {s.label}
                {n != null && (
                  <Box
                    component="b"
                    sx={{
                      minWidth: 28,
                      p: '4px 6px',
                      borderRadius: `${RADIUS_TAG}px`,
                      bgcolor: aktif ? t.kertas : t.kabut,
                      color: t.t9,
                      font: `600 12px/1 ${FONT_ISI}`,
                      textAlign: 'center',
                      [PONSEL_BK]: { minWidth: 24, p: '4px' },
                    }}
                  >
                    {n}
                  </Box>
                )}
              </ButtonBase>
            );
          })}
        </Box>
        <Box
          role="group"
          aria-label="Penulis catatan"
          sx={{ display: 'inline-flex', gap: '2px', p: '2px', border: `1px solid ${t.garis}`, borderRadius: `${RADIUS}px`, bgcolor: t.kertas, [PONSEL_BK]: { width: '100%' } }}
        >
          {PENULIS.map((o) => {
            const aktif = (penulis || 'semua') === o.nilai;
            return (
              <ButtonBase
                key={o.nilai}
                onClick={() => onPenulis(o.nilai)}
                aria-pressed={aktif}
                sx={{
                  minHeight: 40,
                  px: '16px',
                  borderRadius: '10px',
                  bgcolor: aktif ? t.m100 : 'transparent',
                  color: aktif ? t.m800 : t.t7,
                  font: `600 13px/1 ${FONT_ISI}`,
                  whiteSpace: 'nowrap',
                  '&:hover': { bgcolor: aktif ? t.m100 : t.kabut },
                  [PONSEL_BK]: { flex: '1 1 0', px: '8px' },
                  [KASAR_BK]: { minHeight: 44 },
                }}
              >
                {o.label}
              </ButtonBase>
            );
          })}
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 16px', borderRadius: '0px', [PONSEL_BK]: { gap: '12px' } }}>
        <InputCariBk
          value={cari}
          onChange={onCari}
          placeholder="Cari murid, NISN, atau masalah"
          sx={{ minWidth: 220, [PONSEL_BK]: { flex: '1 1 100%' } }}
        />
        <Box role="group" aria-label={`Periode catatan: ${labelRentang}`} sx={{ flex: 'none', minWidth: 0, borderRadius: '0px', [PONSEL_BK]: { flex: '1 1 0' } }}>
          {pemilihRentang}
        </Box>
        <ButtonBase
          onClick={() => setDibuka((v) => !v)}
          aria-expanded={dibuka}
          sx={{
            display: 'none',
            alignItems: 'center',
            gap: '8px',
            minHeight: 44,
            px: '16px',
            border: `1px solid ${dibuka ? t.m300 : t.t4}`,
            borderRadius: `${RADIUS}px`,
            bgcolor: dibuka ? t.m50 : t.kertas,
            color: dibuka ? t.m800 : t.t9,
            font: `600 13px/1 ${FONT_ISI}`,
            [PONSEL_BK]: { display: 'inline-flex' },
          }}
        >
          <IconFilter size={16} stroke={1.8} aria-hidden="true" />
          Filter
          {aktifFilter > 0 && (
            <Box component="b" sx={{ minWidth: 20, p: '3px 6px', borderRadius: `${RADIUS_TAG}px`, bgcolor: t.m500, color: '#fff', font: `600 11px/1.2 ${FONT_ISI}`, textAlign: 'center' }}>
              {aktifFilter}
            </Box>
          )}
        </ButtonBase>
      </Box>

      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '12px 16px',
          borderRadius: '0px',
          [PONSEL_BK]: { display: dibuka ? 'flex' : 'none', flexDirection: 'column', alignItems: 'stretch', gap: '12px' },
        }}
      >
        {[
          { kunci: 'jenis_layanan', label: 'Layanan', nilai: jenisLayanan, kosong: 'Semua layanan', opsi: JENIS_LAYANAN },
          { kunci: 'kategori', label: 'Kategori', nilai: kategori, kosong: 'Semua kategori', opsi: KATEGORI_MASALAH },
        ].map((d) => (
          <Box key={d.kunci} sx={{ flex: '1 1 0', minWidth: 160, borderRadius: '0px', [LACI_BK]: { flexBasis: 150, minWidth: 150 }, [PONSEL_BK]: { flex: 'none', width: '100%' } }}>
            <Dropdown
              abaikanPilihUlang
              id={`jr-saring-${d.kunci}`}
              label={d.label}
              teks={d.opsi.find((o) => o.kode === d.nilai)?.label ?? d.kosong}
              opsi={[{ kode: '', label: d.kosong }, ...d.opsi].map((o) => ({ nilai: o.kode, teks: o.label, dipilih: o.kode === (d.nilai || '') }))}
              onPilih={(nilai) => onFilter({ [d.kunci]: nilai })}
              sxTombol={{ minHeight: 40, fontSize: '15px' }}
            />
          </Box>
        ))}
        {onAturUlang && (
          <TombolBatal onClick={onAturUlang} sx={{ minHeight: 40, px: '12px', fontSize: '15px', [PONSEL_BK]: { alignSelf: 'flex-end' } }}>
            Atur ulang
          </TombolBatal>
        )}
      </Box>
    </Box>
  );
};

SaringJurnal.propTypes = {
  status: PropTypes.string,
  hitungStatus: PropTypes.object.isRequired,
  onStatus: PropTypes.func.isRequired,
  penulis: PropTypes.string,
  onPenulis: PropTypes.func.isRequired,
  cari: PropTypes.string,
  onCari: PropTypes.func.isRequired,
  labelRentang: PropTypes.string,
  pemilihRentang: PropTypes.node,
  jenisLayanan: PropTypes.string,
  kategori: PropTypes.string,
  onFilter: PropTypes.func.isRequired,
  /** Hanya diberikan bila ada saringan yang berbeda dari bawaan. */
  onAturUlang: PropTypes.func,
};

export default SaringJurnal;
