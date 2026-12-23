import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconClock } from '@tabler/icons-react';
import {
  FONT_ISI, FONT_JUDUL, RADIUS, RADIUS_TAG, campurWarna, useToken,
} from '../tampilan/tokenBk';
import { BULAN_PENDEK, HARI_PANJANG, HARI_PENDEK, hariKe, labelTanggal } from '../tampilan/hariBk';
import BarisSesi from './BarisSesi';
import {
  JAM_AKHIR,
  JAM_AWAL,
  TINGGI_JAM,
  deretHari,
  jamTitik,
  labelSesi,
  lajurSesi,
  namaRingkas,
  petakRentang,
  posisiSesi,
  sudahLewat,
  urutWaktu,
} from './kalenderBkUtil';

const LEBAR_SUMBU = 56;
const LEBAR_HARI = 96;
const LEBAR_LAJUR = 56; // hari yang padat dilebarkan supaya tiap lajur masih bisa ditekan
const MAKS_ITEM_BULAN = 3;

const tanggalKe = (ymd) => Number(ymd.slice(8));
const bulanPendek = (ymd) => BULAN_PENDEK[Number(ymd.slice(5, 7)) - 1];

/**
 * Warna kotak sesi menurut status dan kepemilikan (rancangan .jd-ev): milik sendiri berlatar merek, milik BK lain
 * berlatar kabut, selesai hijau lembut, tidak hadir merah lembut, dibatalkan bercoret; yang terlambat bergaris putus.
 */
const gayaSesi = (t, j, telat) => {
  const kode = j.status?.kode || 'terjadwal';
  let dasar = j.bisa_ubah === false
    ? { bg: t.kabut, garis: t.garis, teks: t.t7 }
    : { bg: t.m100, garis: t.m300, teks: t.m800 };
  if (kode === 'selesai') dasar = { bg: campurWarna(t.sukses, t.kertas, 12), garis: campurWarna(t.sukses, t.garis, 35), teks: t.t9 };
  if (kode === 'tidak_hadir') dasar = { bg: campurWarna(t.darurat, t.kertas, 8), garis: campurWarna(t.darurat, t.garis, 30), teks: t.t9 };
  if (kode === 'dibatalkan') dasar = { bg: t.kertas, garis: t.garis, teks: t.t5 };
  return {
    bgcolor: dasar.bg,
    color: dasar.teks,
    border: telat ? `1px dashed ${t.telat}` : `1px solid ${dasar.garis}`,
  };
};

const coret = (j) => (j.status?.kode === 'dibatalkan' ? 'line-through' : 'none');

/** Berlaku saat kartu sesi (bukan layar) lebih sempit dari `px`. */
const kartuDiBawah = (px) => `@container (max-width: ${px - 0.02}px)`;

/**
 * Kalender jadwal konseling (rancangan .jd-sc, .jd-mo, .jd-ag) untuk rentang `dari` sampai `sampai`. Menekan sesi
 * membuka rinciannya; menekan kolom kosong membuat jadwal pada jam itu.
 */
