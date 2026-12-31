// "Kehadiran per kelas": saring tingkat, cari, dan urutan, semuanya di klien dari satu jawaban.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, ButtonBase } from '@mui/material';
import { IconSearch } from '@tabler/icons-react';
import { daftarTingkat, saringKelas } from '../sumber/peta.js';
import DialogDasbor from '../umum/DialogDasbor.jsx';
import Dropdown from '../umum/Dropdown.jsx';
import { huruf, hurufJudul, isianKotak } from '../umum/rancangan.js';
import { PONSEL } from '../umum/layar.js';
import PetaPanas, { LegendaPeta } from './PetaPanas.jsx';

const URUTAN = [
  { nilai: 'terbanyak', teks: 'Terbanyak tidak hadir' },
  { nilai: 'nama', teks: 'Urutan kelas' },
];
const BILANGAN = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh'];

const DialogSemuaKelas = ({ hari, kelas, hariIni, onTutup }) => {
  const [tingkatId, setTingkatId] = useState('');
  const [cari, setCari] = useState('');
  const [urut, setUrut] = useState('terbanyak');
  const tampil = saringKelas(kelas, { tingkatId, cari, urut });
  const lamaHari = `${BILANGAN[hari.length] ?? hari.length} hari belajar`;

  return (
    <DialogDasbor
      open
      onClose={onTutup}
      judul="Kehadiran per kelas"
      keterangan={`${kelas.length} kelas, ${lamaHari}. Angka: murid yang tidak hadir.`}
      lebar={760}
      kolom
      rataBawah
      kiri={<LegendaPeta diKaki />}
      utama={<Button variant="contained" onClick={onTutup}>Tutup</Button>}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px', m: '4px 0 12px', [PONSEL]: { flexWrap: 'wrap' } }}>
        <Box
          role="group"
          aria-label="Tingkat"
          sx={(t) => ({
            display: 'flex', gap: '2px', p: '3px', borderRadius: '12px', background: t.admin.warna.kabut, maxWidth: '100%', overflowX: 'auto',
            [PONSEL]: { width: '100%' },
          })}
        >
          {[{ id: '', nama: 'Semua' }, ...daftarTingkat(kelas).map((t) => ({ id: t.id, nama: `Kelas ${t.nama}` }))].map((pilihan) => (
            <ButtonBase
              key={pilihan.id}
              aria-pressed={tingkatId === pilihan.id}
              onClick={() => setTingkatId(pilihan.id)}
              sx={(t) => ({
                minHeight: 38, p: '0 12px', borderRadius: '6px', whiteSpace: 'nowrap', color: t.admin.warna.tinta700,
                ...huruf('13px', { fontWeight: 600, lineHeight: 1 }),
                '&:hover': { background: t.admin.merek[50] },
                '&[aria-pressed="true"]': { background: t.admin.warna.kertas, color: t.admin.merek[600], boxShadow: `0 0 0 1px ${t.admin.warna.garis}` },
                [PONSEL]: { minHeight: 34, p: '0 10px', fontSize: '12.5px', flex: '1 0 auto' },
              })}
            >
              {pilihan.nama}
            </ButtonBase>
          ))}
        </Box>
        <Box sx={{ position: 'relative', flex: 1, minWidth: 0, borderRadius: 0, [PONSEL]: { flex: '1 1 100%' } }}>
          <Box component="span" aria-hidden sx={(t) => ({ position: 'absolute', left: 12, top: 14, display: 'flex', color: t.admin.warna.tinta500, pointerEvents: 'none', [PONSEL]: { top: 12 } })}>
            <IconSearch size={16} stroke={1.6} />
          </Box>
          <Box
            component="input"
            type="text"
            autoComplete="off"
            placeholder="Cari kelas"
            aria-label="Cari kelas"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            sx={(t) => ({ ...isianKotak(t), pl: '36px' })}
          />
        </Box>
        <Box sx={{ flex: '0 0 210px', borderRadius: 0, [PONSEL]: { flex: '1 1 100%' } }}>
          <Dropdown
            id="kelas-urutan"
            label="Urutkan"
            teks={URUTAN.find((o) => o.nilai === urut).teks}
            opsi={URUTAN.map((o) => ({ ...o, dipilih: o.nilai === urut }))}
            onPilih={setUrut}
          />
        </Box>
      </Box>
      <Box
        sx={(t) => ({
          maxHeight: 400, overflow: 'auto', borderRadius: 0, borderTop: `1px solid ${t.admin.warna.garis}`,
          borderBottom: tampil.length ? `1px solid ${t.admin.warna.garis}` : 0,
          [PONSEL]: { maxHeight: '44vh' },
        })}
      >
        <PetaPanas hari={hari} kelas={tampil} hariIni={hariIni} judul={`Murid tidak hadir per kelas, ${lamaHari}`} besar />
        {tampil.length === 0 && (
          <Box role="status" sx={(t) => ({ p: '40px 0 32px', textAlign: 'center', color: t.admin.warna.tinta500, borderRadius: 0 })}>
            <Box component="b" sx={(t) => ({ display: 'block', m: '8px 0 2px', color: t.admin.warna.tinta900, ...hurufJudul('15px') })}>
              Tidak ada kelas yang cocok
            </Box>
            <span>Ubah tingkat atau kata pencarian.</span>
          </Box>
        )}
      </Box>
    </DialogDasbor>
  );
};

DialogSemuaKelas.propTypes = {
  hari: PropTypes.arrayOf(PropTypes.object).isRequired,
  kelas: PropTypes.arrayOf(PropTypes.object).isRequired,
  hariIni: PropTypes.string.isRequired,
  onTutup: PropTypes.func.isRequired,
};

export default DialogSemuaKelas;
