import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase, InputBase, Menu, MenuItem } from '@mui/material';
import { IconCalendar, IconChevronDown, IconSearch } from '@tabler/icons-react';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import {
  JENIS_LAYANAN,
  KATEGORI_MASALAH,
  STATUS_PENANGANAN,
} from 'src/components/jurnal-bk/jurnalConfig';
import { FONT_ISI, RADIUS, RADIUS_TAG, useToken } from '../tampilan/tokenBk';
import { Segmen } from '../tampilan/potonganBk';

const STATUS = [
  { kode: '', label: 'Semua' },
  { kode: STATUS_PENANGANAN.TINDAK_LANJUT, label: 'Perlu tindak lanjut' },
  { kode: STATUS_PENANGANAN.DIRUJUK, label: 'Dirujuk' },
  { kode: STATUS_PENANGANAN.SELESAI, label: 'Selesai' },
];

// Rentang tanggal tetap kecil dan selebar 160 supaya muat di dalam menu pintasan.
// Batas atas memakai hari sekolah lewat maxDate, bukan batas bawaan yang mengikuti jam peramban.
const sxTanggal = { textField: { size: 'small', sx: { width: 160 } } };

const PINTASAN = [
  { label: 'Hari ini', hari: 0 },
  { label: '7 hari terakhir', hari: 6 },
  { label: '30 hari terakhir', hari: 29 },
  { label: '90 hari terakhir', hari: 89 },
];

/**
 * Tiga baris saringan Jurnal Harian (prototipe .jr-fl): tombol status berpenghitung dan pemilih
 * penulis di baris pertama, pencarian dan rentang tanggal di baris kedua, lalu dropdown layanan
 * dan kategori.
 *
 * Dropdown "Semua kelas" di prototipe belum dipasang: `GET /jurnal` belum menerima saringan kelas.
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
  dariTanggal,
  sampaiTanggal,
  batasHariIni,
  onPintasan,
  onRentang,
  jenisLayanan,
  kategori,
  onFilter,
}) => {
  const t = useToken();
  const [menu, setMenu] = useState(null);

  const gayaKontrol = {
    minHeight: 40,
    borderRadius: `${RADIUS}px`,
    border: `1px solid ${t.t4}`,
    bgcolor: t.kertas,
    color: t.t9,
    fontFamily: FONT_ISI,
    fontSize: 15,
    px: '14px',
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px 16px' }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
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
                  pl: '16px',
                  pr: n == null ? '16px' : '8px',
                  border: `1px solid ${aktif ? t.m300 : t.garis}`,
                  borderRadius: '8px',
                  bgcolor: aktif ? t.m100 : t.kertas,
                  color: aktif ? t.m800 : t.t7,
                  font: `600 13px/1 ${FONT_ISI}`,
                  '&:hover': { bgcolor: aktif ? t.m100 : t.kabut },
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
                      font: `600 12px/1.2 ${FONT_ISI}`,
                      textAlign: 'center',
                    }}
                  >
                    {n}
                  </Box>
                )}
              </ButtonBase>
            );
          })}
        </Box>
        <Segmen
          ariaLabel="Penulis catatan"
          opsi={[
            { nilai: 'semua', label: 'Semua BK' },
            { nilai: 'saya', label: 'Catatan saya' },
          ]}
          value={penulis || 'semua'}
          onChange={onPenulis}
        />
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 16px' }}>
        <Box sx={{ position: 'relative', flex: '1 1 280px', minWidth: 220 }}>
          <Box aria-hidden sx={{ position: 'absolute', left: 14, top: 11, color: t.t5, display: 'flex', pointerEvents: 'none' }}>
            <IconSearch size={18} />
          </Box>
          <InputBase
            value={cari}
            onChange={(e) => onCari(e.target.value)}
            placeholder="Cari murid, NIS, atau masalah"
            inputProps={{ 'aria-label': 'Cari murid, NIS, atau masalah' }}
            sx={{ ...gayaKontrol, width: '100%', pl: '40px' }}
          />
        </Box>
        <ButtonBase
          onClick={(e) => setMenu(e.currentTarget)}
          aria-haspopup="menu"
          aria-expanded={Boolean(menu)}
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '12px',
            minHeight: 40,
            pl: '14px',
            pr: '12px',
            border: `1px solid ${menu ? t.m500 : t.t4}`,
            borderRadius: '8px',
            bgcolor: t.kertas,
            color: t.t9,
            font: `600 14px/1.4 ${FONT_ISI}`,
            boxShadow: menu ? `0 0 0 3px ${t.m100}` : 'none',
            '&:hover': { bgcolor: t.kabut },
          }}
        >
          <IconCalendar size={18} style={{ color: t.t5 }} />
          <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
            {labelRentang}
          </Box>
          <IconChevronDown size={16} style={{ color: t.t5 }} />
        </ButtonBase>
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 16px' }}>
        {[
          { kunci: 'jenis_layanan', nilai: jenisLayanan, kosong: 'Semua layanan', opsi: JENIS_LAYANAN },
          { kunci: 'kategori', nilai: kategori, kosong: 'Semua kategori', opsi: KATEGORI_MASALAH },
        ].map((d) => (
          <CustomSelect
            key={d.kunci}
            value={d.nilai}
            onChange={(e) => onFilter({ [d.kunci]: e.target.value })}
            displayEmpty
            input={<InputBase sx={{ ...gayaKontrol, flex: '1 1 0', minWidth: 160 }} />}
            inputProps={{ 'aria-label': d.kosong }}
          >
            <MenuItem value="">{d.kosong}</MenuItem>
            {d.opsi.map((o) => (
              <MenuItem key={o.kode} value={o.kode}>
                {o.label}
              </MenuItem>
            ))}
          </CustomSelect>
        ))}
      </Box>

      <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)}>
        {PINTASAN.map((p) => (
          <MenuItem
            key={p.label}
            onClick={() => {
              onPintasan(p.hari);
              setMenu(null);
            }}
          >
            {p.label}
          </MenuItem>
        ))}
        <Box sx={{ display: 'flex', gap: '12px', p: '12px 16px 4px', borderTop: `1px solid ${t.garis}`, mt: '4px' }}>
          <PemilihTanggal
            label="Dari"
            value={dariTanggal}
            onChange={(d) => onRentang('dari', d)}
            maxDate={batasHariIni}
            fullWidth={false}
            slotProps={sxTanggal}
          />
          <PemilihTanggal
            label="Sampai"
            value={sampaiTanggal}
            onChange={(d) => onRentang('sampai', d)}
            maxDate={batasHariIni}
            fullWidth={false}
            slotProps={sxTanggal}
          />
        </Box>
      </Menu>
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
  dariTanggal: PropTypes.instanceOf(Date),
  sampaiTanggal: PropTypes.instanceOf(Date),
  batasHariIni: PropTypes.instanceOf(Date),
  onPintasan: PropTypes.func.isRequired,
  onRentang: PropTypes.func.isRequired,
  jenisLayanan: PropTypes.string,
  kategori: PropTypes.string,
  onFilter: PropTypes.func.isRequired,
};

export default SaringJurnal;
