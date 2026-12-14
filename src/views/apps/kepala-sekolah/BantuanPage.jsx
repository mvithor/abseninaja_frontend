// Bantuan dan Sumber Data menurut rancangan (teksnya teks web, bukan contoh rancangan): halaman statis. Penjelasan `cara_hitung` dari server diambil dari jawaban
// yang SUDAH ada di cache; halaman ini tidak memanggil server.
import { useQueryClient } from '@tanstack/react-query';
import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import { kunciKepsek } from 'src/apps/kepala-sekolah/apiKepalaSekolah';
import {
  TIDAK_DITAMPILKAN, definisiBantuan, kumpulCaraHitung,
} from 'src/apps/kepala-sekolah/aturanKepalaSekolah';
import { usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/hb.css';

const BELUM_DIMUAT = 'Belum dimuat. Buka layar terkait agar penjelasan dari server tampil di sini.';

const DAFTAR_BAGIAN = [
  ['bantuan-angka', 'Arti setiap angka'], ['bantuan-definisi', 'Definisi singkat'], ['bantuan-tidak', 'Yang sengaja tidak ditampilkan'],
];

const Bagian = ({ id, judul, children }) => (
  <section className="kt hb-main" aria-labelledby={id}>
    <div className="kx-hd"><Typography id={id} component="h2">{judul}</Typography></div>
    {children}
  </section>
);
Bagian.propTypes = { id: PropTypes.string.isRequired, judul: PropTypes.string.isRequired, children: PropTypes.node.isRequired };

export const BantuanPage = () => {
  const { userId, jabatanKecil } = usePenggunaKepsek();
  const queryClient = useQueryClient();
  // Membaca cache tanpa memicu pengambilan data.
  const topik = kumpulCaraHitung(userId ? queryClient.getQueriesData({ queryKey: kunciKepsek(userId) }) : []);

  return (
    <HalamanKepsek judul="Bantuan dan Sumber Data" keterangan={`Arti angka dan asal data dashboard ${jabatanKecil}`}>
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju">Bantuan dan Sumber Data</h1>
            <div className="kx-sub"><span>Arti setiap angka dan asal datanya</span></div>
          </div>
        </div>

        <div className="hb-b">
          <Box sx={{ display: 'grid', gap: '24px', minWidth: 0 }}>
            <Bagian id="bantuan-angka" judul="Arti setiap angka">
              <dl style={{ margin: 0 }}>
                {topik.map((t) => (
                  <div className="hb-en" key={t.kunci}>
                    <Typography component="dt" variant="subtitle2" fontWeight={600}>{t.judul}</Typography>
                    <Typography component="dd" variant="body2" sx={{ m: 0 }}>{t.cara ?? BELUM_DIMUAT}</Typography>
                    {t.sumber && (
                      <Typography component="dd" variant="caption" color="text.secondary" sx={{ m: 0, display: 'block' }}>
                        {`Sumber: ${t.sumber}`}
                      </Typography>
                    )}
                  </div>
                ))}
              </dl>
            </Bagian>

            <Bagian id="bantuan-definisi" judul="Definisi singkat">
              <dl style={{ margin: 0 }}>
                {definisiBantuan(jabatanKecil).map((d) => (
                  <div className="hb-en" key={d.kunci}>
                    <Typography component="dt" variant="subtitle2" fontWeight={600}>{d.judul}</Typography>
                    <Typography component="dd" variant="body2" sx={{ m: 0 }}>{d.isi}</Typography>
                  </div>
                ))}
              </dl>
            </Bagian>

            <Bagian id="bantuan-tidak" judul="Yang sengaja tidak ditampilkan">
              <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 1 }}>
                {TIDAK_DITAMPILKAN.map((teks) => <Typography key={teks} component="li" variant="body2">{teks}</Typography>)}
              </Box>
            </Bagian>
          </Box>

          <aside className="hb-toc" aria-label="Di halaman ini">
            <div className="kt">
              <b>Di halaman ini</b>
              <ul>{DAFTAR_BAGIAN.map(([id, judul]) => <li key={id}><a href={`#${id}`}>{judul}</a></li>)}</ul>
            </div>
          </aside>
        </div>
      </div>
    </HalamanKepsek>
  );
};

export default BantuanPage;
