import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconChevronDown, IconMoodSmile, IconUsers } from '@tabler/icons-react';
import { dimensiMeta } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { FONT_ISI, RADIUS, useToken } from '../tampilan/tokenBk';
import { AvatarInisialBk, ChipFaktor, Kartu, KeadaanKosongBk, RangkaBaris, TautanKartu, TombolKecil } from '../tampilan/potonganBk';
import GalatPanel from './GalatPanel';

/**
 * Murid prioritas pendampingan (>= 2 faktor perhatian). Klik nama membuka ringkasan faktor di
 * tempat; dari situ profil lengkap dan penjadwalan konseling bisa dibuka. Baris yang tidak punya
 * dimensi yang sedang disorot di grafik akan diredupkan.
 */
const DaftarPrioritas = ({ siswaList, isLoading, dimensiSorot = '', onProfil, onJadwalkan, onLihatSemua, adaPemetaan = true, galat, onCobaLagi }) => {
  const t = useToken();
  const [terbuka, setTerbuka] = useState(null);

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
        <KeadaanKosongBk
          icon={IconUsers}
          judul="Belum ada murid yang dipetakan"
          aksiLabel="Isi pemetaan murid"
          onAksi={onLihatSemua}
        >
          Murid dengan 2 faktor perhatian atau lebih muncul di sini setelah pemetaan.
        </KeadaanKosongBk>
      ) : siswaList.length === 0 ? (
        <KeadaanKosongBk icon={IconMoodSmile} judul="Tidak ada murid prioritas">
          Belum ada murid dengan 2 faktor perhatian atau lebih di lingkup ini.
        </KeadaanKosongBk>
      ) : (
        <>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {siswaList.map((s) => {
              const buka = terbuka === s.id;
              const redup = Boolean(dimensiSorot) && !s.perhatian?.some((p) => p.dimensi === dimensiSorot);
              return (
                <Box
                  component="li"
                  key={s.id}
                  sx={{
                    p: '14px 12px',
                    mx: '-12px',
                    borderRadius: `${RADIUS}px`,
                    bgcolor: buka ? t.m50 : 'transparent',
                    opacity: redup ? 0.45 : 1,
                    transition: 'opacity .25s, background-color .14s',
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <AvatarInisialBk inisial={inisial(s.nama)} />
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
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box className="nama" sx={{ font: `600 14px/1.4 ${FONT_ISI}`, color: t.t9, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {s.nama}
                        </Box>
                        <Box sx={{ fontSize: 14, color: t.t5 }}>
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
                        sx={{ bgcolor: buka ? t.kertas : undefined }}
                      >
                        Jadwalkan
                      </TombolKecil>
                    )}
                  </Box>

                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px', mt: '10px', ml: { xs: 0, sm: '48px' } }}>
                    {(s.perhatian || []).map((p) => (
                      <ChipFaktor
                        key={p.dimensi}
                        icon={dimensiMeta(p.dimensi)?.icon}
                        aktif={dimensiSorot === p.dimensi}
                      >
                        {p.alasan || dimensiMeta(p.dimensi)?.label}
                      </ChipFaktor>
                    ))}
                  </Box>

                  {buka && (
                    <Box
                      sx={{
                        mt: '12px',
                        ml: { xs: 0, sm: '48px' },
                        p: '14px 16px',
                        borderRadius: `${RADIUS}px`,
                        bgcolor: t.kertas,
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
                      <TombolKecil onClick={() => onProfil(s)} sx={{ mt: '12px' }}>
                        Buka profil murid
                      </TombolKecil>
                    </Box>
                  )}
                </Box>
              );
            })}
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: '10px' }}>
            <TautanKartu onClick={onLihatSemua}>Lihat semua {siswaList.length} murid</TautanKartu>
          </Box>
        </>
      )}
    </Kartu>
  );
};

DaftarPrioritas.propTypes = {
  siswaList: PropTypes.array.isRequired,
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
