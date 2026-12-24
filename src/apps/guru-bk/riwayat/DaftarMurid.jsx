import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton } from '@mui/material';
import { IconAlertTriangle, IconFilter, IconHistory, IconSearch } from '@tabler/icons-react';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import { KATEGORI_MASALAH } from 'src/components/jurnal-bk/jurnalConfig';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { FONT_ISI, KASAR_BK, PONSEL_BK, RADIUS, TUMPUK_BK, useToken } from '../tampilan/tokenBk';
import InputCariBk from '../tampilan/InputCariBk';
import { KeadaanKosongBk, Segmen, TombolGaris, TombolKecil, TombolUtama } from '../tampilan/potonganBk';

/** Sakelar rancangan .rv-sw: rel 40x24 dengan kenop persegi membulat. */
const Sakelar = ({ label, aktif, onUbah }) => {
  const t = useToken();
  return (
    <ButtonBase
      role="switch"
      aria-checked={aktif}
      onClick={() => onUbah(!aktif)}
      sx={{
        display: 'inline-flex',
        justifyContent: 'flex-start',
        gap: '12px',
        minHeight: 40,
        borderRadius: '8px',
        textAlign: 'left',
        font: `400 14px/1.5 ${FONT_ISI}`,
        color: t.t9,
        [PONSEL_BK]: { fontSize: '15px' },
        [KASAR_BK]: { minHeight: 44 },
      }}
    >
      <Box
        component="span"
        aria-hidden
        sx={{ position: 'relative', flex: '0 0 40px', height: 24, borderRadius: '8px', bgcolor: aktif ? t.m500 : t.t4, transition: 'background-color .14s' }}
      >
        <Box
          component="span"
          sx={{ position: 'absolute', top: 3, left: 3, width: 18, height: 18, borderRadius: '6px', bgcolor: '#fff', transform: aktif ? 'translateX(16px)' : 'none', transition: 'transform .14s' }}
        />
      </Box>
      {label}
    </ButtonBase>
  );
};

Sakelar.propTypes = { label: PropTypes.string.isRequired, aktif: PropTypes.bool, onUbah: PropTypes.func.isRequired };

/** Kartu kosong atau galat di dalam panel daftar (rancangan .rv-lp .em). */
const KartuKosong = ({ children }) => {
  const t = useToken();
  return (
    <Box sx={{ m: '20px', p: '0 0 16px', border: `1px solid ${t.garis}`, borderRadius: `${RADIUS}px`, bgcolor: t.kertas, textAlign: 'center', [TUMPUK_BK]: { m: '12px 0' } }}>
      {children}
    </Box>
  );
};

KartuKosong.propTypes = { children: PropTypes.node };

/**
 * Panel kiri Riwayat Murid (rancangan .rv-lp): pemilih lingkup, pencarian, saringan yang bisa dilipat,
 * lalu daftar murid binaan dengan jumlah penanganan dan penanda tindak lanjut terbuka.
 */
