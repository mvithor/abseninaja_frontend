import PropTypes from 'prop-types';
import { Box, ButtonBase, InputBase, MenuItem, Skeleton, useMediaQuery, useTheme } from '@mui/material';
import {
  IconAlertTriangle,
  IconChevronRight,
  IconSearch,
  IconUsers,
  IconX,
} from '@tabler/icons-react';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import { dimensiMeta, teksNis } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { FONT_ISI, RADIUS, RADIUS_TAG, gayaKartu, useToken } from '../tampilan/tokenBk';
import { KeadaanKosongBk } from '../tampilan/potonganBk';

// Jarak ditulis dengan koma desimal: "16,5 km", bukan "16.5 km".
const angka = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });

const KOLOM = [
  { kunci: 'murid', label: 'Murid' },
  { kunci: 'ekonomi', label: 'Ekonomi' },
  { kunci: 'geografis', label: 'Geografis' },
  { kunci: 'kesehatan', label: 'Kesehatan' },
  { kunci: 'kendaraan', label: 'Kendaraan' },
  { kunci: 'ekskul', label: 'Ekstrakurikuler' },
  { kunci: 'faktor', label: 'Faktor perlu perhatian' },
];

/** Isi satu sel dimensi: nilai utama (tebal bila jadi faktor perhatian) dan baris keterangan. */
const isiDimensi = (s, kunci) => {
  switch (kunci) {
    case 'ekonomi':
      return { utama: s.ekonomi?.label, bawah: s.ekonomi?.bantuan?.length ? s.ekonomi.bantuan.join(', ') : null };
    case 'geografis':
      return {
        utama:
          s.geografis?.jarak_km != null
            ? `${angka.format(s.geografis.jarak_km)} km`
            : s.geografis?.label,
        bawah: s.geografis?.kecamatan,
      };
    case 'kesehatan':
      return { utama: s.kesehatan?.label, bawah: s.kesehatan?.kondisi?.length ? s.kesehatan.kondisi.join(', ') : null };
    case 'kendaraan':
      return { utama: s.kendaraan?.label, bawah: null };
    case 'ekskul':
      return {
        utama: s.ekskul?.daftar?.length ? s.ekskul.daftar.join(', ') : 'Tidak ikut',
        bawah: null,
      };
    default:
      return { utama: null, bawah: null };
  }
};

/**
 * Daftar murid beserta profil lima dimensinya (prototipe .pmt-card): bilah alat penyaring,
 * tabel lebar di layar besar, kartu dua kolom di ponsel, dan tombol "Tampilkan ... lagi"
 * sebagai pengganti penomoran halaman.
 */
