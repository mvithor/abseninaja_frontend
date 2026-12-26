import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import {
  IconAlertTriangle,
  IconChevronRight,
  IconShieldLock,
  IconUser,
} from '@tabler/icons-react';
import { metaUrgensi, waktuRelatif } from 'src/components/pengaduan-bk/pengaduanConfig';
import { FONT_ISI, LACI_BK, RADIUS, useToken } from '../tampilan/tokenBk';
import { BarisKlik, Kartu, KeadaanKosongBk, RangkaBaris, Tag, TautanKartu } from '../tampilan/potonganBk';
import GalatPanel from './GalatPanel';

/**
 * Pengaduan anonim yang masih aktif, paling mendesak di atas. Identitas pelapor tidak pernah ada
 * di data ini. Pengaduan darurat diberi bilah penanda di atas daftar (rancangan .bk-bn.dr).
 * `belumSiap`: dasbor masih dalam penyiapan, jadi keadaan kosongnya menjelaskan fitur ini.
 */
const DaftarPengaduan = ({ list, ringkasan, isLoading, belumSiap = false, onBuka, onLihatSemua, galat, onCobaLagi }) => {
  const t = useToken();
  const r = ringkasan || {};
  const darurat = r.darurat_aktif || 0;

  return (
    <Kartu
      judul="Pengaduan anonim"
      tandaJudul={r.baru > 0 ? <Tag nada="merek">{r.baru} baru</Tag> : null}
      keterangan={
        isLoading || galat || (belumSiap && list.length === 0)
          ? undefined
          : `${r.aktif || 0} aktif · ${r.baru || 0} baru · ${r.menunggu_balasan || 0} menunggu balasan. Identitas pelapor dirahasiakan.`
      }
    >
      {darurat > 0 && (
        <Box
          role="note"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            mb: '14px',
            p: '12px 8px 12px 16px',
            borderRadius: `${RADIUS}px`,
            bgcolor: t.penanda,
            fontSize: 15,
            lineHeight: 1.5,
            color: t.t7,
            [LACI_BK]: { flexWrap: 'wrap', rowGap: 0 },
          }}
        >
          <Box sx={{ flex: '0 0 18px', display: 'flex', color: t.darurat }}>
            <IconAlertTriangle size={18} />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0, [LACI_BK]: { flexBasis: 'calc(100% - 40px)' } }}>
            <Box component="b" sx={{ color: t.t9 }}>
              {darurat} pengaduan darurat
            </Box>{' '}
            perlu ditangani hari ini.
          </Box>
          <Box sx={{ flex: 'none', [LACI_BK]: { ml: '30px' } }}>
            <TautanKartu onClick={onLihatSemua}>Tangani</TautanKartu>
          </Box>
        </Box>
      )}

      {isLoading ? (
        <RangkaBaris jumlah={3} tinggi={56} />
      ) : galat ? (
        <GalatPanel
          judul="Pengaduan gagal dimuat"
          pesan={`Status pengaduan darurat belum diketahui. ${galat}`}
          onCobaLagi={onCobaLagi}
        />
      ) : list.length === 0 ? (
        <KeadaanKosongBk
          icon={IconShieldLock}
          judul={belumSiap ? 'Belum ada pengaduan' : 'Tidak ada pengaduan aktif'}
          ringkas
        >
          {belumSiap
            ? 'Murid mengirim pengaduan tanpa nama. Identitas pelapor dirahasiakan.'
            : 'Pengaduan yang dikirim murid secara anonim akan muncul di sini.'}
        </KeadaanKosongBk>
      ) : (
        <>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {list.map((p) => {
              const kode = p.urgensi?.kode || 'normal';
              const meta = metaUrgensi(kode);
              const belumDitugaskan = !p.ditugaskan_ke?.nama;
              return (
                <Box component="li" key={p.id}>
                  <BarisKlik
                    onClick={() => onBuka(p)}
                    ariaLabel={`Pengaduan ${p.kategori?.label}, urgensi ${meta.label}. Buka rincian`}
                  >
                    <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 8px' }}>
                        <Box sx={{ font: `600 14px/1.4 ${FONT_ISI}`, color: t.t9 }}>{p.kategori?.label}</Box>
                        <Tag nada={kode === 'darurat' ? 'darurat' : kode === 'tinggi' ? 'penanda' : 'netral'}>
                          {meta.label}
                        </Tag>
                        {p.menunggu_balasan && <Tag nada="merek">Pesan baru</Tag>}
                      </Box>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '2px 14px', fontSize: 14, color: t.t5 }}>
                        <span>{waktuRelatif(p.dibuat_pada)}</span>
                        <Box
                          component="span"
                          sx={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            ...(belumDitugaskan && { fontWeight: 700, color: t.t9, '& svg': { color: t.telat } }),
                          }}
                        >
                          <IconUser size={14} />
                          {p.ditugaskan_ke?.nama || 'Belum ditugaskan'}
                        </Box>
                      </Box>
                    </Box>
                    <Box sx={{ flex: '0 0 16px', color: t.t5, display: 'flex' }}>
                      <IconChevronRight size={16} />
                    </Box>
                  </BarisKlik>
                </Box>
              );
            })}
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: '10px' }}>
            <TautanKartu onClick={onLihatSemua}>
              Lihat semua pengaduan{r.aktif ? ` (${r.aktif})` : ''}
            </TautanKartu>
          </Box>
        </>
      )}
    </Kartu>
  );
};

DaftarPengaduan.propTypes = {
  list: PropTypes.array.isRequired,
  ringkasan: PropTypes.object,
  isLoading: PropTypes.bool,
  belumSiap: PropTypes.bool,
  onBuka: PropTypes.func.isRequired,
  onLihatSemua: PropTypes.func.isRequired,
  galat: PropTypes.string,
  onCobaLagi: PropTypes.func,
};

export default DaftarPengaduan;
