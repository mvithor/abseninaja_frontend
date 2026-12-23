import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton } from '@mui/material';
import {
  IconAlertTriangle,
  IconChevronDown,
  IconLock,
  IconLockOpen,
  IconNotebook,
  IconUser,
} from '@tabler/icons-react';
import {
  chipAksesCatatan,
  formatBulanTahun,
  formatTanggalPanjang,
  formatTanggalPendek,
  isTindakLanjutLewat,
  statusPenangananMeta,
  STATUS_PENANGANAN,
} from 'src/components/jurnal-bk/jurnalConfig';
import { isiLewatDetail } from 'src/components/jurnal-bk/aksesBk';
import { useIsiCatatan } from 'src/components/jurnal-bk/useIsiCatatan';
import useGenerasiSesi from 'src/hooks/useGenerasiSesi';
import { FONT_ISI, FONT_JUDUL, RADIUS, RADIUS_TAG, useToken } from '../tampilan/tokenBk';
import { tanggalRingkas } from 'src/components/dashboard-guru-bk/bkUi';
import { KeadaanKosongBk, Tag, TombolKecil } from '../tampilan/potonganBk';
import LinimasaHarian from './LinimasaHarian';

/** Warna titik status pada rel linimasa: selesai hijau, tindak lanjut amber, dirujuk biru. */
const warnaStatus = (t, kode) =>
  kode === STATUS_PENANGANAN.TINDAK_LANJUT
    ? t.telat
    : kode === STATUS_PENANGANAN.DIRUJUK
      ? t.izin
      : t.sukses;

/** Kotak keterangan di dalam rincian catatan (rahasia, ditolak, atau gagal dimuat). */
const Keterangan = ({ children }) => {
  const t = useToken();
  return (
    <Box sx={{ display: 'flex', gap: '12px', m: '0 0 16px', p: '14px 16px', borderRadius: `${RADIUS}px`, bgcolor: t.kabut, fontSize: 15, lineHeight: 1.7, color: t.t7 }}>
      <Box sx={{ flex: '0 0 16px', mt: '4px', display: 'flex', color: t.telat }}>
        <IconLock size={16} />
      </Box>
      <Box>{children}</Box>
    </Box>
  );
};

Keterangan.propTypes = { children: PropTypes.node };

/** Uraian, tindakan, hasil, dan rencana tindak lanjut satu catatan. */
export const IsiCatatan = ({ entri: e, hariIni }) => {
  const t = useToken();
  const lewat = isTindakLanjutLewat(e, hariIni);
  const seksi = (judul, isi) =>
    isi ? (
      <Box sx={{ mb: '16px' }}>
        <Box component="h4" sx={{ m: '0 0 8px', font: `600 12px/1.4 ${FONT_ISI}`, color: t.t5 }}>
          {judul}
        </Box>
        <Box sx={{ m: 0, fontSize: 14, lineHeight: 1.75, color: t.t9, whiteSpace: 'pre-line' }}>{isi}</Box>
      </Box>
    ) : null;

  if (e.terbatas) {
    return (
      <Keterangan>Catatan rahasia. Isi hanya dapat dibaca penulisnya atau koordinator yang diberi izin.</Keterangan>
    );
  }
  return (
    <>
      {seksi('Uraian', e.uraian)}
      {seksi('Tindakan', e.tindakan)}
      {seksi('Hasil', e.hasil)}
      {e.tindak_lanjut?.rencana && (
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: '12px', m: '0 0 16px', p: '14px 16px', borderRadius: `${RADIUS}px`, bgcolor: t.kabut, fontSize: 15, lineHeight: 1.7, color: t.t7 }}>
          <Box sx={{ flex: '0 0 16px', mt: '4px', display: 'flex', color: lewat ? t.darurat : t.telat }}>
            <IconAlertTriangle size={16} />
          </Box>
          <Box>
            <Box component="b" sx={{ color: t.t9 }}>
              Rencana tindak lanjut:
            </Box>{' '}
            {e.tindak_lanjut.rencana}
            {e.tindak_lanjut.tanggal && (
              <>
                {' '}
                ({lewat ? 'terlewat ' : ''}
                {formatTanggalPendek(e.tindak_lanjut.tanggal)})
              </>
            )}
          </Box>
        </Box>
      )}
    </>
  );
};

IsiCatatan.propTypes = { entri: PropTypes.object.isRequired, hariIni: PropTypes.string };

