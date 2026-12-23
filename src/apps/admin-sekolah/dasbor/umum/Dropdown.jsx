// Dropdown kustom rancangan (makeDD): tombol, menu selebar tombol, cari opsional, judul kelompok, centang.
// `opsi`: { nilai, teks, kecil? (di kanan), sub? (di bawah nama), q? (teks cari), dipilih, nonaktif?, jenis? } dengan jenis 'opsi' (bawaan), 'grup' (judul kelompok yang
// bisa dipilih), atau 'judul' (judul kelompok saja). `tetapTerbuka(nilai)`: pilihan ganda tidak menutup menu.
// `abaikanPilihUlang`: seperti `select`, memilih lagi butir yang terpasang hanya menutup menu; pakai bila `onPilih`
// mengosongkan atau mengatur ulang sesuatu. Butir `bisaDiulang` (pembuka dialog) tetap memanggil `onPilih`.
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase, Popover, useTheme } from '@mui/material';
import { IconCheck, IconChevronDown, IconSearch } from '@tabler/icons-react';
import { PONSEL } from './layar.js';
import { huruf } from './rancangan.js';
import { saringOpsi, sorotAwal, sorotAwalan } from './opsiCari.js';
import { tetanggaFokus } from './fokus.js';

const TINGGI_DAFTAR = 240;
// Jeda antarhuruf yang masih dianggap satu ketikan; sama dengan `Select` MUI supaya semua daftar berperilaku sama.
const JEDA_KETIK = 500;
// Menu dengan subteks (mis. mapel di bawah nama guru) minimal selebar ini supaya nama tidak terlipat per huruf.
const LEBAR_MENU_SUB = 280;

const Centang = () => (
  <Box component="i" aria-hidden sx={(t) => ({ width: 16, display: 'flex', flex: 'none', color: t.admin.merek[600], visibility: 'var(--centang)' })}>
    <IconCheck size={16} stroke={2} />
  </Box>
);

const gayaBaris = (t, aktif) => ({
  display: 'flex', alignItems: 'center', gap: '10px', borderRadius: '6px',
  ...(aktif && { background: t.admin.warna.aktifLatar, color: t.admin.warna.aktifTeks }),
});

const layarLebar = () => globalThis.window?.innerWidth ?? 1024;