const KalenderBk = ({
  jadwalList,
  tampilan,
  dari,
  sampai,
  hariIni,
  sekarangMenit,
  pilihId = null,
  tampilkanBk = false,
  onPilihSesi,
  onPilihSlot,
  onPilihHari,
  onHasil,
  sedangKirim = false,
}) => {
  const t = useToken();
  const perHari = new Map();
  jadwalList
    .filter((j) => j.tanggal >= dari && j.tanggal <= sampai)
    .sort(urutWaktu)
    .forEach((j) => {
      if (!perHari.has(j.tanggal)) perHari.set(j.tanggal, []);
      perHari.get(j.tanggal).push(j);
    });
  const sesiHari = (ymd) => perHari.get(ymd) || [];
  const telatkah = (j) => sudahLewat(j, hariIni, sekarangMenit);
  const wadah = { border: `1px solid ${t.garis}`, borderRadius: `${RADIUS}px`, bgcolor: t.kertas };

  // ─── Grid waktu, satu sampai tujuh hari ──────────────────────────────────────
  if (tampilan === 'minggu' || tampilan === 'hari') {
    const hari = deretHari(dari, sampai);
    const rinci = hari.length <= 2;
    const tinggiBadan = (JAM_AKHIR - JAM_AWAL) * TINGGI_JAM;
    const jamList = Array.from({ length: JAM_AKHIR - JAM_AWAL }, (_, i) => JAM_AWAL + i);
    const isiHari = hari.map((ymd) => {
      const sesi = sesiHari(ymd);
      const lajur = lajurSesi(sesi);
      const terbanyak = Math.max(1, ...[...lajur.values()].map((l) => l.jumlahLajur));
      return { sesi, lajur, lebar: Math.max(LEBAR_HARI, terbanyak * LEBAR_LAJUR) };
    });
    const kolomGrid = `${LEBAR_SUMBU}px ${isiHari.map((h) => `minmax(${h.lebar}px, 1fr)`).join(' ')}`;
    const lebarMin = isiHari.reduce((jumlah, h) => jumlah + h.lebar, LEBAR_SUMBU);

    return (
      <Box sx={{ position: 'relative', overflowX: 'auto', ...wadah }}>
        <Box sx={{ minWidth: `${lebarMin}px`, borderRadius: '0px' }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: kolomGrid, borderBottom: `1px solid ${t.garis}`, bgcolor: t.kabut, borderRadius: '0px' }}>
            <span />
            {hari.map((ymd) => {
              const iniHariIni = ymd === hariIni;
              const namaHari = hari.length === 1 ? HARI_PANJANG[hariKe(ymd)] : HARI_PENDEK[hariKe(ymd)];
              const gaya = {
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '4px',
                p: '12px 4px',
                borderLeft: `1px solid ${t.garis}`,
                borderRadius: '0px',
                color: t.t7,
                fontFamily: FONT_ISI,
              };
              const isi = (
                <>
                  <Box component="small" sx={{ font: `600 12px/1.2 ${FONT_ISI}` }}>{namaHari}</Box>
                  <Box
                    component="b"
                    sx={{
                      minWidth: 32,
                      p: '3px 8px',
                      borderRadius: '8px',
                      font: `600 16px/1.3 ${FONT_JUDUL}`,
                      textAlign: 'center',
                      color: iniHariIni ? '#fff' : t.t9,
                      bgcolor: iniHariIni ? t.m600 : 'transparent',
                    }}
                  >
                    {tanggalKe(ymd)}
                  </Box>
                </>
              );
              return hari.length === 1 ? (
                <Box key={ymd} sx={gaya}>{isi}</Box>
              ) : (
                <ButtonBase
                  key={ymd}
                  onClick={() => onPilihHari(ymd)}
                  aria-label={`Buka ${labelTanggal(ymd)}`}
                  sx={{ ...gaya, '&:hover': { bgcolor: t.m50 } }}
                >
                  {isi}
                </ButtonBase>
              );
            })}
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: kolomGrid, borderRadius: '0px' }}>
            <Box aria-hidden sx={{ position: 'relative', height: tinggiBadan, borderRadius: '0px' }}>
              {jamList.map((jam, i) => (
                <Box
                  key={jam}
                  component="span"
                  sx={{ position: 'absolute', right: 8, top: i * TINGGI_JAM, mt: '4px', fontSize: 13, lineHeight: 1.2, color: t.t5 }}
                >
                  {String(jam).padStart(2, '0')}.00
                </Box>
              ))}
            </Box>
            {hari.map((ymd, indeks) => {
              const iniHariIni = ymd === hariIni;
              const { sesi, lajur } = isiHari[indeks];
              return (
                <Box
                  key={ymd}
                  onClick={(e) => {
                    const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                    const jam = Math.max(JAM_AWAL, Math.min(JAM_AKHIR - 1, JAM_AWAL + Math.floor(y / TINGGI_JAM)));
                    onPilihSlot(ymd, `${String(jam).padStart(2, '0')}:00`);
                  }}
                  sx={{
                    position: 'relative',
                    height: tinggiBadan,
                    borderLeft: `1px solid ${t.garis}`,
                    borderRadius: '0px',
                    cursor: 'cell',
                    bgcolor: iniHariIni ? t.m50 : 'transparent',
                  }}
                >
                  {/* Garis jam digambar sebagai elemen garis; portal di repo ini tanpa gradasi. */}
                  {jamList.map((jam, i) => (i === 0 ? null : (
                    <Box
                      key={`garis-${jam}`}
                      aria-hidden
                      sx={{ position: 'absolute', left: 0, right: 0, top: i * TINGGI_JAM, height: '1px', borderRadius: '0px', bgcolor: t.garis, pointerEvents: 'none' }}
                    />
                  )))}
                  {iniHariIni && sekarangMenit != null && sekarangMenit >= JAM_AWAL * 60 && sekarangMenit <= JAM_AKHIR * 60 && (
                    <Box
                      aria-hidden
                      sx={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: ((sekarangMenit - JAM_AWAL * 60) / 60) * TINGGI_JAM,
                        height: 2,
                        borderRadius: '0px',
                        bgcolor: t.darurat,
                        pointerEvents: 'none',
                        zIndex: 3,
                        '&::before': {
                          content: '""',
                          position: 'absolute',
                          left: -4,
                          top: -3,
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          bgcolor: t.darurat,
                        },
                      }}
                    />
                  )}
                  {sesi.map((j) => {
                    const pos = posisiSesi(j.jam_mulai, j.jam_selesai);
                    if (!pos) return null;
                    const { lajur: ke, jumlahLajur } = lajur.get(j.id);
                    const lebar = 100 / jumlahLajur;
                    const telat = telatkah(j);
                    const bukanTerjadwal = j.status?.kode !== 'terjadwal';
                    const kecil = rinci
                      ? [j.jenis_layanan?.label, j.lokasi].filter(Boolean).join(' · ')
                      : bukanTerjadwal && j.status?.label;
                    // Kartu rancangan (.jd-ev: 6px 8px, jam 13px) memotong sesi pendek dan lajur sempit. Isinya dirapatkan
                    // hanya saat tidak muat; yang disembunyikan tetap ada di nama aksesibel atau rincian saat diketuk.
                    const tampilKecil = Boolean(kecil) && pos.tinggi >= 57;
                    const pendek = pos.tinggi < (tampilKecil ? 69 : 50);
                    const ikon = telat ? 14 : 0; // ikon jam 12px dan jaraknya
                    // Jam "08.00–08.30" selebar 73px (13px) atau 68px (12px); ambang di bawah menambah jarak dan ikon.
                    const sempit = kartuDiBawah(90 + (telat ? 16 : 0));
                    const sisi = { px: '8px', [sempit]: { px: '2px' } };
                    const satuBaris = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
                    return (
                      <ButtonBase
                        key={j.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onPilihSesi(j);
                        }}
                        aria-label={labelSesi(j, telat)}
                        sx={{
                          position: 'absolute',
                          left: `calc(${ke * lebar}% + 2px)`,
                          width: `calc(${lebar}% - 4px)`,
                          top: pos.atas,
                          height: pos.tinggi,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'stretch',
                          justifyContent: 'flex-start',
                          gap: pendek ? 0 : '2px',
                          p: pendek ? '2px 0' : '6px 0',
                          containerType: 'inline-size',
                          borderRadius: '8px',
                          overflow: 'hidden',
                          textAlign: 'left',
                          fontFamily: FONT_ISI,
                          zIndex: 1,
                          ...gayaSesi(t, j, telat),
                          boxShadow: pilihId === j.id ? `0 0 0 2px ${t.m600}` : 'none',
                          '&:hover': { filter: 'brightness(0.97)' },
                          '&.Mui-focusVisible': { outline: `3px solid ${t.m300}`, outlineOffset: '1px' },
                        }}
                      >
                        <Box component="span" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', fontSize: 13, lineHeight: 1.3, whiteSpace: 'nowrap', borderRadius: '0px', ...sisi, [sempit]: { px: '2px', gap: '2px' }, [kartuDiBawah(78 + ikon)]: { fontSize: 12 }, '& > svg': { flex: '0 0 auto' } }}>
                          <Box component="span" sx={{ minWidth: 0, borderRadius: '0px', ...satuBaris }}>
                            {jamTitik(j.jam_mulai)}
                            <Box component="span" sx={{ [kartuDiBawah(73 + ikon)]: { display: 'none' } }}>{rinci ? ' – ' : '–'}{jamTitik(j.jam_selesai)}</Box>
                            {rinci && bukanTerjadwal ? ` · ${j.status?.label}` : ''}
                          </Box>
                          {telat && <IconClock size={12} stroke={2.2} />}
                        </Box>
                        {pos.tinggi >= 40 && (
                          <Box component="b" sx={{ font: `600 12px/1.35 ${FONT_ISI}`, ...satuBaris, ...sisi, textDecoration: coret(j) }}>
                            {namaRingkas(j)}
                          </Box>
                        )}
                        {tampilKecil && (
                          <Box component="small" sx={{ fontSize: 13, lineHeight: 1.35, ...satuBaris, ...sisi }}>
                            {kecil}
                          </Box>
                        )}
                      </ButtonBase>
                    );
                  })}
                </Box>
              );
            })}
          </Box>
        </Box>
      </Box>
    );
  }

  // ─── Tampilan bulan ──────────────────────────────────────────────────────────
  if (tampilan === 'bulan') {
    const kolom = { display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', minWidth: 680, borderRadius: '0px' };
    return (
      <Box sx={{ overflowX: 'auto', ...wadah }}>
        <Box sx={{ ...kolom, bgcolor: t.kabut }}>
          {HARI_PENDEK.map((h) => (
            <Box key={h} component="span" sx={{ p: '12px', font: `600 12px/1.2 ${FONT_ISI}`, color: t.t7 }}>{h}</Box>
          ))}
        </Box>
        <Box sx={kolom}>
          {petakRentang(dari, sampai).map((ymd, i) => {
            const luar = ymd < dari || ymd > sampai;
            const iniHariIni = ymd === hariIni;
            const isi = sesiHari(ymd);
            return (
              <Box
                key={ymd}
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                  minHeight: 120,
                  minWidth: 0,
                  p: '8px',
                  borderTop: `1px solid ${t.garis}`,
                  borderLeft: i % 7 === 0 ? 0 : `1px solid ${t.garis}`,
                  borderRadius: '0px',
                  bgcolor: iniHariIni ? t.m50 : luar ? t.kabut : 'transparent',
                }}
              >
                <ButtonBase
                  onClick={() => onPilihHari(ymd)}
                  aria-label={`Buka ${labelTanggal(ymd)}`}
                  sx={{
                    alignSelf: 'flex-start',
                    flex: '0 0 auto',
                    minWidth: 28,
                    height: 28,
                    px: '6px',
                    borderRadius: '8px',
                    font: `600 13px/1 ${FONT_ISI}`,
                    color: iniHariIni ? '#fff' : luar ? t.t5 : t.t9,
                    bgcolor: iniHariIni ? t.m600 : 'transparent',
                  }}
                >
                  {tanggalKe(ymd)}{tanggalKe(ymd) === 1 ? ` ${bulanPendek(ymd)}` : ''}
                </ButtonBase>
                {isi.slice(0, MAKS_ITEM_BULAN).map((j) => {
                  const telat = telatkah(j);
                  const { bgcolor, color } = gayaSesi(t, j, telat);
                  return (
                    <ButtonBase
                      key={j.id}
                      onClick={() => onPilihSesi(j)}
                      aria-label={labelSesi(j, telat)}
                      sx={{
                        display: 'flex',
                        flex: '0 0 auto',
                        gap: '6px',
                        alignItems: 'baseline',
                        justifyContent: 'flex-start',
                        width: '100%',
                        p: '3px 6px',
                        borderRadius: `${RADIUS_TAG}px`,
                        font: `600 12px/1.4 ${FONT_ISI}`,
                        textAlign: 'left',
                        overflow: 'hidden',
                        whiteSpace: 'nowrap',
                        bgcolor: j.status?.kode === 'dibatalkan' ? t.kabut : bgcolor,
                        color,
                        textDecoration: coret(j),
                      }}
                    >
                      <Box component="span" sx={{ fontWeight: 400, fontSize: 13 }}>{jamTitik(j.jam_mulai)}</Box>
                      <Box component="span" sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', borderRadius: '0px' }}>
                        {namaRingkas(j)}
                      </Box>
                    </ButtonBase>
                  );
                })}
                {isi.length > MAKS_ITEM_BULAN && (
                  <ButtonBase
                    onClick={() => onPilihHari(ymd)}
                    sx={{ alignSelf: 'flex-start', minHeight: 28, px: '6px', color: t.m600, font: `600 12px/1 ${FONT_ISI}` }}
                  >
                    +{isi.length - MAKS_ITEM_BULAN} lagi
                  </ButtonBase>
                )}
              </Box>
            );
          })}
        </Box>
      </Box>
    );
  }

  // ─── Tampilan agenda ─────────────────────────────────────────────────────────
  // Rentang satu hari tetap menampilkan harinya walau kosong.
  const tanggalAgenda = dari === sampai ? [dari] : [...perHari.keys()];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '24px', borderRadius: '0px' }}>
      {tanggalAgenda.map((ymd) => {
        const isi = sesiHari(ymd);
        return (
          <Box component="section" key={ymd}>
            <Box component="h3" sx={{ display: 'flex', alignItems: 'center', gap: '12px', m: '0 0 12px', font: `600 14px/1.5 ${FONT_JUDUL}`, color: t.t9 }}>
              <span>{HARI_PANJANG[hariKe(ymd)]}, {tanggalKe(ymd)} {bulanPendek(ymd)}</span>
              {ymd === hariIni && (
                <Box component="em" sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 20, px: '6px', borderRadius: `${RADIUS_TAG}px`, bgcolor: t.kabut, color: t.t7, font: `600 11px/1 ${FONT_ISI}`, fontStyle: 'normal' }}>
                  Hari ini
                </Box>
              )}
              <Box component="small" sx={{ ml: 'auto', font: `400 13px/1.4 ${FONT_ISI}`, color: t.t5 }}>
                {isi.length ? `${isi.length} sesi` : 'Tidak ada jadwal'}
              </Box>
            </Box>
            {isi.length > 0 && (
              <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, overflow: 'hidden', ...wadah }}>
                {isi.map((j) => (
                  <BarisSesi
                    key={j.id}
                    jadwal={j}
                    telat={telatkah(j)}
                    tampilkanBk={tampilkanBk}
                    onPilih={onPilihSesi}
                    onHasil={onHasil}
                    sedangKirim={sedangKirim}
                  />
                ))}
              </Box>
            )}
          </Box>
        );
      })}
      {tanggalAgenda.length === 0 && (
        <Box component="p" sx={{ m: 0, fontSize: 14, color: t.t7 }}>Tidak ada jadwal pada rentang ini.</Box>
      )}
    </Box>
  );
};

KalenderBk.propTypes = {
  jadwalList: PropTypes.array.isRequired,
  tampilan: PropTypes.oneOf(['minggu', 'hari', 'bulan', 'agenda']).isRequired,
  dari: PropTypes.string.isRequired,
  sampai: PropTypes.string.isRequired,
  hariIni: PropTypes.string.isRequired,
  sekarangMenit: PropTypes.number,
  pilihId: PropTypes.string,
  tampilkanBk: PropTypes.bool,
  onPilihSesi: PropTypes.func.isRequired,
  onPilihSlot: PropTypes.func.isRequired,
  onPilihHari: PropTypes.func.isRequired,
  onHasil: PropTypes.func,
  sedangKirim: PropTypes.bool,
};

export default KalenderBk;
