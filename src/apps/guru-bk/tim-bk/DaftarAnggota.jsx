import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconSearch, IconUsers } from '@tabler/icons-react';
import InputCariBk from '../tampilan/InputCariBk';
import { FONT_ISI, KASAR_BK, PONSEL_BK, RADIUS, RADIUS_TAG, useToken } from '../tampilan/tokenBk';
import { gayaTombolTeks, kotakTim } from './gayaTim';
import { AvatarTim, KosongTim } from './potonganTim';
import { jumlahMurid, namaPendek } from './timUtil';

const STATUS = [
  { nilai: 'semua', label: 'Semua' },
  { nilai: 'aktif', label: 'Aktif' },
  { nilai: 'nonaktif', label: 'Nonaktif' },
];

/** Saringan status (rancangan .kseg .tm-seg): wadah bergaris, opsi terpilih berisian merek lembut. */
const SaringStatus = ({ value, onChange }) => {
  const t = useToken();
  return (
    <Box
      role="group"
      aria-label="Status anggota"
      sx={{ display: 'flex', width: '100%', boxSizing: 'border-box', p: '2px', gap: '2px', border: `1px solid ${t.garis}`, borderRadius: `${RADIUS}px`, bgcolor: t.kertas }}
    >
      {STATUS.map((o) => {
        const aktif = o.nilai === value;
        return (
          <ButtonBase
            key={o.nilai}
            aria-pressed={aktif}
            onClick={() => onChange(o.nilai)}
            sx={{
              flex: '1 1 0',
              minHeight: 40,
              px: '14px',
              borderRadius: '10px',
              bgcolor: aktif ? t.m100 : 'transparent',
              color: aktif ? t.m800 : t.t7,
              font: `600 13px/1 ${FONT_ISI}`,
              whiteSpace: 'nowrap',
              '&:hover': { bgcolor: aktif ? t.m100 : t.kabut },
              [KASAR_BK]: { minHeight: 44 },
            }}
          >
            {o.label}
          </ButtonBase>
        );
      })}
    </Box>
  );
};

SaringStatus.propTypes = { value: PropTypes.string.isRequired, onChange: PropTypes.func.isRequired };

/**
 * Panel kiri Tim BK: pencarian, saringan status, dan daftar anggota. Memilih anggota menyaring peta kelas; mengelola
 * anggota (status dan kelas) dilakukan dari kepala peta kelas.
 */
const DaftarAnggota = ({
  anggota, total, cari, onCari, status, onStatus, onAturUlang, terpilihId, onPilih, bkSaya, bolehKelola, onTambah,
}) => {
  const t = useToken();
  const disaring = Boolean(cari.trim()) || status !== 'semua';

  return (
    <Box component="section" aria-label="Anggota Tim BK" sx={kotakTim(t)}>
      <Box sx={{ p: '20px 20px 12px', display: 'flex', flexDirection: 'column', gap: '12px', [PONSEL_BK]: { p: '16px 16px 8px' } }}>
        {/* Rancangan: 40px dan 15px juga di layar sempit; layar sentuh tetap 44px dan 16px (tanpa zoom iOS). */}
        <InputCariBk
          value={cari}
          onChange={onCari}
          placeholder="Cari nama, NIP, atau kelas"
          sx={{ flex: 'none', '& input': { [PONSEL_BK]: { minHeight: 40, fontSize: 15 }, [KASAR_BK]: { minHeight: 44, fontSize: 16 } } }}
        />
        <SaringStatus value={status} onChange={onStatus} />
        {disaring && (
          <ButtonBase onClick={onAturUlang} sx={{ ...gayaTombolTeks(t), [KASAR_BK]: { minHeight: 44 } }}>Atur ulang</ButtonBase>
        )}
      </Box>

      {anggota.length === 0 ? (
        <Box sx={{ p: '0 20px 20px' }}>
          {total === 0 ? (
            <KosongTim
              icon={IconUsers}
              judul="Belum ada anggota tim BK"
              aksiLabel={bolehKelola ? 'Tambah Anggota' : undefined}
              onAksi={onTambah}
              aksiUtama
            >
              Tambahkan guru BK agar tiap kelas punya penanggung jawab dan catatan penanganan bisa dibagi.
            </KosongTim>
          ) : (
            <KosongTim icon={IconSearch} judul="Tidak ada anggota yang cocok" aksiLabel="Atur ulang saringan" onAksi={onAturUlang}>
              Coba kata kunci lain atau atur ulang saringan untuk melihat semua anggota.
            </KosongTim>
          )}
        </Box>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: '0 12px 12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {anggota.map((a) => {
            const terpilih = a.id === terpilihId;
            const nama = namaPendek(a.pegawai?.nama);
            return (
              <Box component="li" key={a.id}>
                <ButtonBase
                  aria-pressed={terpilih}
                  onClick={() => onPilih(a.id)}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: 'auto minmax(0, 1fr) auto',
                    alignItems: 'center',
                    gap: '12px',
                    width: '100%',
                    p: '12px',
                    borderRadius: `${RADIUS}px`,
                    bgcolor: terpilih ? t.m50 : 'transparent',
                    textAlign: 'left',
                    '&:hover': { bgcolor: terpilih ? t.m50 : t.kabut },
                    '&.Mui-focusVisible': { outline: `2px solid ${t.m500}`, outlineOffset: '-2px' },
                    [KASAR_BK]: { minHeight: 44 },
                  }}
                >
                  <AvatarTim nama={nama} redup={!a.aktif} terpilih={terpilih} />
                  <Box component="span" sx={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                    {/* Lencana turun baris bila sempit, supaya nama tidak terpotong. */}
                    <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: '8px' }}>
                      <Box component="b" sx={{ minWidth: 0, font: `600 14px/1.5 ${FONT_ISI}`, color: t.t9, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {nama}
                      </Box>
                      {a.id === bkSaya && (
                        <Box component="span" sx={{ px: '6px', borderRadius: `${RADIUS_TAG}px`, bgcolor: t.m50, color: t.m800, font: `600 11px/18px ${FONT_ISI}`, whiteSpace: 'nowrap' }}>
                          Akun ini
                        </Box>
                      )}
                    </Box>
                    <Box component="small" sx={{ fontSize: 14, lineHeight: 1.5, color: t.t5 }}>
                      {a.aktif ? `${a.kelas?.length || 0} kelas · ${a.jumlah_siswa ?? jumlahMurid(a.kelas || [])} murid` : 'Nonaktif'}
                    </Box>
                  </Box>
                  <Box
                    component="span"
                    sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 24, px: '8px', borderRadius: `${RADIUS_TAG}px`, bgcolor: a.is_koordinator ? t.m100 : t.kabut, color: a.is_koordinator ? t.m800 : t.t7, font: `600 12px/1 ${FONT_ISI}`, whiteSpace: 'nowrap' }}
                  >
                    {a.is_koordinator ? 'Koordinator' : 'Anggota'}
                  </Box>
                </ButtonBase>
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
};

DaftarAnggota.propTypes = {
  anggota: PropTypes.array.isRequired,
  total: PropTypes.number.isRequired,
  cari: PropTypes.string.isRequired,
  onCari: PropTypes.func.isRequired,
  status: PropTypes.string.isRequired,
  onStatus: PropTypes.func.isRequired,
  onAturUlang: PropTypes.func.isRequired,
  terpilihId: PropTypes.string,
  onPilih: PropTypes.func.isRequired,
  bkSaya: PropTypes.string,
  bolehKelola: PropTypes.bool,
  onTambah: PropTypes.func.isRequired,
};

export default DaftarAnggota;
