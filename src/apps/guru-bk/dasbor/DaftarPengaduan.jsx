import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import {
  IconAlertTriangle,
  IconChevronRight,
  IconInbox,
  IconMessageDots,
  IconUser,
} from '@tabler/icons-react';
import { metaUrgensi, waktuRelatif } from 'src/components/pengaduan-bk/pengaduanConfig';
import { FONT_ISI, RADIUS, useToken } from '../tampilan/tokenBk';
import { BarisKlik, Kartu, KeadaanKosongBk, RangkaBaris, Tag, TautanKartu } from '../tampilan/potonganBk';
import GalatPanel from './GalatPanel';

/**
 * Pengaduan anonim yang masih aktif, paling mendesak di atas. Identitas pelapor tidak pernah ada
 * di data ini. Pengaduan darurat diberi bilah penanda di atas daftar (prototipe .bk-bn.dr).
 */
const DaftarPengaduan = ({ list, ringkasan, isLoading, onBuka, onLihatSemua, galat, onCobaLagi }) => {
  const t = useToken();
  const r = ringkasan || {};
  const darurat = r.darurat_aktif || 0;

  return (
    <Kartu
      judul="Pengaduan anonim"
      tandaJudul={r.baru > 0 ? <Tag nada="merek">{r.baru} baru</Tag> : null}
      keterangan={
        isLoading || galat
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
          }}
        >
          <Box sx={{ flex: '0 0 18px', display: 'flex', color: t.darurat }}>
            <IconAlertTriangle size={18} />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Box component="b" sx={{ color: t.t9 }}>
              {darurat} pengaduan darurat
            </Box>{' '}
            perlu ditangani hari ini.
          </Box>
          <TautanKartu onClick={onLihatSemua}>Tangani</TautanKartu>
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
        <KeadaanKosongBk icon={IconInbox} judul="Tidak ada pengaduan aktif">
          Pengaduan yang dikirim murid secara anonim akan muncul di sini.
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
                        {kode === 'darurat' ? (
                          <Tag nada="darurat" icon={IconAlertTriangle}>
                            {meta.label}
                          </Tag>
                        ) : kode === 'tinggi' ? (
                          <Tag nada="penanda" icon={IconAlertTriangle}>
                            {meta.label}
                          </Tag>
                        ) : (
                          <Tag nada="netral">{meta.label}</Tag>
                        )}
                        {p.menunggu_balasan && (
                          <Tag nada="merek" icon={IconMessageDots}>
                            Pesan baru
                          </Tag>
                        )}
                      </Box>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '2px 14px', fontSize: 14, color: t.t5 }}>
                        <span>{waktuRelatif(p.dibuat_pada)}</span>
                        <Box
                          component="span"
                          sx={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            ...(belumDitugaskan && { fontWeight: 600, color: t.t9, '& svg': { color: t.telat } }),
                          }}
                        >
                          {belumDitugaskan ? <IconAlertTriangle size={14} /> : <IconUser size={14} />}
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
  onBuka: PropTypes.func.isRequired,
  onLihatSemua: PropTypes.func.isRequired,
  galat: PropTypes.string,
  onCobaLagi: PropTypes.func,
};

export default DaftarPengaduan;
