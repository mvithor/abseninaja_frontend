import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconSchool } from '@tabler/icons-react';
import Dropdown from '../../admin-sekolah/dasbor/umum/Dropdown';
import BilahGalatBk from '../tampilan/BilahGalatBk';
import { FONT_ISI, FONT_JUDUL, KASAR_BK, LACI_BK, PONSEL_BK, useToken } from '../tampilan/tokenBk';
import SaklarAktif from './SaklarAktif';
import { gayaTombolTeks, kotakTim } from './gayaTim';
import { KosongTim, TombolAturKelas } from './potonganTim';
import { jumlahMurid, namaPendek } from './timUtil';

const TANPA_BK = '';
// Kolom guru BK selalu yang ketiga, ada atau tidak label "Belum ada guru" di kolom kedua.
const KOLOM_BK = { gridColumn: 3, [PONSEL_BK]: { gridColumn: 'auto' } };

/**
 * Panel kanan Tim BK: kelas sekolah per tingkat dengan guru BK penanggung jawab dipilih di barisnya. Bila satu anggota
 * dipilih di panel kiri, hanya kelasnya yang tampil, dan kepalanya memuat status akun serta "Atur kelas". Pengiriman
 * (tetapkan, pindahkan, atau lepas) diurus halaman pemakai lewat `onPilihBk`.
 */
