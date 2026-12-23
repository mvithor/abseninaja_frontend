import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { IconAlertTriangle, IconCalendar, IconChecks, IconChevronRight } from '@tabler/icons-react';
import { inisial, tanggalRingkas } from 'src/components/dashboard-guru-bk/bkUi';
import { FONT_ISI, useToken } from '../tampilan/tokenBk';
import { AvatarInisialBk, BarisKlik, Kartu, KeadaanKosongBk, RangkaBaris, Tag, TautanKartu } from '../tampilan/potonganBk';
import { telatHari } from './hitungBk';
import GalatPanel from './GalatPanel';

/**
 * Catatan penanganan yang masih menunggu tindak lanjut, tanggal terdekat di atas.
 * Yang sudah lewat memakai tag "Terlambat n hari" berwarna penanda (bukan merah tegas,
 * yang dicadangkan untuk pengaduan darurat).
 */
const DaftarTindakLanjut = ({ list, total, isLoading, hariIni, onDetail, onLihatSemua, galat, onCobaLagi }) => {
  const t = useToken();
  const terlambat = list.filter((e) => e.tindak_lanjut?.tanggal && e.tindak_lanjut.tanggal < hariIni).length;

  return (
    <Kartu
      judul="Tindak lanjut penanganan"
      tandaJudul={terlambat > 0 ? <Tag icon={IconAlertTriangle}>{terlambat} terlambat</Tag> : null}
      keterangan={
        isLoading
          ? undefined
          : list.length
            ? `${total} catatan menunggu tindak lanjut. Klik catatan untuk melihat rinciannya.`
            : undefined
      }
    >
      {isLoading ? (
        <RangkaBaris jumlah={4} tinggi={64} />
      ) : galat ? (
        <GalatPanel judul="Tindak lanjut gagal dimuat" pesan={galat} onCobaLagi={onCobaLagi} />
      ) : list.length === 0 ? (
        <KeadaanKosongBk icon={IconChecks} judul="Tidak ada tindak lanjut yang tertunda">
          Catatan penanganan yang perlu ditindaklanjuti akan muncul di sini.
        </KeadaanKosongBk>
      ) : (
        <>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {list.map((e) => {
              const nama = (e.siswa || []).map((s) => s.nama).join(', ');
              const tanggal = e.tindak_lanjut?.tanggal;
              const telat = tanggal ? telatHari(tanggal, hariIni) : 0;
              return (
                <Box component="li" key={e.id}>
                  <BarisKlik
                    onClick={() => onDetail(e)}
                    ariaLabel={`${nama}: ${e.judul}. Buka catatan`}
                    tinggiMin={64}
                  >
                    <AvatarInisialBk
                      inisial={inisial(e.siswa?.[0]?.nama)}
                      kelompok={(e.siswa || []).length > 1}
                    />
                    <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <Box sx={{ font: `600 14px/1.4 ${FONT_ISI}`, color: t.t9 }}>{e.judul}</Box>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 8px', fontSize: 14, color: t.t7 }}>
                        {!tanggal ? (
                          <Tag nada="netral" icon={IconCalendar}>
                            Tanpa tanggal
                          </Tag>
                        ) : telat > 0 ? (
                          <Tag icon={IconAlertTriangle}>
                            Terlambat {telat} hari
                          </Tag>
                        ) : (
                          <Tag nada="netral" icon={IconCalendar}>
                            {tanggalRingkas(tanggal)}
                          </Tag>
                        )}
                        <span>
                          {[e.jenis_layanan?.label, e.kategori?.label].filter(Boolean).join(' · ')}
                        </span>
                      </Box>
                      <Box sx={{ fontSize: 14, color: t.t5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {nama}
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
            <TautanKartu onClick={onLihatSemua}>Lihat semua</TautanKartu>
          </Box>
        </>
      )}
    </Kartu>
  );
};

DaftarTindakLanjut.propTypes = {
  list: PropTypes.array.isRequired,
  total: PropTypes.number,
  isLoading: PropTypes.bool,
  hariIni: PropTypes.string.isRequired,
  onDetail: PropTypes.func.isRequired,
  onLihatSemua: PropTypes.func.isRequired,
  galat: PropTypes.string,
  onCobaLagi: PropTypes.func,
};

export default DaftarTindakLanjut;
