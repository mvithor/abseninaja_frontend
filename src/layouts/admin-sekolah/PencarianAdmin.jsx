import { forwardRef, useId, useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { Button, InputBase, styled } from '@mui/material';
import { IconSearch } from '@tabler/icons-react';
import { UKURAN, MEDIA } from '../../theme/admin/token.js';
import AvatarOrang from './AvatarOrang.jsx';
import { geser, menuDatar, susunHasil } from './pencarian.js';
import { tanpaGerak, transisiCepat } from './gayaBersama.js';
import useSumberPencarian from './useSumberPencarian.js';
import { mintaPindah } from '../../utils/penjagaPindah.js';

const Wadah = styled('div', { shouldForwardProp: (p) => p !== 'penuh' })(({ penuh }) => ({
  position: penuh ? 'static' : 'relative',
  display: 'flex',
  alignItems: 'center',
  gap: 4,
  width: penuh ? '100%' : UKURAN.cari,
  maxWidth: '100%',
  minWidth: 0,
}));
const Kolom = styled('div')(({ theme }) => {
  const w = theme.admin.warna;
  return {
    flex: 1,
    minWidth: 0,
    height: UKURAN.cariTinggi,
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '0 10px 0 14px',
    border: `1px solid ${w.garis}`,
    borderRadius: 12,
    color: w.tinta500,
    transition: transisiCepat,
    '&:focus-within': { borderColor: w.fokus, boxShadow: `0 0 0 3px ${w.cincinIsian}` },
    '& svg': { flexShrink: 0 },
    '& input': { fontSize: '0.875rem', color: w.tinta900, textOverflow: 'ellipsis' },
    '& input::placeholder': { color: w.tinta500, opacity: 1 },
    [`@media ${MEDIA.ponsel}`]: { '& input': { fontSize: '1rem' } },
    ...tanpaGerak,
  };
});
const Petunjuk = styled('kbd')(({ theme }) => ({
  flexShrink: 0,
  minWidth: 22,
  textAlign: 'center',
  fontFamily: theme.typography.fontFamily,
  fontSize: '0.75rem',
  lineHeight: '20px',
  border: `1px solid ${theme.admin.warna.garis}`,
  borderRadius: 6,
  color: theme.admin.warna.tinta500,
}));
const Panel = styled('div', { shouldForwardProp: (p) => p !== 'penuh' })(({ theme, penuh }) => ({
  position: 'absolute',
  top: penuh ? '100%' : 'calc(100% + 6px)',
  left: 0,
  width: penuh ? '100%' : UKURAN.cari,
  maxHeight: 'min(70vh, 480px)',
  overflowY: 'auto',
  zIndex: theme.zIndex.modal,
  padding: 8,
  backgroundColor: theme.admin.warna.kertas,
  border: `1px solid ${theme.admin.warna.garis}`,
  borderRadius: penuh ? '0 0 12px 12px' : 12,
  boxShadow: theme.admin.bayanganMenu,
  fontFamily: theme.typography.fontFamily,
}));
const JudulGrup = styled('div')(({ theme }) => ({
  padding: '8px 10px 4px', fontSize: '0.75rem', fontWeight: 600, color: theme.admin.warna.tinta500,
}));
const Pilihan = styled('div', { shouldForwardProp: (p) => p !== 'aktif' })(({ theme, aktif }) => ({
  minHeight: UKURAN.itemMenu,
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  padding: '4px 10px',
  borderRadius: 6,
  cursor: 'pointer',
  backgroundColor: aktif ? theme.admin.warna.kabut : 'transparent',
  outline: aktif ? `2px solid ${theme.admin.warna.fokus}` : 'none',
  outlineOffset: -2,
  '& strong': { fontSize: '0.875rem', fontWeight: 600, color: theme.admin.warna.tinta900 },
  '& span': { fontSize: '0.8125rem', color: theme.admin.warna.tinta500 },
}));
const BarisBerfoto = styled('div')({ display: 'flex', alignItems: 'center', gap: 10 });
const TeksBerfoto = styled('div')({ display: 'flex', flexDirection: 'column', minWidth: 0 });
const Catatan = styled('div')(({ theme }) => ({ padding: '8px 10px', fontSize: '0.8125rem', color: theme.admin.warna.tinta500 }));

/**
 * Kolom cari dan daftar hasil. `penuh`: pola ponsel (selebar bilah, dengan "Batal").
 * Panah memilih, Enter membuka, Esc menutup. Fokus tetap di kolom; pilihan ditunjuk lewat aria-activedescendant.
 */
const PencarianAdmin = forwardRef(function PencarianAdmin({ menuItems, portal = {}, penuh = false, onTutup }, ref) {
  // Portal yang hanya mencari menu memberi sumber kosong: tidak ada permintaan data. Portal dengan sumber sendiri boleh memberi
  // penyusun hasilnya (`susunHasil`), pintasan sebelum mengetik (`bukaKosong`, `judulKosong`), teks tanpa hasil, dan gaya daftar.
  const {
    useSumber = useSumberPencarian, hanyaMenu = false, teksCari = 'Cari murid, kelas, guru, atau menu',
    susunHasil: susun = susunHasil, bukaKosong = false, judulKosong, teksKosong, gayaPanel,
  } = portal;
  const navigate = useNavigate();
  const idDaftar = useId();
  const [kata, setKata] = useState('');
  const [terbuka, setTerbuka] = useState(false);
  const [fokus, setFokus] = useState(false);
  const [dipilih, setDipilih] = useState(null);
  const { kataTertunda, sumber } = useSumber(kata, { terbuka });
  const hasil = susun({ kata, kataTertunda, menu: menuDatar(menuItems), sumber, hanyaMenu });

  const tampil = terbuka && (bukaKosong || kata.trim() !== '');
  // Pilihan diingat per id: hasil yang menyusul tidak menggeser sorotan ke baris lain.
  const indeks = Math.max(0, hasil.datar.findIndex((item) => item.id === dipilih));
  const aktif = tampil ? hasil.datar[indeks] ?? null : null;
  const idOpsi = (item) => `${idDaftar}-${item.id}`;

  const ubah = (nilai) => {
    setKata(nilai);
    setTerbuka(true);
    setDipilih(null);
  };
  /** `kembalikanFokus`: dibatalkan (Batal atau Esc), bukan berpindah halaman. */
  const selesai = (kembalikanFokus) => {
    setKata('');
    setTerbuka(false);
    setDipilih(null);
    onTutup?.(kembalikanFokus);
  };
  const buka = (item) => {
    // Fokus dilepas dari kolom: halaman tujuan yang dipakai, dan "/" kembali berfungsi.
    if (typeof document !== 'undefined') document.activeElement?.blur?.();
    selesai(false);
    // Halaman yang punya isian belum dikirim menahan dulu.
    mintaPindah(() => navigate(item.href));
  };
  const pindah = (arah) => {
    const item = hasil.datar[geser(indeks, arah, hasil.datar.length)];
    if (!item) return;
    setDipilih(item.id);
    if (typeof document !== 'undefined') document.getElementById(idOpsi(item))?.scrollIntoView?.({ block: 'nearest' });
  };
  const tombol = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!tampil) setTerbuka(true);
      else pindah(e.key === 'ArrowDown' ? 1 : -1);
    } else if (e.key === 'Enter' && aktif) {
      e.preventDefault();
      buka(aktif);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (penuh) selesai(true);
      else if (tampil) setTerbuka(false);
      else {
        setKata('');
        e.target.blur();
      }
    }
  };

  return (
    <Wadah
      penuh={penuh}
      role="search"
      // Mode ponsel: Esc juga menutup saat fokus di "Batal". Kolom cari sudah menangani Esc-nya sendiri.
      onKeyDown={(e) => {
        if (!penuh || e.key !== 'Escape' || e.defaultPrevented) return;
        e.preventDefault();
        selesai(true);
      }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setTerbuka(false); }}
    >
      <Kolom>
        <IconSearch size={18} stroke={1.6} aria-hidden="true" />
        <InputBase
          fullWidth
          autoFocus={penuh}
          inputRef={ref}
          value={kata}
          placeholder={teksCari}
          onChange={(e) => ubah(e.target.value)}
          onFocus={() => { setFokus(true); setTerbuka(true); }}
          onBlur={() => setFokus(false)}
          onKeyDown={tombol}
          inputProps={{
            role: 'combobox',
            'aria-label': teksCari,
            'aria-expanded': tampil,
            'aria-controls': tampil ? idDaftar : undefined,
            'aria-autocomplete': 'list',
            'aria-activedescendant': aktif ? idOpsi(aktif) : undefined,
            autoComplete: 'off',
            enterKeyHint: 'search',
          }}
        />
        {!fokus && !penuh && <Petunjuk aria-hidden="true">/</Petunjuk>}
      </Kolom>
      {penuh && (
        <Button variant="text" onClick={() => selesai(true)} sx={{ flexShrink: 0, minHeight: 44 }}>Batal</Button>
      )}
      {tampil && (
        // preventDefault menjaga fokus di kolom saat hasil diklik.
        <Panel penuh={penuh} sx={gayaPanel} onMouseDown={(e) => e.preventDefault()}>
          <div id={idDaftar} role="listbox" aria-label="Hasil pencarian">
            {judulKosong && !kata.trim() && <JudulGrup aria-hidden="true">{judulKosong}</JudulGrup>}
            {hasil.grup.map((grup) => (
              <div key={grup.kunci} role="group" aria-label={grup.label}>
                <JudulGrup aria-hidden="true">{grup.label}</JudulGrup>
                {grup.item.map((item) => (
                  <Pilihan
                    key={item.id}
                    id={idOpsi(item)}
                    role="option"
                    aria-selected={aktif?.id === item.id}
                    aktif={aktif?.id === item.id}
                    onMouseEnter={() => setDipilih(item.id)}
                    onClick={() => buka(item)}
                  >
                    {'fotoUrl' in item ? (
                      <BarisBerfoto>
                        <AvatarOrang nama={item.judul} fotoUrl={item.fotoUrl} />
                        <TeksBerfoto>
                          <strong>{item.judul}</strong>
                          {item.keterangan && <span>{item.keterangan}</span>}
                        </TeksBerfoto>
                      </BarisBerfoto>
                    ) : (
                      <>
                        <strong>{item.judul}</strong>
                        {item.keterangan && <span>{item.keterangan}</span>}
                      </>
                    )}
                  </Pilihan>
                ))}
                {grup.galat.map((pesan) => <Catatan key={pesan} role="alert">{pesan}</Catatan>)}
              </div>
            ))}
          </div>
          <Catatan role="status">
            {hasil.memuat && 'Mencari...'}
            {!hasil.memuat && hasil.datar.length === 0 && hasil.grup.every((grup) => grup.galat.length === 0)
              && (teksKosong ? teksKosong(kata) : 'Tidak ada hasil.')}
          </Catatan>
        </Panel>
      )}
    </Wadah>
  );
});

PencarianAdmin.propTypes = {
  menuItems: PropTypes.array.isRequired, portal: PropTypes.object, penuh: PropTypes.bool, onTutup: PropTypes.func,
};

export default PencarianAdmin;