const PetaKelas = ({
  kelas, anggota, terpilih, bolehKelola, sedangSimpan, sedangUbahStatus, galat, sedangMuatUlang, onCobaLagi,
  onPilihBk, onTampilkanSemua, onToggleAktif, onAturKelas,
}) => {
  const t = useToken();
  const tampil = terpilih ? kelas.filter((k) => k.bk?.id === terpilih.id) : kelas;
  const tingkatUrut = [...new Set(tampil.map((k) => k.tingkat || '-'))];
  const aktif = anggota.filter((a) => a.aktif);
  const nama = namaPendek(terpilih?.pegawai?.nama);

  if (galat) {
    return (
      <BilahGalatBk judul="Peta kelas belum bisa dimuat" onCobaLagi={onCobaLagi} sibuk={sedangMuatUlang}>
        {galat}
      </BilahGalatBk>
    );
  }

  return (
    <Box component="section" aria-label="Peta kelas" sx={{ ...kotakTim(t), p: '24px 28px 12px', [PONSEL_BK]: { p: '16px 16px 8px' } }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px 24px', mb: '8px' }}>
        <Box>
          <Box component="h2" sx={{ m: 0, font: `600 16px/1.5 ${FONT_JUDUL}`, color: t.t9 }}>
            {terpilih ? `Kelas ${nama}` : 'Peta kelas'}
          </Box>
          <Box component="p" sx={{ m: '4px 0 0', fontSize: 15, lineHeight: 1.6, color: t.t5 }}>
            {terpilih
              ? `${tampil.length} kelas · ${jumlahMurid(tampil)} murid binaan`
              : `${kelas.length} kelas · ${bolehKelola ? 'pilih guru BK langsung di tiap baris' : 'hanya koordinator yang dapat mengubah'}`}
          </Box>
        </Box>
        {terpilih && (
          <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '12px', [PONSEL_BK]: { width: '100%' } }}>
            {bolehKelola && (
              <>
                <SaklarAktif anggota={terpilih} sibuk={sedangUbahStatus} onUbah={onToggleAktif} />
                <TombolAturKelas nama={nama} onClick={() => onAturKelas(terpilih)} />
              </>
            )}
            <ButtonBase onClick={onTampilkanSemua} sx={{ ...gayaTombolTeks(t), [PONSEL_BK]: { ml: 'auto' }, [KASAR_BK]: { minHeight: 44 } }}>
              Tampilkan semua
            </ButtonBase>
          </Box>
        )}
      </Box>

      {kelas.length === 0 ? (
        <Box sx={{ p: '24px 12px', textAlign: 'center', fontSize: 14, color: t.t5 }}>
          Belum ada kelas pada tahun ajaran ini.
        </Box>
      ) : terpilih && tampil.length === 0 ? (
        <Box sx={{ p: '8px 0 12px' }}>
          <KosongTim
            icon={IconSchool}
            judul="Belum memegang kelas"
            aksiLabel={bolehKelola ? 'Atur kelas' : undefined}
            onAksi={() => onAturKelas(terpilih)}
            aksiUtama
          >
            {bolehKelola
              ? 'Pilih guru BK di baris kelas atau gunakan tombol Atur kelas.'
              : 'Anggota ini belum memegang kelas.'}
          </KosongTim>
        </Box>
      ) : (
        tingkatUrut.map((tingkat) => {
          const isi = tampil.filter((k) => (k.tingkat || '-') === tingkat);
          return (
            <Box component="section" key={tingkat} sx={{ mt: '24px' }}>
              <Box component="h3" sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px', m: '0 0 8px', font: `600 13px/1.5 ${FONT_JUDUL}`, color: t.t9 }}>
                Kelas {tingkat}
                <Box component="span" sx={{ font: `400 14px/1.5 ${FONT_ISI}`, color: t.t5 }}>
                  {isi.length} kelas · {jumlahMurid(isi)} murid
                </Box>
              </Box>
              <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                {isi.map((k, i) => (
                  <Box
                    component="li"
                    key={k.id}
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(0, 1fr) auto 240px',
                      alignItems: 'center',
                      gap: '16px',
                      py: '12px',
                      borderTop: i === 0 ? 0 : `1px solid ${t.garis}`,
                      borderRadius: '0px',
                      [LACI_BK]: { gridTemplateColumns: 'minmax(0, 1fr) auto 200px' },
                      [PONSEL_BK]: { gridTemplateColumns: 'minmax(0, 1fr)', gap: '8px', py: '14px' },
                    }}
                  >
                    <Box component="span" sx={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <Box component="b" sx={{ font: `600 14px/1.5 ${FONT_ISI}`, color: t.t9 }}>{k.nama}</Box>
                      <Box component="small" sx={{ fontSize: 14, lineHeight: 1.5, color: t.t5 }}>{k.jumlah_siswa || 0} murid</Box>
                    </Box>
                    {bolehKelola && !k.bk && (
                      <Box component="span" sx={{ font: `600 12px/1.4 ${FONT_ISI}`, color: t.t7, whiteSpace: 'nowrap' }}>
                        Belum ada guru
                      </Box>
                    )}
                    {bolehKelola ? (
                      <Box sx={{ minWidth: 0, ...KOLOM_BK }}>
                        <Dropdown
                          abaikanPilihUlang
                          id={`tm-kelas-${k.id}`}
                          label={`Guru BK untuk ${k.nama}`}
                          teks={k.bk ? namaPendek(k.bk.nama) : 'Belum ada guru'}
                          nonaktif={sedangSimpan}
                          opsi={[
                            { nilai: TANPA_BK, teks: 'Belum ada guru', dipilih: !k.bk },
                            ...aktif.map((a) => ({
                              nilai: a.id,
                              teks: namaPendek(a.pegawai?.nama),
                              // Menu selebar tombolnya; jumlah kelas di baris kedua supaya nama tidak patah per kata.
                              sub: `${a.kelas?.length || 0} kelas`,
                              dipilih: a.id === k.bk?.id,
                            })),
                          ]}
                          onPilih={(keId) => onPilihBk(k, keId)}
                          sxTombol={{ minHeight: 40, [KASAR_BK]: { minHeight: 44 } }}
                        />
                      </Box>
                    ) : (
                      <Box sx={{ fontSize: 14, color: k.bk ? t.t9 : t.t5, whiteSpace: 'nowrap', ...KOLOM_BK }}>
                        {k.bk ? namaPendek(k.bk.nama) : 'Belum ada guru'}
                      </Box>
                    )}
                  </Box>
                ))}
              </Box>
            </Box>
          );
        })
      )}
    </Box>
  );
};

PetaKelas.propTypes = {
  kelas: PropTypes.array.isRequired,
  anggota: PropTypes.array.isRequired,
  terpilih: PropTypes.object,
  bolehKelola: PropTypes.bool,
  sedangSimpan: PropTypes.bool,
  sedangUbahStatus: PropTypes.bool,
  galat: PropTypes.string,
  sedangMuatUlang: PropTypes.bool,
  onCobaLagi: PropTypes.func,
  onPilihBk: PropTypes.func.isRequired,
  onTampilkanSemua: PropTypes.func.isRequired,
  onToggleAktif: PropTypes.func.isRequired,
  onAturKelas: PropTypes.func.isRequired,
};

export default PetaKelas;