const Dropdown = ({
  id, label, teks, opsi, onPilih, tetapTerbuka, cari = false, teksCari = 'Cari', ganda = false, galat = false, keteranganId,
  nonaktif = false, fokusAwal = false, sxTombol, abaikanPilihUlang = false, tinggiOpsi = 40,
}) => {
  const theme = useTheme();
  const tombolRef = useRef(null);
  const daftarRef = useRef(null);
  const cariRef = useRef(null);
  const ketikRef = useRef({ teks: '', waktu: 0 });
  const spasiRef = useRef(false);
  const [posisi, setPosisi] = useState(null);
  const [kata, setKata] = useState('');
  const [aktif, setAktif] = useState(-1);
  const lanjutRef = useRef(null);
  const [pindah, setPindah] = useState(false);
  const tampil = saringOpsi(opsi, kata);
  const bisa = tampil.filter((o) => o.jenis !== 'judul' && !o.nonaktif);
  const sorot = bisa.length ? Math.min(Math.max(aktif, 0), bisa.length - 1) : -1;
  const idOpsi = (o) => `${id}-o-${o.nilai}`;

  const tutup = () => setPosisi(null);
  const buka = () => {
    const r = tombolRef.current?.getBoundingClientRect?.() ?? { left: 0, top: 0, bottom: 0, width: 0 };
    const tinggi = Math.min(TINGGI_DAFTAR, opsi.length * 40) + (cari ? 48 : 0) + 14;
    const layar = globalThis.window?.innerHeight ?? 0;
    const keAtas = r.bottom + 6 + tinggi > layar - 12 && r.top - tinggi - 6 > 12;
    setKata('');
    ketikRef.current = { teks: '', waktu: 0 };
    setPindah(false);
    setAktif(Math.max(0, opsi.filter((o) => o.jenis !== 'judul' && !o.nonaktif).findIndex((o) => o.dipilih)));
    const lebar = opsi.some((o) => o.sub) ? Math.min(Math.max(r.width, LEBAR_MENU_SUB), Math.max(r.width, layarLebar() - 16)) : r.width;
    setPosisi({ left: Math.max(8, Math.min(r.left, layarLebar() - lebar - 8)), top: keAtas ? r.top - 6 : r.bottom + 6, lebar, keAtas });
  };
  const pilih = (o) => {
    if (!(abaikanPilihUlang && o.dipilih && !o.bisaDiulang)) onPilih(o.nilai);
    if (!tetapTerbuka?.(o.nilai)) tutup();
  };
  const geser = (i) => {
    if (!bisa.length) return;
    const tujuan = (i + bisa.length) % bisa.length;
    setAktif(tujuan);
    daftarRef.current?.querySelector(`#${CSS.escape(idOpsi(bisa[tujuan]))}`)?.scrollIntoView({ block: 'nearest' });
  };
  // Huruf memindahkan sorotan; Spasi memilih seperti Enter, kecuali di tengah ketikan ("Karyawan s").
  const ketik = (huruf) => {
    const { teks: lama, waktu } = ketikRef.current;
    const lanjut = lama && Date.now() - waktu < JEDA_KETIK ? lama : '';
    if (huruf === ' ' && !lanjut) {
      if (sorot > -1) pilih(bisa[sorot]);
      return;
    }
    ketikRef.current = { teks: lanjut + huruf, waktu: Date.now() };
    const tujuan = sorotAwalan(bisa, sorot, lanjut + huruf);
    if (tujuan > -1) geser(tujuan);
  };
  const tombol = (e) => {
    // Di kolom cari, huruf dan Spasi milik kolom itu; pintasan peramban (Ctrl, Cmd, Alt) tidak diambil.
    if (!cari && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      ketik(e.key);
      return;
    }
    const aksi = {
      ArrowDown: () => geser(sorot + 1), ArrowUp: () => geser(sorot - 1), Home: () => geser(0), End: () => geser(bisa.length - 1),
      Enter: () => sorot > -1 && pilih(bisa[sorot]),
      // Tab dan Shift+Tab menutup menu lalu meneruskan fokus ke arah yang ditekan; Esc kembali ke pemicu.
      Tab: () => {
        lanjutRef.current = tetanggaFokus(tombolRef.current, e.shiftKey);
        setPindah(true);
        tutup();
      },
    }[e.key];
    if (!aksi) return;
    e.preventDefault();
    ketikRef.current = { teks: '', waktu: 0 };
    aksi();
  };
  const aktifId = sorot > -1 ? idOpsi(bisa[sorot]) : undefined;

  return (
    <>
      <ButtonBase
        ref={tombolRef}
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={Boolean(posisi)}
        aria-controls={posisi ? `${id}-daftar` : undefined}
        aria-label={`${label}: ${teks}`}
        aria-invalid={galat}
        aria-describedby={keteranganId}
        disabled={nonaktif}
        autoFocus={fokusAwal}
        onClick={buka}
        onKeyDown={(e) => {
          if (e.key === ' ') spasiRef.current = true;
          if (e.key !== 'ArrowDown' || posisi) return;
          e.preventDefault();
          buka();
        }}
        // Spasi yang memilih di daftar dilepas di atas pemicu; tanpa ini sebagian peramban menganggapnya klik dan membuka lagi.
        onKeyUp={(e) => {
          if (e.key !== ' ') return;
          if (!spasiRef.current) e.preventDefault();
          spasiRef.current = false;
        }}
        // `sxTombol`: ukuran pemicu mengikuti isian di halaman pemakai; panelnya tetap satu rupa.
        sx={[(t) => {
          const w = t.admin.warna;
          return {
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', width: '100%', minHeight: 44,
            p: '0 12px 0 14px', border: `1px solid ${galat ? t.admin.status.alpa : w.garisKontrol}`, borderRadius: '12px',
            background: w.kertas, color: w.tinta900, textAlign: 'left', ...huruf('14px', { lineHeight: 1.5 }),
            '&:hover': { borderColor: w.tinta700, background: w.kabut },
            '&[aria-expanded="true"]': { borderColor: w.fokus, boxShadow: `0 0 0 3px ${w.cincinIsian}`, background: w.kertas },
            '&[aria-expanded="true"] svg': { transform: 'rotate(180deg)' },
            '& svg': { flex: '0 0 18px', color: w.tinta500 },
            '&.Mui-disabled': { opacity: 0.55 },
            [PONSEL]: { minHeight: 40 },
          };
        }, ...(sxTombol ? [sxTombol] : [])]}
      >
        <Box component="span" sx={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', borderRadius: 0 }}>{teks}</Box>
        <IconChevronDown size={18} stroke={1.8} aria-hidden="true" />
      </ButtonBase>
      <Popover
        open={Boolean(posisi)}
        onClose={tutup}
        anchorReference="anchorPosition"
        anchorPosition={posisi ? { top: posisi.top, left: posisi.left } : undefined}
        transformOrigin={{ vertical: posisi?.keAtas ? 'bottom' : 'top', horizontal: 'left' }}
        transitionDuration={theme.admin?.kurangiGerak ? 0 : 120}
        marginThreshold={8}
        disableRestoreFocus={pindah}
        slotProps={{
          // `autoFocus` React tidak berlaku pada daftar (div), dan jebakan fokus dialog baru selesai sesudah menu masuk.
          transition: {
            onEntered: () => {
              (cari ? cariRef : daftarRef).current?.focus();
              // Daftar panjang dibuka pada pilihan yang sedang terpasang, seperti `select`.
              daftarRef.current?.querySelector?.('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' });
            },
            onExited: () => {
              lanjutRef.current?.focus();
              lanjutRef.current = null;
            },
          },
          paper: {
            sx: (t) => ({ width: posisi?.lebar, p: '6px', border: `1px solid ${t.admin.warna.garis}`, borderRadius: '12px' }),
          },
        }}
      >
        <Box onKeyDown={tombol}>
          {cari && (
            <Box
              sx={(t) => ({
                display: 'flex', alignItems: 'center', gap: '8px', m: '2px 2px 6px', p: '0 12px',
                border: `1px solid ${t.admin.warna.garisKontrol}`, borderRadius: '6px', color: t.admin.warna.tinta500,
                '&:focus-within': { borderColor: t.admin.warna.fokus, boxShadow: `0 0 0 3px ${t.admin.warna.cincinIsian}` },
              })}
            >
              <IconSearch size={16} stroke={1.6} aria-hidden="true" />
              <Box
                component="input"
                ref={cariRef}
                type="text"
                autoComplete="off"
                value={kata}
                placeholder={teksCari}
                role="combobox"
                aria-label={teksCari}
                aria-expanded="true"
                aria-autocomplete="list"
                aria-controls={`${id}-daftar`}
                aria-activedescendant={aktifId}
                onChange={(e) => {
                  setKata(e.target.value);
                  setAktif(sorotAwal(saringOpsi(opsi, e.target.value).filter((o) => o.jenis !== 'judul' && !o.nonaktif)));
                }}
                sx={(t) => ({
                  flex: 1, minWidth: 0, height: 40, border: 0, outline: 0, p: 0, background: 'transparent',
                  color: t.admin.warna.tinta900, ...huruf('14px'), [PONSEL]: { fontSize: '16px' },
                })}
              />
            </Box>
          )}
          <Box
            ref={daftarRef}
            id={`${id}-daftar`}
            role="listbox"
            tabIndex={-1}
            // Klik pada pilihan tidak memindahkan fokus dari kolom cari.
            onMouseDown={(e) => e.preventDefault()}
            aria-label={label}
            aria-multiselectable={ganda || undefined}
            aria-activedescendant={cari ? undefined : aktifId}
            sx={{ maxHeight: TINGGI_DAFTAR, overflow: 'auto', outline: 0, borderRadius: 0 }}
          >
            {tampil.map((o) => {
              if (o.jenis === 'judul') {
                return (
                  <Box key={o.nilai} role="presentation" sx={(t) => ({ p: '10px 10px 4px', borderRadius: 0, color: t.admin.warna.tinta500, ...huruf('12px', { fontWeight: 600, lineHeight: 1.4 }) })}>
                    {o.teks}
                  </Box>
                );
              }
              const i = bisa.indexOf(o);
              const grup = o.jenis === 'grup';
              return (
                <Box
                  key={o.nilai}
                  id={idOpsi(o)}
                  role="option"
                  aria-selected={o.dipilih}
                  aria-disabled={o.nonaktif || undefined}
                  onClick={o.nonaktif ? undefined : () => pilih(o)}
                  onMouseMove={o.nonaktif ? undefined : () => setAktif(i)}
                  sx={(t) => ({
                    '--centang': o.dipilih ? 'visible' : 'hidden',
                    cursor: o.nonaktif ? 'not-allowed' : 'pointer',
                    color: t.admin.warna.tinta900,
                    ...(grup
                      ? { p: '10px 10px 4px', color: t.admin.warna.tinta500, ...huruf('12px', { fontWeight: 600, lineHeight: 1.4 }) }
                      : { minHeight: tinggiOpsi, p: '0 10px', ...huruf('14px', { fontWeight: o.dipilih ? 600 : 400 }) }),
                    ...(o.nonaktif && { opacity: 0.55 }),
                    ...gayaBaris(t, i > -1 && i === sorot),
                  })}
                >
                  {o.sub ? (
                    <Box component="span" sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px', py: '6px', borderRadius: 0 }}>
                      <Box component="span" sx={{ overflowWrap: 'break-word', borderRadius: 0 }}>{o.teks}</Box>
                      <Box component="small" sx={(t) => ({ fontSize: '14px', fontWeight: 400, lineHeight: 1.4, color: t.admin.warna.tinta500 })}>{o.sub}</Box>
                    </Box>
                  ) : (
                    <Box component="span" sx={{ flex: 1, minWidth: 0, overflowWrap: 'break-word', borderRadius: 0 }}>{o.teks}</Box>
                  )}
                  {o.kecil && (
                    <Box component="small" sx={(t) => ({ fontSize: '14px', fontWeight: 400, color: t.admin.warna.tinta500, whiteSpace: 'nowrap' })}>
                      {o.kecil}
                    </Box>
                  )}
                  <Centang />
                </Box>
              );
            })}
          </Box>
          {tampil.length === 0 && (
            <Box sx={(t) => ({ p: '16px 10px', textAlign: 'center', fontSize: '15px', color: t.admin.warna.tinta500, borderRadius: 0 })}>
              Tidak ada hasil.
            </Box>
          )}
        </Box>
      </Popover>
    </>
  );
};

Dropdown.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  teks: PropTypes.string.isRequired,
  opsi: PropTypes.arrayOf(PropTypes.shape({
    nilai: PropTypes.string.isRequired,
    teks: PropTypes.string.isRequired,
    kecil: PropTypes.string,
    sub: PropTypes.string,
    q: PropTypes.string,
    dipilih: PropTypes.bool,
    nonaktif: PropTypes.bool,
    luas: PropTypes.bool,
    bisaDiulang: PropTypes.bool,
    jenis: PropTypes.oneOf(['opsi', 'grup', 'judul']),
  })).isRequired,
  onPilih: PropTypes.func.isRequired,
  tetapTerbuka: PropTypes.func,
  cari: PropTypes.bool,
  teksCari: PropTypes.string,
  ganda: PropTypes.bool,
  galat: PropTypes.bool,
  keteranganId: PropTypes.string,
  nonaktif: PropTypes.bool,
  fokusAwal: PropTypes.bool,
  sxTombol: PropTypes.oneOfType([PropTypes.object, PropTypes.func]),
  abaikanPilihUlang: PropTypes.bool,
  tinggiOpsi: PropTypes.number,
};

export default Dropdown;