/** Isi catatan rahasia: diminta ke server saat barisnya dibuka, jadi keputusan akses terbaru yang berlaku. */
export const RincianRahasia = ({ id, hariIni, isi = IsiCatatan }) => {
  const Isi = isi;
  const generasi = useGenerasiSesi();
  const { data, ditolak, gagal, cobaLagi } = useIsiCatatan({ id, generasi });

  if (ditolak) {
    return <Keterangan>Isi catatan tidak dapat dibuka. Izin baca mungkin sudah dicabut atau catatan sudah dihapus.</Keterangan>;
  }
  if (gagal) {
    return (
      <Keterangan>
        Isi catatan gagal dimuat. <TombolKecil onClick={cobaLagi}>Coba lagi</TombolKecil>
      </Keterangan>
    );
  }
  if (!data) return <Skeleton variant="rounded" height={72} sx={{ mb: '16px', borderRadius: `${RADIUS}px` }} />;
  return <Isi entri={data} hariIni={hariIni} />;
};

RincianRahasia.propTypes = { id: PropTypes.string.isRequired, hariIni: PropTypes.string, isi: PropTypes.elementType };

/**
 * Linimasa catatan penanganan per hari (prototipe .jr-dy): tiap hari diberi judul dan jumlah
 * catatan, tiap catatan menempel pada rel waktu dengan titik berwarna status, dan rinciannya
 * dibentangkan di tempat tanpa membuka dialog.
 */
