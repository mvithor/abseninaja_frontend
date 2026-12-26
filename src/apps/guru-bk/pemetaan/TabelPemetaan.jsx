import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton } from '@mui/material';
import { IconAlertTriangle, IconChevronRight, IconFilter, IconUsers, IconX } from '@tabler/icons-react';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import { BELUM_DIISI, dimensiMeta, teksNis } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import InputCariBk from '../tampilan/InputCariBk';
import { AvatarInisialBk, KeadaanKosongBk } from '../tampilan/potonganBk';
import { FONT_ISI, KASAR_BK, PONSEL_BK, RADIUS, RADIUS_TAG, gayaKartu, useToken } from '../tampilan/tokenBk';
import { BarisRangka } from './KeadaanPemetaan';
import { SX_KOSONG_KARTU, sxAksiUtama } from './sxPemetaan';

/** Menandai pembungkus yang sedang tergeser, tanpa merender ulang daftar. */
const tandaiGeser = (e) => e.currentTarget.toggleAttribute('data-geser', e.currentTarget.scrollLeft > 0);

// Jarak ditulis dengan koma desimal: "16,5 km", bukan "16.5 km".
const angka = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });

const LANGKAH_TAMPIL = 12;

const DIMENSI_KOLOM = [
  { kunci: 'ekonomi', label: 'Ekonomi' },
  { kunci: 'geografis', label: 'Geografis' },
  { kunci: 'kesehatan', label: 'Kesehatan' },
  { kunci: 'kendaraan', label: 'Kendaraan' },
  { kunci: 'ekskul', label: 'Ekstrakurikuler' },
];

// Server baru menyediakan dua urutan; "Urut: nama" pada rancangan menunggu dukungan backend.
const URUTAN = [
  { nilai: 'kelas', teks: 'Urut: kelas dan nama' },
  { nilai: 'perhatian', teks: 'Urut: faktor terbanyak' },
];

/** Isi satu sel dimensi: nilai utama (tebal bila jadi faktor perhatian) dan baris keterangan. */
const isiDimensi = (s, kunci) => {
  const d = s[kunci];
  const gabung = (daftar) => (daftar?.length ? daftar.join(', ') : null);
  switch (kunci) {
    case 'ekonomi':
      // Rancangan hanya menampilkan rentang; bantuan sosial tersedia lewat keterangan sel.
      return { utama: d?.label, bawah: null, keterangan: gabung(d?.bantuan) };
    case 'geografis':
      return { utama: d?.jarak_km != null ? `${angka.format(d.jarak_km)} km` : d?.label, bawah: d?.kecamatan };
    case 'kesehatan':
      return { utama: d?.label, bawah: gabung(d?.kondisi) };
    case 'ekskul':
      return { utama: gabung(d?.daftar) || 'Tidak ikut', bawah: null };
    default:
      return { utama: d?.label, bawah: null };
  }
};

const isiSel = (s, kunci) => {
  const faktor = s.perhatian?.find((p) => p.dimensi === kunci);
  const { utama, bawah, keterangan } = isiDimensi(s, kunci);
  const bantuan = keterangan ? `Bantuan sosial: ${keterangan}` : undefined;
  if (!faktor && !bawah && (s[kunci]?.kategori === BELUM_DIISI || !utama)) {
    return (
      <span className="na" title={bantuan}>
        Belum diisi
      </span>
    );
  }
  return (
    <>
      {faktor && (
        <span className="tanda" title={faktor.alasan}>
          <IconAlertTriangle size={14} stroke={2} aria-label="Faktor perlu perhatian" />
        </span>
      )}
      <span className={faktor ? 'isi faktor' : 'isi'} title={bantuan}>
        <b>{utama || 'Belum diisi'}</b>
        {bawah && <small>{bawah}</small>}
      </span>
    </>
  );
};

const isiFaktor = (perhatian) => {
  if (!perhatian?.length) return <span className="na">Tidak ada</span>;
  const alasan = perhatian.map((p) => p.alasan).join(', ');
  return (
    <span className="ikon-faktor" role="img" aria-label={`${perhatian.length} faktor perlu perhatian: ${alasan}`}>
      {perhatian.map((p) => {
        const Icon = dimensiMeta(p.dimensi)?.icon;
        return (
          <span key={p.dimensi} title={p.alasan}>
            {Icon ? <Icon size={16} stroke={1.8} /> : '!'}
          </span>
        );
      })}
    </span>
  );
};

