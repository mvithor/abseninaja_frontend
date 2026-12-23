import PropTypes from 'prop-types';
import { Box, ButtonBase, InputBase, MenuItem, Skeleton, Switch } from '@mui/material';
import { IconFilter, IconSearch } from '@tabler/icons-react';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import { KATEGORI_MASALAH } from 'src/components/jurnal-bk/jurnalConfig';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { FONT_ISI, RADIUS, useToken } from '../tampilan/tokenBk';
import { Segmen, TombolKecil } from '../tampilan/potonganBk';

/**
 * Panel kiri Riwayat Murid (prototipe): pemilih lingkup, pencarian, saringan yang bisa dilipat,
 * lalu daftar murid binaan dengan jumlah penanganan dan penanda tindak lanjut terbuka.
 */
const DaftarMurid = ({
  rows,
  isLoading,
  terpilih,
  onPilih,
  isKoordinator,
  lingkup,
  onLingkup,
  cari,
  onCari,
  filterTerbuka,
  onToggleFilter,
  kelasId,
  daftarKelas,
  kategori,
  adaRiwayat,
  tindakLanjut,
  onFilter,
  gagal = false,
  onCobaLagi,
  halaman = 1,
  perHalaman,
  total = 0,
  sedangMuat = false,
  onHalaman,
}) => {
  const t = useToken();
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '12px', p: { xs: '16px', sm: '20px' }, minWidth: 0 }}>
      {isKoordinator && (
        <Segmen
          ariaLabel="Lingkup murid"
          penuhDiPonsel
          opsi={[
            { nilai: 'saya', label: 'Kelas saya' },
            { nilai: 'semua', label: 'Semua kelas' },
          ]}
          value={lingkup}
          onChange={onLingkup}
        />
      )}

      <Box sx={{ position: 'relative' }}>
        <Box aria-hidden sx={{ position: 'absolute', left: 14, top: 11, color: t.t5, display: 'flex', pointerEvents: 'none' }}>
          <IconSearch size={18} />
        </Box>
        <InputBase
          value={cari}
          onChange={(e) => onCari(e.target.value)}
          placeholder="Cari nama, NIS, atau kelas"
          inputProps={{ 'aria-label': 'Cari nama, NIS, atau kelas' }}
          sx={{ ...gayaKontrol, width: '100%', pl: '40px' }}
        />
      </Box>

      <ButtonBase
        onClick={onToggleFilter}
        aria-expanded={filterTerbuka}
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          minHeight: 40,
          borderRadius: `${RADIUS}px`,
          border: `1px solid ${filterTerbuka ? t.m300 : t.t4}`,
          bgcolor: filterTerbuka ? t.m50 : t.kertas,
          color: filterTerbuka ? t.m800 : t.t7,
          font: `600 13px/1 ${FONT_ISI}`,
        }}
      >
        <IconFilter size={16} /> Filter
      </ButtonBase>

      {filterTerbuka && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: '10px', p: '14px', borderRadius: `${RADIUS}px`, bgcolor: t.kabut }}>
          <CustomSelect variant="standard"
            value={kelasId}
            onChange={(e) => onFilter({ kelas: e.target.value })}
            displayEmpty
            input={<InputBase sx={{ ...gayaKontrol, width: '100%' }} />}
            inputProps={{ 'aria-label': 'Saring kelas' }}
          >
            <MenuItem value="">Semua kelas</MenuItem>
            {daftarKelas.map((k) => (
              <MenuItem key={k.id} value={String(k.id)}>
                {k.nama}
              </MenuItem>
            ))}
          </CustomSelect>
          <CustomSelect variant="standard"
            value={kategori}
            onChange={(e) => onFilter({ kategori: e.target.value })}
            displayEmpty
            input={<InputBase sx={{ ...gayaKontrol, width: '100%' }} />}
            inputProps={{ 'aria-label': 'Saring kategori masalah' }}
          >
            <MenuItem value="">Semua kategori masalah</MenuItem>
            {KATEGORI_MASALAH.map((k) => (
              <MenuItem key={k.kode} value={k.kode}>
                {k.label}
              </MenuItem>
            ))}
          </CustomSelect>
          {[
            { kunci: 'ada_riwayat', label: 'Hanya yang punya riwayat', nilai: adaRiwayat },
            { kunci: 'tindak_lanjut', label: 'Ada tindak lanjut terbuka', nilai: tindakLanjut },
          ].map((s) => (
            <Box key={s.kunci} component="label" sx={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: 14, color: t.t7, cursor: 'pointer' }}>
              <Switch
                size="small"
                checked={s.nilai}
                onChange={(e) => onFilter({ [s.kunci]: e.target.checked })}
              />
              {s.label}
            </Box>
          ))}
        </Box>
      )}

      {isLoading ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: '8px', mt: '4px' }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} variant="rounded" height={56} sx={{ borderRadius: `${RADIUS}px` }} />
          ))}
        </Box>
      ) : gagal ? (
        <Box sx={{ p: '24px 12px', textAlign: 'center', fontSize: 14, lineHeight: 1.6, color: t.t5 }}>
          <Box sx={{ mb: '10px' }}>Daftar murid gagal dimuat.</Box>
          <TombolKecil onClick={onCobaLagi}>Coba lagi</TombolKecil>
        </Box>
      ) : rows.length === 0 ? (
        <Box sx={{ p: '24px 12px', textAlign: 'center', fontSize: 14, lineHeight: 1.6, color: t.t5 }}>
          Tidak ada murid yang cocok dengan saringan.
        </Box>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
          {rows.map((r) => {
            const s = r.siswa || r;
            const aktif = terpilih === s.id;
            return (
              <Box component="li" key={s.id}>
                <ButtonBase
                  onClick={() => onPilih(s.id)}
                  aria-current={aktif ? 'true' : undefined}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    width: '100%',
                    p: '10px 12px',
                    borderRadius: `${RADIUS}px`,
                    textAlign: 'left',
                    bgcolor: aktif ? t.m50 : 'transparent',
                    '&:hover': { bgcolor: aktif ? t.m50 : t.kabut },
                  }}
                >
                  <Box
                    aria-hidden
                    sx={{ flex: '0 0 36px', height: 36, borderRadius: '18px', bgcolor: t.m100, color: t.m800, display: 'flex', alignItems: 'center', justifyContent: 'center', font: `600 12px/1 ${FONT_ISI}` }}
                  >
                    {inisial(s.nama)}
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ font: `600 14px/1.4 ${FONT_ISI}`, color: t.t9, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {s.nama}
                    </Box>
                    <Box sx={{ fontSize: 14, color: t.t5 }}>
                      {s.kelas?.nama || '-'} · {r.jumlah_penanganan ?? 0} penanganan
                    </Box>
                  </Box>
                  {r.tindak_lanjut_terbuka > 0 && (
                    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: 13, color: t.t5, whiteSpace: 'nowrap' }}>
                      <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: t.telat }} />
                      {r.tindak_lanjut_terbuka} tindak lanjut
                    </Box>
                  )}
                </ButtonBase>
              </Box>
            );
          })}
        </Box>
      )}

      {!gagal && (total > perHalaman || halaman > 1) && (
        <Box component="nav" aria-label="Halaman daftar murid" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', pt: '4px' }}>
          <Box sx={{ fontSize: 14, color: t.t5 }}>
            {sedangMuat
              ? 'Memuat...'
              : `Halaman ${halaman} dari ${Math.max(1, Math.ceil(total / perHalaman))} · ${total} murid`}
          </Box>
          <Box sx={{ display: 'flex', gap: '8px' }}>
            {halaman > 1 && (
              <TombolKecil onClick={() => !sedangMuat && onHalaman(halaman - 1)}>Sebelumnya</TombolKecil>
            )}
            {halaman * perHalaman < total && (
              <TombolKecil onClick={() => !sedangMuat && onHalaman(halaman + 1)}>Berikutnya</TombolKecil>
            )}
          </Box>
        </Box>
      )}
    </Box>
  );
};

DaftarMurid.propTypes = {
  rows: PropTypes.array.isRequired,
  isLoading: PropTypes.bool,
  terpilih: PropTypes.string,
  onPilih: PropTypes.func.isRequired,
  isKoordinator: PropTypes.bool,
  lingkup: PropTypes.string,
  onLingkup: PropTypes.func.isRequired,
  cari: PropTypes.string,
  onCari: PropTypes.func.isRequired,
  filterTerbuka: PropTypes.bool,
  onToggleFilter: PropTypes.func.isRequired,
  kelasId: PropTypes.string,
  daftarKelas: PropTypes.array,
  kategori: PropTypes.string,
  adaRiwayat: PropTypes.bool,
  tindakLanjut: PropTypes.bool,
  onFilter: PropTypes.func.isRequired,
  gagal: PropTypes.bool,
  onCobaLagi: PropTypes.func,
  halaman: PropTypes.number,
  perHalaman: PropTypes.number,
  total: PropTypes.number,
  sedangMuat: PropTypes.bool,
  onHalaman: PropTypes.func,
};

export default DaftarMurid;