const LinimasaJurnal = ({
  entriList,
  total,
  hariIni,
  perBulan = false,
  tanpaNama = false,
  isLoading,
  isError,
  pesanGalat,
  onCobaLagi,
  adaSaringan,
  onDetail,
  onUbah,
  onHapus,
  onTambah,
  onMuatLagi,
  labelMuat = 'Tampilkan lebih banyak',
  sedangMuat = false,
  onAwal,
  harian = false,
  ...khususHarian
}) => {
  const t = useToken();
  const [terbuka, setTerbuka] = useState(null);

  // Jurnal Harian memakai rancangan barunya; Profil dan Riwayat tetap pada tampilan di bawah.
  if (harian) {
    return (
      <LinimasaHarian
        {...khususHarian}
        {...{ entriList, total, hariIni, isLoading, isError, pesanGalat, onCobaLagi, adaSaringan }}
        {...{ onDetail, onUbah, onHapus, onTambah, onMuatLagi, labelMuat, sedangMuat, onAwal }}
        Rahasia={RincianRahasia}
      />
    );
  }

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} variant="rounded" height={104} sx={{ borderRadius: `${RADIUS}px` }} />
        ))}
      </Box>
    );
  }

  if (isError) {
    return (
      <Box sx={{ border: `1px solid ${t.garis}`, borderRadius: `${RADIUS}px`, bgcolor: t.kertas }}>
        <KeadaanKosongBk
          icon={IconAlertTriangle}
          judul="Jurnal gagal dimuat"
          aksiLabel={onCobaLagi ? 'Coba lagi' : undefined}
          onAksi={onCobaLagi}
        >
          {pesanGalat}
        </KeadaanKosongBk>
      </Box>
    );
  }

  if (!entriList.length) {
    return (
      <Box sx={{ border: `1px solid ${t.garis}`, borderRadius: `${RADIUS}px`, bgcolor: t.kertas }}>
        <KeadaanKosongBk
          icon={IconNotebook}
          judul={adaSaringan ? 'Tidak ada catatan yang cocok' : 'Belum ada catatan penanganan'}
          aksiLabel={adaSaringan ? undefined : 'Catat penanganan'}
          onAksi={onTambah}
        >
          {adaSaringan
            ? 'Ubah kata kunci, rentang tanggal, atau lepas saringan di atas.'
            : 'Catatan penanganan guru BK akan muncul di sini, dikelompokkan per hari.'}
        </KeadaanKosongBk>
      </Box>
    );
  }

  // Server sudah mengurutkan terbaru dulu; pengelompokan menjaga urutan itu.
  // Jurnal Harian mengelompokkan per hari, Riwayat Murid per bulan.
  const kunciKelompok = (e) => (perBulan ? String(e.tanggal).slice(0, 7) : e.tanggal);
  const kelompok = entriList.reduce((acc, e) => {
    const k = kunciKelompok(e);
    (acc[k] = acc[k] || []).push(e);
    return acc;
  }, {});

  return (
    <Box>
      {Object.keys(kelompok).map((ymd, iHari) => (
        <Box key={ymd} sx={{ mt: iHari === 0 ? 0 : '36px' }}>
          <Box component="h3" sx={{ display: 'flex', alignItems: 'center', gap: '8px', m: '0 0 16px', font: `600 14px/1.5 ${FONT_JUDUL}`, color: t.t9 }}>
            {perBulan ? formatBulanTahun(ymd) : formatTanggalPanjang(ymd)}
            {!perBulan && ymd === hariIni && (
              <Box component="span" sx={{ px: '6px', minHeight: 20, borderRadius: `${RADIUS_TAG}px`, bgcolor: t.kabut, color: t.t7, font: `600 11px/20px ${FONT_ISI}` }}>
                Hari ini
              </Box>
            )}
            <Box component="small" sx={{ ml: 'auto', font: `400 14px/1.5 ${FONT_ISI}`, color: t.t5 }}>
              {kelompok[ymd].length} catatan
            </Box>
          </Box>

          <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {kelompok[ymd].map((e, i) => {
              const status = statusPenangananMeta(e.status?.kode);
              const buka = terbuka === e.id;
              const akhir = i === kelompok[ymd].length - 1;
              const chipAkses = chipAksesCatatan(e);
              return (
                <Box
                  component="li"
                  key={e.id}
                  sx={{ display: 'grid', gridTemplateColumns: { xs: '14px minmax(0, 1fr)', sm: '60px 14px minmax(0, 1fr)' }, gap: '0 16px' }}
                >
                  <Box sx={{ display: { xs: 'none', sm: 'block' }, pt: '21px', textAlign: 'right' }}>
                    <Box component="b" sx={{ display: 'block', font: `600 13px/1.5 ${FONT_ISI}`, color: t.t9, fontVariantNumeric: 'tabular-nums' }}>
                      {perBulan ? tanggalRingkas(e.tanggal) : e.jam_mulai}
                    </Box>
                    <Box component="small" sx={{ display: 'block', mt: '2px', fontSize: 14, lineHeight: 1.5, color: t.t5 }}>
                      {perBulan ? e.jam_mulai : e.jam_selesai}
                    </Box>
                  </Box>

                  <Box
                    aria-hidden
                    sx={{
                      position: 'relative',
                      '&::before': {
                        content: '""',
                        position: 'absolute',
                        left: 6,
                        top: 0,
                        bottom: akhir ? 'auto' : -16,
                        height: akhir ? 30 : 'auto',
                        width: 2,
                        bgcolor: t.garis,
                      },
                      '&::after': {
                        content: '""',
                        position: 'absolute',
                        left: 1,
                        top: 25,
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        bgcolor: warnaStatus(t, e.status?.kode),
                        boxShadow: `0 0 0 3px ${t.kertas}`,
                      },
                    }}
                  />

                  <Box sx={{ mb: '16px', border: `1px solid ${buka ? t.m300 : t.garis}`, borderRadius: `${RADIUS}px`, bgcolor: t.kertas, overflow: 'hidden' }}>
                    <ButtonBase
                      onClick={() => setTerbuka(buka ? null : e.id)}
                      aria-expanded={buka}
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: 'minmax(0, 1fr) 16px', sm: 'minmax(0, 1fr) auto 16px' },
                        alignItems: 'start',
                        gap: '20px',
                        width: '100%',
                        p: { xs: '16px', sm: '20px 24px' },
                        textAlign: 'left',
                        borderRadius: 0,
                        '&:hover': { bgcolor: t.kabut },
                      }}
                    >
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0 }}>
                        {/* Kolom jam disembunyikan di ponsel, jadi jamnya ikut masuk ke kartu. */}
                        <Box
                          sx={{
                            display: { xs: 'block', sm: 'none' },
                            font: `600 13px/1.5 ${FONT_ISI}`,
                            color: t.t5,
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {perBulan ? `${tanggalRingkas(e.tanggal)} · ` : ''}
                          {e.jam_mulai}
                          {e.jam_selesai ? `–${e.jam_selesai}` : ''}
                        </Box>
                        {/* Di Riwayat Murid nama muridnya sudah ada di kepala panel, jadi judul yang ditonjolkan. */}
                        {tanpaNama ? (
                          <Box component="b" sx={{ font: `600 14px/1.5 ${FONT_ISI}` }}>
                            {e.judul}
                          </Box>
                        ) : (
                          <>
                            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '0 10px' }}>
                              <Box component="b" sx={{ font: `600 14px/1.5 ${FONT_ISI}` }}>
                                {(e.siswa || []).map((s) => s.nama).join(', ') || 'Tanpa murid'}
                              </Box>
                              <Box component="small" sx={{ fontSize: 14, lineHeight: 1.5, color: t.t5 }}>
                                {(e.siswa || []).length > 1
                                  ? `${new Set((e.siswa || []).map((s) => s.kelas?.nama)).size} kelas`
                                  : e.siswa?.[0]?.kelas?.nama}
                              </Box>
                            </Box>
                            <Box sx={{ fontSize: 14, lineHeight: 1.65, color: t.t9 }}>{e.judul}</Box>
                          </>
                        )}
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 10px', fontSize: 14, lineHeight: 1.6, color: t.t5 }}>
                          <span>{e.jenis_layanan?.label}</span>
                          <Box aria-hidden sx={{ width: 3, height: 3, borderRadius: '50%', bgcolor: t.t4 }} />
                          <span>{e.kategori?.label}</span>
                          {e.rahasia && (
                            <>
                              <Box aria-hidden sx={{ width: 3, height: 3, borderRadius: '50%', bgcolor: t.t4 }} />
                              <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: t.t7 }}>
                                <IconLock size={12} /> Rahasia
                              </Box>
                            </>
                          )}
                          <Box aria-hidden sx={{ width: 3, height: 3, borderRadius: '50%', bgcolor: t.t4 }} />
                          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: t.t7 }}>
                            <IconUser size={12} /> {e.bk?.nama}
                          </Box>
                        </Box>
                        {chipAkses && (
                          <Box>
                            <Tag nada="netral" icon={IconLockOpen}>
                              {chipAkses.label}
                            </Tag>
                          </Box>
                        )}
                      </Box>

                      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: '8px', pt: '1px', font: `600 13px/1.4 ${FONT_ISI}`, color: t.t9, whiteSpace: 'nowrap', gridColumn: { xs: '1', sm: 'auto' } }}>
                        <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: warnaStatus(t, e.status?.kode) }} />
                        {status.label}
                      </Box>

                      <Box sx={{ pt: '3px', color: t.t5, display: 'flex', transform: buka ? 'rotate(180deg)' : 'none', transition: 'transform .15s ease' }}>
                        <IconChevronDown size={16} />
                      </Box>
                    </ButtonBase>

                    {buka && (
                      <Box sx={{ p: { xs: '4px 16px 16px', sm: '4px 24px 24px' } }}>
                        {isiLewatDetail(e) ? (
                          <RincianRahasia id={e.id} hariIni={hariIni} />
                        ) : (
                          <IsiCatatan entri={e} hariIni={hariIni} />
                        )}
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                          <TombolKecil onClick={() => onDetail(e)}>Lihat rincian</TombolKecil>
                          {e.bisa_ubah && onUbah && (
                            <TombolKecil onClick={() => onUbah(e)}>Ubah</TombolKecil>
                          )}
                          {e.bisa_ubah && onHapus && (
                            <TombolKecil onClick={() => onHapus(e)} sx={{ color: t.darurat }}>
                              Hapus
                            </TombolKecil>
                          )}
                        </Box>
                      </Box>
                    )}
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>
      ))}

      {(entriList.length < total || onAwal) && (
        <Box sx={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '12px', mt: '8px' }}>
          {onAwal && <TombolKecil onClick={onAwal}>Kembali ke catatan terbaru</TombolKecil>}
          {entriList.length < total && (
            <TombolKecil onClick={sedangMuat ? undefined : onMuatLagi}>
              {sedangMuat ? 'Memuat...' : labelMuat}
            </TombolKecil>
          )}
        </Box>
      )}
    </Box>
  );
};

LinimasaJurnal.propTypes = {
  entriList: PropTypes.array.isRequired,
  total: PropTypes.number,
  hariIni: PropTypes.string.isRequired,
  perBulan: PropTypes.bool,
  tanpaNama: PropTypes.bool,
  isLoading: PropTypes.bool,
  isError: PropTypes.bool,
  pesanGalat: PropTypes.string,
  onCobaLagi: PropTypes.func,
  adaSaringan: PropTypes.bool,
  onDetail: PropTypes.func.isRequired,
  onUbah: PropTypes.func,
  onHapus: PropTypes.func,
  onTambah: PropTypes.func,
  onMuatLagi: PropTypes.func.isRequired,
  labelMuat: PropTypes.string,
  sedangMuat: PropTypes.bool,
  onAwal: PropTypes.func,
  /** Rancangan Jurnal Harian; prop lain untuknya (zona, konfirmasiHapus, onAturUlang, semuaTanggal) diteruskan apa adanya. */
  harian: PropTypes.bool,
};

export default LinimasaJurnal;