/** Tabel rancangan .pmt-t: tabel lebar di atas 720px, kartu dua kolom di ponsel. */
const gayaTabel = (t) => ({
  width: '100%',
  minWidth: 900,
  borderCollapse: 'collapse',
  borderRadius: '0px',
  '& thead th': {
    height: 48,
    padding: '0 14px',
    background: t.kabut,
    textAlign: 'center',
    font: `600 14px/1.4 ${FONT_ISI}`,
    color: t.t7,
    whiteSpace: 'nowrap',
  },
  '& tbody tr': { cursor: 'pointer' },
  '& tbody td': {
    padding: '12px 14px',
    borderTop: `1px solid ${t.garis}`,
    verticalAlign: 'middle',
    fontSize: 14,
    lineHeight: 1.4,
    color: t.t9,
  },
  '& tbody tr:hover td': { background: t.kabut },
  '& td[data-kolom="murid"]': { minWidth: 210 },
  '& td[data-kolom="buka"]': { width: 36, color: t.t5 },
  '& .isi': { display: 'block' },
  '& .isi b': { display: 'block', fontWeight: 400 },
  '& .isi.faktor b': { fontWeight: 600 },
  '& .isi small': { display: 'block', fontSize: 15, color: t.t5 },
  '& .tanda': { display: 'inline-flex', verticalAlign: 'top', margin: '2px 6px 0 0', color: t.telat },
  '& .tanda + .isi': { display: 'inline-block', verticalAlign: 'top', maxWidth: 'calc(100% - 26px)', textAlign: 'left' },
  '& .na': { fontSize: 15, color: t.t5 },
  '& .ikon-faktor': { display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' },
  '& .ikon-faktor > span': {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    borderRadius: `${RADIUS_TAG}px`,
    background: t.penanda,
    color: t.telat,
  },
  // Satuan 'px' wajib: di sx, `width: 1` berarti 100%, dan teks tersembunyi ini lalu melebarkan area geser tabel.
  '& .vh': { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' },
  '@media (min-width:721px)': {
    '& tbody td:not(:first-of-type)': { textAlign: 'center' },
    // Kolom nama menempel di kiri saat kolom lain digeser; latarnya harus pekat.
    '& thead th:first-of-type, & tbody td:first-of-type': { position: 'sticky', left: 0, zIndex: 1 },
    '& tbody td:first-of-type': { background: t.kertas },
    // Garis pemisah hanya selagi tergeser, supaya tabel yang diam tetap seperti rancangan.
    '[data-geser] > & thead th:first-of-type, [data-geser] > & tbody td:first-of-type': { boxShadow: `inset -1px 0 0 ${t.garis}` },
  },
  [PONSEL_BK]: {
    display: 'block',
    minWidth: 0,
    '& thead': { display: 'none' },
    '& tbody': { display: 'block' },
    '& tbody tr': {
      display: 'grid',
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      gap: '6px 12px',
      padding: '14px',
      borderTop: `1px solid ${t.garis}`,
    },
    '& tbody td': { display: 'block', padding: 0, border: 0 },
    '& tbody td[data-kolom="murid"]': { gridColumn: '1 / -1', minWidth: 0 },
    '& tbody td[data-l]::before': { content: 'attr(data-l)', display: 'block', fontSize: 14, color: t.t5 },
    '& tbody td[data-kolom="faktor"]': { gridColumn: '1 / -1' },
    '& tbody td[data-kolom="buka"]': { display: 'none' },
    '& tbody tr:hover td': { background: 'transparent' },
  },
});

/**
 * Daftar murid beserta profil lima dimensinya (rancangan .pmt-card): bilah alat penyaring,
 * tabel lebar di layar besar, kartu dua kolom di ponsel, dan tombol "Tampilkan ... lagi"
 * sebagai pengganti penomoran halaman.
 */
const TabelPemetaan = ({
  siswaList,
  total,
  tampil,
  totalLingkup,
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
  onAturUlang,
  onDetail,
  onMuatLagi,
  judulKosong,
  memuatLagi,
  onCobaLagi,
}) => {
  const t = useToken();
  const adaSaringan = saringan.length > 0 || Boolean(cari);
  const sxDropdown = { minHeight: 44, [PONSEL_BK]: { minHeight: 44 } };

  const isiUtama = () => {
    if (isLoading) return <BarisRangka />;
    if (isError) {
      return (
        <Box sx={{ ...sxAksiUtama(t), pb: '16px' }}>
          <KeadaanKosongBk
            icon={IconAlertTriangle}
            judul="Data murid gagal dimuat"
            aksiLabel={onCobaLagi ? 'Coba lagi' : undefined}
            onAksi={onCobaLagi}
          >
            {pesanGalat}
          </KeadaanKosongBk>
        </Box>
      );
    }
    if (!siswaList.length) {
      return (
        <>
          <Box sx={SX_KOSONG_KARTU}>
            <KeadaanKosongBk
              icon={adaSaringan ? IconFilter : IconUsers}
              judul={judulKosong || (adaSaringan ? 'Tidak ada murid yang cocok' : 'Belum ada murid yang dipetakan')}
              ringkas
            >
              {adaSaringan
                ? 'Tidak ada murid dengan saringan ini. Longgarkan atau atur ulang saringan.'
                : 'Profil murid muncul di sini setelah data pemetaan terisi.'}
            </KeadaanKosongBk>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'center', p: '0 20px 40px', borderRadius: '0px' }}>
            {adaSaringan && (
              <ButtonBase
                onClick={onAturUlang}
                sx={{
                  minHeight: 44,
                  px: '16px',
                  border: `1px solid ${t.garis}`,
                  borderRadius: `${RADIUS}px`,
                  bgcolor: t.kertas,
                  color: t.t9,
                  font: `600 13px/1 ${FONT_ISI}`,
                  '&:hover': { bgcolor: t.kabut, borderColor: t.t4 },
                }}
              >
                Atur ulang saringan
              </ButtonBase>
            )}
          </Box>
        </>
      );
    }

    return (
      <Box onScroll={tandaiGeser} sx={{ position: 'relative', overflowX: 'auto', overscrollBehaviorX: 'none', borderRadius: '0px' }}>
        <Box component="table" sx={gayaTabel(t)}>
          <thead>
            <tr>
              <th scope="col">Murid</th>
              {DIMENSI_KOLOM.map((k) => (
                <th key={k.kunci} scope="col">
                  {k.label}
                </th>
              ))}
              <th scope="col">Faktor perlu perhatian</th>
              <th scope="col">
                <span className="vh">Buka</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {siswaList.map((s) => {
              // Rancangan hanya menampilkan nama; kelas dan NIS tetap tersedia lewat keterangan tombol.
              const identitas = `${s.kelas?.nama || '-'} · ${teksNis(s.nis)}`;
              return (
                <tr key={s.id} onClick={() => onDetail(s)}>
                  <td data-kolom="murid">
                    <ButtonBase
                      onClick={(e) => {
                        e.stopPropagation();
                        onDetail(s);
                      }}
                      aria-label={`Buka profil pemetaan ${s.nama}, ${identitas}`}
                      title={identitas}
                      sx={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center', gap: '12px', width: '100%', minHeight: 44, textAlign: 'left', font: 'inherit', borderRadius: `${RADIUS_TAG}px`, '&.Mui-focusVisible': { boxShadow: `0 0 0 2px ${t.m500}` } }}
                    >
                      <AvatarInisialBk inisial={inisial(s.nama)} />
                      <Box component="b" sx={{ minWidth: 0, fontWeight: 600, overflowWrap: 'anywhere' }}>
                        {s.nama}
                      </Box>
                    </ButtonBase>
                  </td>
                  {DIMENSI_KOLOM.map((k) => (
                    <td key={k.kunci} data-kolom={k.kunci} data-l={k.label}>
                      {isiSel(s, k.kunci)}
                    </td>
                  ))}
                  <td data-kolom="faktor">{isiFaktor(s.perhatian)}</td>
                  <td data-kolom="buka">
                    <IconChevronRight size={16} stroke={1.8} aria-hidden="true" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Box>
      </Box>
    );
  };

  return (
    <Box component="section" aria-label="Daftar murid" sx={{ ...gayaKartu(t), p: 0, overflow: 'hidden' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px', p: '16px 20px', borderRadius: '0px', [PONSEL_BK]: { p: '12px' } }}>
        <InputCariBk
          value={cari}
          onChange={onCari}
          placeholder="Cari nama murid"
          sx={{
            maxWidth: 360,
            '& input': { minHeight: 44, paddingLeft: '38px', fontSize: 14 },
            '& input + div': { left: 12 },
            '& input + div svg': { width: 18, height: 18 },
            [PONSEL_BK]: {
              flex: '1 1 100%',
              maxWidth: 'none',
              '& input': { minHeight: 40, fontSize: 16 },
            },
            [KASAR_BK]: { '& input': { minHeight: 44 } },
          }}
        />
        <Box sx={{ flex: '0 0 200px', minWidth: 0, [PONSEL_BK]: { flex: '1 1 calc(50% - 5px)' } }}>
          <Dropdown
            id="bk-pemetaan-kelas"
            label="Kelas"
            teks={kelasId ? daftarKelas.find((k) => String(k.id) === kelasId)?.nama || 'Kelas terpilih' : 'Semua kelas'}
            opsi={[
              { nilai: '', teks: 'Semua kelas', dipilih: !kelasId },
              ...daftarKelas.map((k) => ({
                nilai: String(k.id),
                teks: k.nama,
                kecil: k.jumlah === undefined ? undefined : `${k.jumlah} murid`,
                dipilih: String(k.id) === kelasId,
              })),
            ]}
            onPilih={onKelas}
            abaikanPilihUlang
            sxTombol={sxDropdown}
          />
        </Box>
        <Box sx={{ flex: '0 0 240px', minWidth: 0, [PONSEL_BK]: { flex: '1 1 calc(50% - 5px)' } }}>
          <Dropdown
            id="bk-pemetaan-urut"
            label="Urutkan"
            teks={(URUTAN.find((u) => u.nilai === urut) || URUTAN[0]).teks}
            opsi={URUTAN.map((u) => ({ ...u, dipilih: u.nilai === urut }))}
            onPilih={onUrut}
            abaikanPilihUlang
            sxTombol={sxDropdown}
          />
        </Box>
      </Box>

      {saringan.length > 0 && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', px: '20px', borderRadius: '0px', [PONSEL_BK]: { px: '12px' } }}>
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
              <IconX size={14} stroke={2} />
            </ButtonBase>
          ))}
          <ButtonBase
            onClick={onAturUlang}
            sx={{ minHeight: 44, px: '4px', borderRadius: `${RADIUS_TAG}px`, color: t.m600, font: `600 13px/1 ${FONT_ISI}`, '&:hover': { textDecoration: 'underline' } }}
          >
            Atur ulang
          </ButtonBase>
        </Box>
      )}

      <Box aria-live="polite" sx={{ p: '12px 20px', fontSize: 15, color: t.t5, borderRadius: '0px', [PONSEL_BK]: { p: '10px 12px' } }}>
        {isLoading ? (
          <Skeleton width={180} />
        ) : isError ? null : (
          <>
            Menampilkan{' '}
            <Box component="b" sx={{ color: t.t9, fontWeight: 600 }}>
              {tampil}
            </Box>{' '}
            dari {total} murid{totalLingkup > 0 && totalLingkup !== total ? ` (${totalLingkup} di lingkup ini)` : ''}
          </>
        )}
      </Box>

      {isiUtama()}

      {!isLoading && !isError && tampil < total && (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: '12px 20px 16px', borderTop: `1px solid ${t.garis}`, borderRadius: '0px' }}>
          <ButtonBase
            onClick={onMuatLagi}
            disabled={memuatLagi}
            sx={{ minHeight: 44, px: '4px', borderRadius: `${RADIUS_TAG}px`, color: t.m600, font: `600 13px/1 ${FONT_ISI}`, '&:hover': { textDecoration: 'underline' } }}
          >
            {memuatLagi ? 'Memuat murid...' : `Tampilkan ${Math.min(LANGKAH_TAMPIL, total - tampil)} murid lagi`}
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
  totalLingkup: PropTypes.number,
  isLoading: PropTypes.bool,
  isError: PropTypes.bool,
  pesanGalat: PropTypes.string,
  cari: PropTypes.string,
  onCari: PropTypes.func.isRequired,
  kelasId: PropTypes.string,
  daftarKelas: PropTypes.arrayOf(
    PropTypes.shape({ id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]), nama: PropTypes.string, jumlah: PropTypes.number }),
  ),
  onKelas: PropTypes.func.isRequired,
  urut: PropTypes.string,
  onUrut: PropTypes.func.isRequired,
  saringan: PropTypes.array,
  onHapusSaringan: PropTypes.func.isRequired,
  onAturUlang: PropTypes.func,
  onDetail: PropTypes.func.isRequired,
  onMuatLagi: PropTypes.func.isRequired,
  judulKosong: PropTypes.string,
  memuatLagi: PropTypes.bool,
  onCobaLagi: PropTypes.func,
};

export default TabelPemetaan;
