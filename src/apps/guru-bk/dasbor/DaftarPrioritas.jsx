import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconCheck, IconChevronDown, IconUsers } from '@tabler/icons-react';
import { dimensiMeta } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { FONT_ISI, PONSEL_BK, RADIUS, useToken } from '../tampilan/tokenBk';
import { AvatarInisialBk, ChipFaktor, Kartu, KeadaanKosongBk, RangkaBaris, TautanKartu, TombolKecil } from '../tampilan/potonganBk';
import GalatPanel from './GalatPanel';

const MAKS_TAMPIL = 4;

/**
 * Murid prioritas pendampingan (>= 2 faktor perhatian, rancangan .prw). Klik nama membuka ringkasan faktor di
 * tempat; dari situ profil lengkap bisa dibuka. Baris yang punya dimensi yang sedang disorot di grafik diberi
 * latar. `total`: jumlah seluruh murid prioritas pada lingkup, server hanya mengirim beberapa nama teratas.
 */
const DaftarPrioritas = ({ siswaList, total, isLoading, dimensiSorot = '', onProfil, onJadwalkan, onLihatSemua, adaPemetaan = true, galat, onCobaLagi }) => {
  const t = useToken();
  const [terbuka, setTerbuka] = useState(null);
  const jumlah = total ?? siswaList.length;

  return (
    <Kartu
      judul="Murid prioritas pendampingan"
      aksiLabel="Semua"
      onAksi={onLihatSemua}
      keterangan="Memiliki 2 faktor perhatian atau lebih. Klik nama untuk melihat ringkasan."
    >
      {isLoading ? (
        <RangkaBaris jumlah={3} tinggi={64} />
      ) : galat ? (
        <GalatPanel judul="Murid prioritas gagal dimuat" pesan={galat} onCobaLagi={onCobaLagi} />
      ) : !adaPemetaan ? (
        <KeadaanKosongBk icon={IconUsers} judul="Belum ada murid yang dipetakan" ringkas>
          Murid dengan 2 faktor perhatian atau lebih muncul di sini setelah pemetaan.
        </KeadaanKosongBk>
      ) : siswaList.length === 0 ? (
        <KeadaanKosongBk icon={IconCheck} judul="Tidak ada murid prioritas" ringkas>
          Tidak ada murid dengan 2 faktor perhatian atau lebih pada lingkup ini.
        </KeadaanKosongBk>
      ) : (
        <>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {siswaList.slice(0, MAKS_TAMPIL).map((s) => {
              const buka = terbuka === s.id;
              const disorot = Boolean(dimensiSorot) && Boolean(s.perhatian?.some((p) => p.dimensi === dimensiSorot));
              return (
                <Box
                  component="li"
                  key={s.id}
                  sx={{
                    p: '14px 12px',
                    mx: '-12px',
                    borderRadius: `${RADIUS}px`,
                    bgcolor: disorot ? t.m50 : 'transparent',
                    transition: 'background-color .25s',
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <ButtonBase
                      onClick={() => setTerbuka(buka ? null : s.id)}
                      aria-expanded={buka}
                      sx={{
                        flex: 1,
                        minWidth: 0,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        minHeight: 44,
                        textAlign: 'left',
                        borderRadius: `${RADIUS}px`,
                        '&:hover .nama': { textDecoration: 'underline' },
                      }}
                    >
                      <AvatarInisialBk inisial={inisial(s.nama)} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box className="nama" sx={{ font: `600 14px/1.4 ${FONT_ISI}`, color: t.t9, overflowWrap: 'anywhere' }}>
                          {s.nama}
                        </Box>
                        <Box sx={{ fontSize: 14, lineHeight: 1.5, color: t.t5 }}>
                          {s.kelas?.nama || '-'} · {s.perhatian?.length || 0} faktor perhatian
                        </Box>
                      </Box>
                      <Box sx={{ flex: '0 0 16px', color: t.t5, display: 'flex', transform: buka ? 'rotate(180deg)' : 'none', transition: 'transform .14s ease' }}>
                        <IconChevronDown size={16} />
                      </Box>
                    </ButtonBase>
                    {onJadwalkan && (
                      <TombolKecil
                        onClick={() => onJadwalkan(s)}
                        sx={{ flex: 'none', bgcolor: disorot ? t.kertas : t.m50, [PONSEL_BK]: { display: 'none' } }}
                      >
                        Jadwalkan
                      </TombolKecil>
                    )}
                  </Box>

                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px', m: '10px 0 0 48px', [PONSEL_BK]: { ml: 0 } }}>
                    {(s.perhatian || []).map((p) => (
                      <ChipFaktor key={p.dimensi} aktif={dimensiSorot === p.dimensi}>
                        {p.alasan || dimensiMeta(p.dimensi)?.label}
                      </ChipFaktor>
                    ))}
                  </Box>

                  {buka && (
                    <Box
                      sx={{
                        m: '12px 0 0 48px',
                        [PONSEL_BK]: { ml: 0 },
                        p: '14px 16px',
                        borderRadius: `${RADIUS}px`,
                        bgcolor: disorot ? t.kertas : t.kabut,
                        fontSize: 15,
                        lineHeight: 1.6,
                        color: t.t7,
                      }}
                    >
                      <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '4px 14px', m: 0 }}>
                        {(s.perhatian || []).map((p) => (
                          <Box key={p.dimensi} sx={{ display: 'contents' }}>
                            <Box component="dt" sx={{ color: t.t5 }}>
                              {dimensiMeta(p.dimensi)?.label || p.dimensi}
                            </Box>
                            <Box component="dd" sx={{ m: 0, color: t.t9 }}>
                              {p.alasan || '-'}
                            </Box>
                          </Box>
                        ))}
                      </Box>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px', mt: '12px' }}>
                        <TombolKecil onClick={() => onProfil(s)} sx={{ bgcolor: disorot ? t.m50 : t.kertas }}>
                          Buka profil murid
                        </TombolKecil>
                        {/* Di ponsel tombol baris disembunyikan rancangan; penjadwalan tetap bisa dari sini. */}
                        {onJadwalkan && (
                          <TombolKecil
                            onClick={() => onJadwalkan(s)}
                            sx={{ display: 'none', bgcolor: disorot ? t.m50 : t.kertas, [PONSEL_BK]: { display: 'inline-flex' } }}
                          >
                            Jadwalkan
                          </TombolKecil>
                        )}
                      </Box>
                    </Box>
                  )}
                </Box>
              );
            })}
          </Box>
          {jumlah > MAKS_TAMPIL && (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: '10px' }}>
              <TautanKartu onClick={onLihatSemua}>Lihat semua {jumlah} murid</TautanKartu>
            </Box>
          )}
        </>
      )}
    </Kartu>
  );
};

DaftarPrioritas.propTypes = {
  siswaList: PropTypes.array.isRequired,
  total: PropTypes.number,
  isLoading: PropTypes.bool,
  dimensiSorot: PropTypes.string,
  onProfil: PropTypes.func.isRequired,
  onJadwalkan: PropTypes.func,
  onLihatSemua: PropTypes.func.isRequired,
  adaPemetaan: PropTypes.bool,
  galat: PropTypes.string,
  onCobaLagi: PropTypes.func,
};

export default DaftarPrioritas;