const TabelPemetaan = ({
  siswaList,
  total,
  tampil,
  isLoading,
  isError,
  pesanGalat,
  cari,
  onCari,
  kelasId,
  daftarKelas,
  onKelas,
  urut,
  onUrut,
  saringan,
  onHapusSaringan,
  onDetail,
  onMuatLagi,
  lingkupSaya,
  judulKosong,
  memuatLagi,
  onCobaLagi,
}) => {
  const t = useToken();
  const ponsel = useMediaQuery(useTheme().breakpoints.down('md'));

  const gayaKontrol = {
    minHeight: 44,
    borderRadius: `${RADIUS}px`,
    border: `1px solid ${t.garis}`,
    bgcolor: t.kertas,
    color: t.t9,
    fontFamily: FONT_ISI,
    fontSize: 14,
    px: '14px',
  };

  const Faktor = ({ perhatian }) =>
    perhatian?.length ? (
      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
        {perhatian.map((p) => {
          const Icon = dimensiMeta(p.dimensi)?.icon;
          return (
            <Box
              key={p.dimensi}
              title={p.alasan}
              aria-label={p.alasan}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 28,
                height: 28,
                borderRadius: `${RADIUS_TAG}px`,
                bgcolor: t.penanda,
                '& svg': { color: t.telat },
              }}
            >
              {Icon ? <Icon size={16} /> : '!'}
            </Box>
          );
        })}
      </Box>
    ) : (
      <Box component="span" sx={{ fontSize: 15, color: t.t5 }}>
        Tidak ada
      </Box>
    );
  Faktor.propTypes = { perhatian: PropTypes.array };

  const nilaiSel = (s, kunci, faktor) => {
    const { utama, bawah } = isiDimensi(s, kunci);
    const fl = faktor.has(kunci);
    return (
      <>
        {fl && (
          <Box component="span" sx={{ display: 'inline-flex', verticalAlign: 'top', mt: '2px', mr: '6px', color: t.telat }}>
            <IconAlertTriangle size={14} stroke={2} />
          </Box>
        )}
        <Box
          component="span"
          sx={{
            display: fl ? 'inline-block' : 'block',
            verticalAlign: 'top',
            maxWidth: fl ? 'calc(100% - 26px)' : undefined,
          }}
        >
          <Box component="b" sx={{ display: 'block', fontWeight: fl ? 600 : 400 }}>
            {utama || '-'}
          </Box>
          {bawah && (
            <Box component="small" sx={{ display: 'block', fontSize: 15, color: t.t5 }}>
              {bawah}
            </Box>
          )}
        </Box>
      </>
    );
  };

  const isiUtama = () => {
    if (isLoading) {
      return (
        <Box sx={{ p: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} variant="rounded" height={44} sx={{ borderRadius: `${RADIUS_TAG}px` }} />
          ))}
        </Box>
      );
    }
    if (isError) {
      return (
        <KeadaanKosongBk
          icon={IconAlertTriangle}
          judul="Data murid gagal dimuat"
          aksiLabel={onCobaLagi ? 'Coba lagi' : undefined}
          onAksi={onCobaLagi}
        >
          {pesanGalat}
        </KeadaanKosongBk>
      );
    }
    if (!siswaList.length) {
      return (
        <KeadaanKosongBk
          icon={IconUsers}
          judul={judulKosong || (saringan.length || cari ? 'Tidak ada murid yang cocok' : 'Belum ada murid yang dipetakan')}
        >
          {saringan.length || cari
            ? 'Ubah kata kunci atau lepas saringan di atas untuk melihat murid lain.'
            : 'Profil murid muncul di sini setelah data pemetaan terisi.'}
        </KeadaanKosongBk>
      );
    }

    if (ponsel) {
      return (
        <Box>
          {siswaList.map((s) => {
            const faktor = new Set((s.perhatian || []).map((p) => p.dimensi));
            return (
              <ButtonBase
                key={s.id}
                onClick={() => onDetail(s)}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: '6px 12px',
                  width: '100%',
                  p: '14px',
                  borderTop: `1px solid ${t.garis}`,
                  textAlign: 'left',
                  alignItems: 'start',
                  borderRadius: 0,
                }}
              >
                <Box sx={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: '12px', minHeight: 44 }}>
                  <Box
                    aria-hidden
                    sx={{ flex: '0 0 48px', height: 48, borderRadius: '24px', bgcolor: t.m100, color: t.m800, display: 'flex', alignItems: 'center', justifyContent: 'center', font: `600 15px/1 ${FONT_ISI}` }}
                  >
                    {inisial(s.nama)}
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Box component="b" sx={{ display: 'block', fontWeight: 600 }}>{s.nama}</Box>
                    <Box sx={{ fontSize: 14, color: t.t5 }}>
                      {s.kelas?.nama || '-'} · {teksNis(s.nis)}
                    </Box>
                  </Box>
                </Box>
                {KOLOM.slice(1, 6).map((k) => (
                  <Box key={k.kunci} sx={{ minWidth: 0, fontSize: 14 }}>
                    <Box sx={{ fontSize: 14, color: t.t5 }}>{k.label}</Box>
                    {nilaiSel(s, k.kunci, faktor)}
                  </Box>
                ))}
                <Box sx={{ gridColumn: '1 / -1', mt: '2px' }}>
                  <Faktor perhatian={s.perhatian} />
                </Box>
              </ButtonBase>
            );
          })}
        </Box>
      );
    }

    return (
      <Box sx={{ overflowX: 'auto' }}>
        <Box component="table" sx={{ width: '100%', minWidth: 900, borderCollapse: 'collapse' }}>
          <Box component="thead">
            <Box component="tr">
              {KOLOM.map((k) => (
                <Box
                  key={k.kunci}
                  component="th"
                  scope="col"
                  sx={{
                    height: 48,
                    px: '14px',
                    bgcolor: t.kabut,
                    textAlign: 'left',
                    font: `600 14px/1.4 ${FONT_ISI}`,
                    color: t.t7,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {k.label}
                </Box>
              ))}
              <Box component="th" sx={{ width: 36, bgcolor: t.kabut }} />
            </Box>
          </Box>
          <Box component="tbody">
            {siswaList.map((s) => {
              const faktor = new Set((s.perhatian || []).map((p) => p.dimensi));
              return (
                <Box
                  component="tr"
                  key={s.id}
                  onClick={() => onDetail(s)}
                  sx={{
                    cursor: 'pointer',
                    '& td': {
                      p: '12px 14px',
                      borderTop: `1px solid ${t.garis}`,
                      verticalAlign: 'middle',
                      fontSize: 14,
                      lineHeight: 1.4,
                      color: t.t9,
                    },
                    '&:hover td': { bgcolor: t.kabut },
                  }}
                >
                  <Box component="td" sx={{ minWidth: 210 }}>
                    <ButtonBase
                      onClick={(e) => {
                        e.stopPropagation();
                        onDetail(s);
                      }}
                      aria-label={`Buka profil pemetaan ${s.nama}`}
                      sx={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', minHeight: 44, textAlign: 'left', borderRadius: `${RADIUS_TAG}px` }}
                    >
                      <Box
                        aria-hidden
                        sx={{ flex: '0 0 48px', height: 48, borderRadius: '24px', bgcolor: t.m100, color: t.m800, display: 'flex', alignItems: 'center', justifyContent: 'center', font: `600 15px/1 ${FONT_ISI}` }}
                      >
                        {inisial(s.nama)}
                      </Box>
                      <Box sx={{ minWidth: 0 }}>
                        <Box component="b" sx={{ display: 'block', fontWeight: 600 }}>{s.nama}</Box>
                        <Box sx={{ fontSize: 14, color: t.t5 }}>
                          {s.kelas?.nama || '-'} · {teksNis(s.nis)}
                        </Box>
                      </Box>
                    </ButtonBase>
                  </Box>
                  {KOLOM.slice(1, 6).map((k) => (
                    <Box key={k.kunci} component="td" sx={{ position: 'relative', whiteSpace: 'normal' }}>
                      {nilaiSel(s, k.kunci, faktor)}
                    </Box>
                  ))}
                  <Box component="td">
                    <Faktor perhatian={s.perhatian} />
                  </Box>
                  <Box component="td" sx={{ width: 36, color: t.t5 }}>
                    <IconChevronRight size={16} />
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>
      </Box>
    );
  };

  return (
    <Box component="section" sx={{ ...gayaKartu(t), p: 0, overflow: 'hidden' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px', p: { xs: '12px', sm: '16px 20px' } }}>
        <Box sx={{ position: 'relative', flex: '1 1 280px', maxWidth: { sm: 360 }, minWidth: 0 }}>
          <Box aria-hidden sx={{ position: 'absolute', left: 12, top: 13, color: t.t5, display: 'flex' }}>
            <IconSearch size={18} />
          </Box>
          <InputBase
            value={cari}
            onChange={(e) => onCari(e.target.value)}
            placeholder="Cari nama atau NIS"
            inputProps={{ 'aria-label': 'Cari nama atau NIS' }}
            sx={{ ...gayaKontrol, width: '100%', pl: '38px' }}
          />
        </Box>
        <CustomSelect variant="standard"
          value={kelasId}
          onChange={(e) => onKelas(e.target.value)}
          displayEmpty
          input={<InputBase sx={{ ...gayaKontrol, flex: '0 0 200px' }} />}
          inputProps={{ 'aria-label': 'Saring kelas' }}
        >
          <MenuItem value="">Semua kelas{lingkupSaya ? ' saya' : ''}</MenuItem>
          {daftarKelas.map((k) => (
            <MenuItem key={k.id} value={String(k.id)}>
              {k.nama}
            </MenuItem>
          ))}
        </CustomSelect>
        <CustomSelect variant="standard"
          value={urut}
          onChange={(e) => onUrut(e.target.value)}
          input={<InputBase sx={{ ...gayaKontrol, flex: '0 0 240px' }} />}
          inputProps={{ 'aria-label': 'Urutan daftar' }}
        >
          <MenuItem value="kelas">Urut: kelas dan nama</MenuItem>
          <MenuItem value="perhatian">Urut: faktor terbanyak</MenuItem>
        </CustomSelect>
      </Box>

      {saringan.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', px: { xs: '12px', sm: '20px' } }}>
          {saringan.map((s) => (
            <ButtonBase
              key={s.kode}
              onClick={() => onHapusSaringan(s.kode)}
              aria-label={`Hapus saringan ${s.label}`}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                minHeight: 32,
                pl: '10px',
                pr: '8px',
                borderRadius: `${RADIUS_TAG}px`,
                bgcolor: t.m100,
                color: t.m800,
                font: `600 12px/1 ${FONT_ISI}`,
                '&:hover': { bgcolor: t.m200 },
              }}
            >
              {s.label}
              <IconX size={14} />
            </ButtonBase>
          ))}
        </Box>
      )}

      <Box sx={{ p: { xs: '10px 12px', sm: '12px 20px' }, fontSize: 15, color: t.t5 }}>
        {isLoading ? (
          <Skeleton width={180} />
        ) : isError ? null : (
          <>
            Menampilkan{' '}
            <Box component="b" sx={{ color: t.t9, fontWeight: 600 }}>
              {tampil}
            </Box>{' '}
            dari {total} murid
          </>
        )}
      </Box>

      {isiUtama()}

      {!isLoading && !isError && tampil < total && (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: '12px 20px 16px', borderTop: `1px solid ${t.garis}` }}>
          <ButtonBase
            onClick={onMuatLagi}
            disabled={memuatLagi}
            sx={{ minHeight: 44, px: '14px', borderRadius: `${RADIUS_TAG}px`, color: t.m600, font: `600 13px/1 ${FONT_ISI}` }}
          >
            {memuatLagi ? 'Memuat murid...' : `Tampilkan ${Math.min(12, total - tampil)} murid lagi`}
          </ButtonBase>
        </Box>
      )}
    </Box>
  );
};

TabelPemetaan.propTypes = {
  siswaList: PropTypes.array.isRequired,
  total: PropTypes.number,
  tampil: PropTypes.number,
  isLoading: PropTypes.bool,
  isError: PropTypes.bool,
  pesanGalat: PropTypes.string,
  cari: PropTypes.string,
  onCari: PropTypes.func.isRequired,
  kelasId: PropTypes.string,
  daftarKelas: PropTypes.array,
  onKelas: PropTypes.func.isRequired,
  urut: PropTypes.string,
  onUrut: PropTypes.func.isRequired,
  saringan: PropTypes.array,
  onHapusSaringan: PropTypes.func.isRequired,
  onDetail: PropTypes.func.isRequired,
  onMuatLagi: PropTypes.func.isRequired,
  lingkupSaya: PropTypes.bool,
  judulKosong: PropTypes.string,
  memuatLagi: PropTypes.bool,
  onCobaLagi: PropTypes.func,
};

export default TabelPemetaan;