const DaftarMurid = ({
  rows,
  isLoading,
  terpilih,
  onPilih,
  isKoordinator,
  lingkup,
  onLingkup,
  cari,
  onCari,
  filterTerbuka,
  onToggleFilter,
  kelasId,
  daftarKelas,
  kategori,
  adaRiwayat,
  tindakLanjut,
  onFilter,
  onAturUlang,
  onCatat,
  gagal = false,
  onCobaLagi,
  halaman = 1,
  perHalaman,
  total = 0,
  sedangMuat = false,
  onHalaman,
}) => {
  const t = useToken();
  const jumlahSaringan = [kelasId, kategori, tindakLanjut, adaRiwayat === false].filter(Boolean).length;
  const disaring = Boolean(jumlahSaringan || cari?.trim() || (isKoordinator && lingkup !== 'saya'));
  // "Tampilkan semua murid" bukan penyempitan: tanpa saringan lain, daftar kosong berarti memang tidak ada murid.
  const tanpaMurid = adaRiwayat === false && !(kelasId || kategori || tindakLanjut || cari?.trim() || (isKoordinator && lingkup !== 'saya'));
  const namaKelas = daftarKelas.find((k) => String(k.id) === kelasId)?.nama;
  const namaKategori = KATEGORI_MASALAH.find((k) => k.kode === kategori)?.label;
  const berhalaman = total > perHalaman || halaman > 1;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, minHeight: 0, borderRadius: '0px' }}>
      <Box sx={{ p: '20px 20px 16px', display: 'flex', flexDirection: 'column', gap: '16px', borderRadius: '0px', [TUMPUK_BK]: { p: '0 0 12px' }, [PONSEL_BK]: { gap: '12px' } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: '12px', [PONSEL_BK]: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' } }}>
          {isKoordinator && (
            <Box
              sx={{
                '& > [role="group"]': { display: 'flex', width: '100%' },
                '& > [role="group"] > button': { flex: '1 1 0' },
                [PONSEL_BK]: { flex: '1 1 100%' },
              }}
            >
              <Segmen
                ariaLabel="Lingkup kelas"
                opsi={[
                  { nilai: 'saya', label: 'Kelas saya' },
                  { nilai: 'semua', label: 'Semua kelas' },
                ]}
                value={lingkup}
                onChange={onLingkup}
              />
            </Box>
          )}

          <InputCariBk
            value={cari || ''}
            onChange={onCari}
            placeholder="Cari nama atau NISN"
            sx={{ flex: 'none', width: '100%', [PONSEL_BK]: { flex: '1 1 0', width: 'auto' } }}
          />

          <ButtonBase
            onClick={onToggleFilter}
            aria-expanded={filterTerbuka}
            aria-label={`Filter lanjutan${jumlahSaringan ? `, ${jumlahSaringan} aktif` : ''}`}
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              minHeight: 44,
              px: '14px',
              borderRadius: `${RADIUS}px`,
              border: `1px solid ${filterTerbuka ? t.m300 : t.t4}`,
              bgcolor: filterTerbuka ? t.m50 : t.kertas,
              color: filterTerbuka ? t.m800 : t.t7,
              font: `600 13px/1 ${FONT_ISI}`,
            }}
          >
            <IconFilter size={16} />
            Filter
            {jumlahSaringan > 0 && (
              <Box component="b" sx={{ minWidth: 20, p: '3px 6px', borderRadius: '6px', bgcolor: t.m500, color: '#fff', font: `600 11px/1.2 ${FONT_ISI}`, textAlign: 'center' }}>
                {jumlahSaringan}
              </Box>
            )}
          </ButtonBase>
        </Box>

        {filterTerbuka && (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: '8px', borderRadius: '0px' }}>
            <Dropdown
              abaikanPilihUlang
              id="rv-kelas"
              label="Kelas"
              teks={namaKelas || 'Semua kelas'}
              opsi={[{ nilai: '', teks: 'Semua kelas', dipilih: !kelasId }].concat(
                daftarKelas.map((k) => ({ nilai: String(k.id), teks: k.nama, dipilih: String(k.id) === kelasId })),
              )}
              onPilih={(v) => onFilter({ kelas: v })}
            />
            <Dropdown
              abaikanPilihUlang
              id="rv-kategori"
              label="Kategori masalah"
              teks={namaKategori || 'Semua kategori masalah'}
              opsi={[{ nilai: '', teks: 'Semua kategori masalah', dipilih: !kategori }].concat(
                KATEGORI_MASALAH.map((k) => ({ nilai: k.kode, teks: k.label, dipilih: k.kode === kategori })),
              )}
              onPilih={(v) => onFilter({ kategori: v })}
            />
            <Sakelar label="Hanya yang punya riwayat" aktif={adaRiwayat} onUbah={(v) => onFilter({ ada_riwayat: v })} />
            <Sakelar label="Ada tindak lanjut terbuka" aktif={tindakLanjut} onUbah={(v) => onFilter({ tindak_lanjut: v })} />
            {disaring && (
              <TombolKecil
                onClick={onAturUlang}
                sx={{ alignSelf: 'flex-start', minHeight: 40, bgcolor: 'transparent', border: `1px solid ${t.garis}`, color: t.t7, fontSize: '15px', [PONSEL_BK]: { alignSelf: 'flex-end' } }}
              >
                Atur ulang
              </TombolKecil>
            )}
          </Box>
        )}
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto', borderRadius: '0px', [TUMPUK_BK]: { flex: 'none', overflow: 'visible' } }}>
        {isLoading ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: '8px', p: '8px 12px', [TUMPUK_BK]: { px: 0 } }}>
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} variant="rounded" height={60} sx={{ borderRadius: `${RADIUS}px` }} />
            ))}
          </Box>
        ) : gagal ? (
          <KartuKosong>
            <KeadaanKosongBk icon={IconAlertTriangle} judul="Riwayat murid belum bisa dimuat" aksiLabel="Coba lagi" onAksi={onCobaLagi}>
              Sambungan ke data terputus. Catatan yang sudah disimpan tetap aman.
            </KeadaanKosongBk>
          </KartuKosong>
        ) : rows.length === 0 ? (
          tanpaMurid ? (
            <KartuKosong>
              <KeadaanKosongBk icon={IconSearch} judul="Belum ada murid">
                Belum ada murid di kelas tanggung jawab akun ini.
              </KeadaanKosongBk>
            </KartuKosong>
          ) : disaring ? (
            <KartuKosong>
              <KeadaanKosongBk icon={IconSearch} judul="Tidak ada murid yang cocok" aksiLabel="Atur ulang saringan" onAksi={onAturUlang}>
                Coba kata kunci lain atau atur ulang saringan untuk melihat semua murid.
              </KeadaanKosongBk>
            </KartuKosong>
          ) : (
            <KartuKosong>
              <KeadaanKosongBk icon={IconHistory} judul="Belum ada riwayat penanganan">
                Riwayat murid terisi dari catatan penanganan di Jurnal Harian. Catat penanganan pertama atau tampilkan
                semua murid.
              </KeadaanKosongBk>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '10px', mt: '-16px', px: '12px', [KASAR_BK]: { gap: '12px' } }}>
                <TombolGaris onClick={() => onFilter({ ada_riwayat: false })}>Tampilkan semua murid</TombolGaris>
                <TombolUtama onClick={onCatat}>Catat Penanganan</TombolUtama>
              </Box>
            </KartuKosong>
          )
        ) : (
          <Box component="ul" aria-label="Daftar murid" sx={{ listStyle: 'none', m: 0, p: '8px 12px 12px', display: 'flex', flexDirection: 'column', gap: '4px', [TUMPUK_BK]: { p: '8px 0 12px' } }}>
            {rows.map((r) => {
              const s = r.siswa || r;
              const aktif = terpilih === s.id;
              return (
                <Box component="li" key={s.id}>
                  <ButtonBase
                    onClick={() => onPilih(s.id)}
                    aria-current={aktif ? 'true' : undefined}
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: 'auto minmax(0, 1fr) auto',
                      alignItems: 'center',
                      gap: '0 12px',
                      width: '100%',
                      p: '12px',
                      borderRadius: `${RADIUS}px`,
                      textAlign: 'left',
                      bgcolor: aktif ? t.m50 : 'transparent',
                      '&:hover': { bgcolor: aktif ? t.m50 : t.kabut },
                      '&.Mui-focusVisible': { outline: `2px solid ${t.m500}`, outlineOffset: '-2px' },
                      [PONSEL_BK]: { p: '12px 8px' },
                    }}
                  >
                    <Box
                      component="span"
                      aria-hidden
                      sx={{ width: 36, height: 36, borderRadius: '18px', bgcolor: aktif ? t.kertas : t.m100, color: t.m800, display: 'flex', alignItems: 'center', justifyContent: 'center', font: `600 12px/1 ${FONT_ISI}` }}
                    >
                      {inisial(s.nama)}
                    </Box>
                    <Box component="span" sx={{ display: 'block', minWidth: 0 }}>
                      <Box component="span" sx={{ display: 'block', font: `600 14px/1.5 ${FONT_ISI}`, color: t.t9, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {s.nama}
                      </Box>
                      <Box component="span" sx={{ display: 'block', font: `400 14px/1.6 ${FONT_ISI}`, color: t.t5 }}>
                        {s.kelas?.nama || '-'} · {r.jumlah_penanganan ?? 0} penanganan
                      </Box>
                    </Box>
                    {r.tindak_lanjut_terbuka > 0 && (
                      <Box component="span" sx={{ font: `600 12px/1.4 ${FONT_ISI}`, color: t.t7, whiteSpace: 'nowrap', [PONSEL_BK]: { gridColumn: 2, gridRow: 2, fontSize: '13px' } }}>
                        {r.tindak_lanjut_terbuka} tindak lanjut
                      </Box>
                    )}
                  </ButtonBase>
                </Box>
              );
            })}
          </Box>
        )}
      </Box>

      {!gagal && !isLoading && (
        <Box sx={{ p: '12px 20px', borderTop: `1px solid ${t.garis}`, borderRadius: '0px', font: `400 14px/1.6 ${FONT_ISI}`, color: t.t5, [TUMPUK_BK]: { px: 0 } }}>
          {berhalaman ? (
            <Box component="nav" aria-label="Halaman daftar murid" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
              <Box>
                {sedangMuat
                  ? 'Memuat...'
                  : `Halaman ${halaman} dari ${Math.max(1, Math.ceil(total / perHalaman))} · ${total} murid`}
              </Box>
              <Box sx={{ display: 'flex', gap: '8px' }}>
                {halaman > 1 && (
                  <TombolKecil onClick={() => !sedangMuat && onHalaman(halaman - 1)}>Sebelumnya</TombolKecil>
                )}
                {halaman * perHalaman < total && (
                  <TombolKecil onClick={() => !sedangMuat && onHalaman(halaman + 1)}>Berikutnya</TombolKecil>
                )}
              </Box>
            </Box>
          ) : (
            `${total} murid`
          )}
        </Box>
      )}
    </Box>
  );
};

DaftarMurid.propTypes = {
  rows: PropTypes.array.isRequired,
  isLoading: PropTypes.bool,
  terpilih: PropTypes.string,
  onPilih: PropTypes.func.isRequired,
  isKoordinator: PropTypes.bool,
  lingkup: PropTypes.string,
  onLingkup: PropTypes.func.isRequired,
  cari: PropTypes.string,
  onCari: PropTypes.func.isRequired,
  filterTerbuka: PropTypes.bool,
  onToggleFilter: PropTypes.func.isRequired,
  kelasId: PropTypes.string,
  daftarKelas: PropTypes.array,
  kategori: PropTypes.string,
  adaRiwayat: PropTypes.bool,
  tindakLanjut: PropTypes.bool,
  onFilter: PropTypes.func.isRequired,
  onAturUlang: PropTypes.func,
  onCatat: PropTypes.func,
  gagal: PropTypes.bool,
  onCobaLagi: PropTypes.func,
  halaman: PropTypes.number,
  perHalaman: PropTypes.number,
  total: PropTypes.number,
  sedangMuat: PropTypes.bool,
  onHalaman: PropTypes.func,
};

export default DaftarMurid;
