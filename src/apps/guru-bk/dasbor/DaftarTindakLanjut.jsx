import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { IconCheck, IconChevronRight, IconUsers } from '@tabler/icons-react';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { FONT_ISI, useToken } from '../tampilan/tokenBk';
import { AvatarInisialBk, BarisKlik, Kartu, KeadaanKosongBk, RangkaBaris, Tag, TautanKartu } from '../tampilan/potonganBk';
import TagTenggat from './TagTenggat';
import GalatPanel from './GalatPanel';

/** Catatan kelompok memakai ikon orang banyak, bukan inisial satu murid (rancangan .avt.grp). */
const AvatarCatatan = ({ siswa }) => {
  const t = useToken();
  return siswa.length > 1 ? (
    <Box
      aria-hidden
      sx={{ flex: '0 0 36px', height: 36, borderRadius: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: t.m200, color: t.m800 }}
    >
      <IconUsers size={18} stroke={1.8} />
    </Box>
  ) : (
    <AvatarInisialBk inisial={inisial(siswa[0]?.nama)} />
  );
};

AvatarCatatan.propTypes = { siswa: PropTypes.array.isRequired };

/**
 * Catatan penanganan yang masih menunggu tindak lanjut, tanggal terdekat di atas (rancangan .tj-i).
 * `belumSiap`: dasbor masih dalam penyiapan.
 */
const DaftarTindakLanjut = ({ list, total, isLoading, belumSiap = false, hariIni, onDetail, onLihatSemua, galat, onCobaLagi }) => {
  const t = useToken();
  const terlambat = list.filter((e) => e.tindak_lanjut?.tanggal && e.tindak_lanjut.tanggal < hariIni).length;

  return (
    <Kartu
      judul="Tindak lanjut penanganan"
      tandaJudul={terlambat > 0 ? <Tag>{terlambat} terlambat</Tag> : null}
      keterangan={
        !isLoading && !galat && list.length
          ? `${total} catatan menunggu tindak lanjut. Klik catatan untuk melihat rinciannya.`
          : undefined
      }
    >
      {isLoading ? (
        <RangkaBaris jumlah={4} tinggi={64} />
      ) : galat ? (
        <GalatPanel judul="Tindak lanjut gagal dimuat" pesan={galat} onCobaLagi={onCobaLagi} />
      ) : list.length === 0 ? (
        <KeadaanKosongBk icon={IconCheck} judul={belumSiap ? 'Belum ada tindak lanjut' : 'Semua tindak lanjut selesai'} ringkas>
          {belumSiap
            ? 'Tindak lanjut dari layanan konseling dicatat di sini.'
            : 'Tidak ada tindak lanjut yang menunggu pada lingkup ini.'}
        </KeadaanKosongBk>
      ) : (
        <>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {list.map((e) => {
              const siswa = e.siswa || [];
              const nama = siswa.map((s) => s.nama).join(', ');
              const kelas = [...new Set(siswa.map((s) => s.kelas?.nama).filter(Boolean))].join(', ');
              return (
                <Box component="li" key={e.id}>
                  <BarisKlik
                    onClick={() => onDetail(e)}
                    ariaLabel={`${nama}: ${e.judul}. Buka catatan`}
                    tinggiMin={64}
                  >
                    <AvatarCatatan siswa={siswa} />
                    <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <Box sx={{ font: `600 14px/1.4 ${FONT_ISI}`, color: t.t9, overflowWrap: 'anywhere' }}>{e.judul}</Box>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 8px', fontSize: 14, color: t.t7 }}>
                        <TagTenggat tanggal={e.tindak_lanjut?.tanggal} hariIni={hariIni} />
                        <span>
                          {[e.jenis_layanan?.label, e.kategori?.label].filter(Boolean).join(' · ')}
                        </span>
                      </Box>
                      <Box sx={{ fontSize: 14, color: t.t5, overflowWrap: 'anywhere' }}>
                        {[nama, kelas].filter(Boolean).join(' · ')}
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
  belumSiap: PropTypes.bool,
  hariIni: PropTypes.string.isRequired,
  onDetail: PropTypes.func.isRequired,
  onLihatSemua: PropTypes.func.isRequired,
  galat: PropTypes.string,
  onCobaLagi: PropTypes.func,
};

export default DaftarTindakLanjut;
