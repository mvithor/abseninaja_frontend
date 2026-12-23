import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconClock } from '@tabler/icons-react';
import { FONT_ISI, FONT_JUDUL, RADIUS, RADIUS_TAG, campurWarna, useToken } from '../tampilan/tokenBk';
import {
  JAM_AKHIR,
  JAM_AWAL,
  TINGGI_JAM,
  hariTampilan,
  keYMD,
  labelBulanPendek,
  labelHariPendek,
  lajurSesi,
  posisiSesi,
  sudahLewat,
} from './kalenderBkUtil';

const LEBAR_SUMBU = 56;
const LEBAR_HARI = 96;
const LEBAR_LAJUR = 56; // hari yang padat dilebarkan supaya tiap lajur masih bisa ditekan
const MAKS_ITEM_BULAN = 3;

/** Nama murid ringkas untuk kotak sesi: satu nama, sisanya dihitung. */
const namaSesi = (j) => {
  const daftar = j.siswa || [];
  if (!daftar.length) return 'Tanpa murid';
  return daftar.length > 1 ? `${daftar[0].nama} +${daftar.length - 1}` : daftar[0].nama;
};

/**
 * Warna kotak sesi menurut status dan kepemilikan (prototipe .jd-ev):
 * milik sendiri berlatar merek, milik BK lain berlatar kabut, selesai hijau lembut,
 * tidak hadir merah lembut, dibatalkan abu bercoret, dan yang terlambat diberi garis putus amber.
 */
const gayaSesi = (t, j, telat) => {
  const kode = j.status?.kode || 'terjadwal';
  const dasar =
    kode === 'selesai'
      ? { bg: campurWarna(t.sukses, t.kertas, 12), garis: campurWarna(t.sukses, t.garis, 35), teks: t.t9 }
      : kode === 'tidak_hadir'
        ? { bg: campurWarna(t.darurat, t.kertas, 8), garis: campurWarna(t.darurat, t.garis, 30), teks: t.t9 }
        : kode === 'dibatalkan'
          ? { bg: t.kertas, garis: t.garis, teks: t.t5 }
          : j.bisa_ubah === false
            ? { bg: t.kabut, garis: t.garis, teks: t.t7 }
            : { bg: t.m100, garis: t.m300, teks: t.m800 };
  return {
    bgcolor: dasar.bg,
    color: dasar.teks,
    border: `1px solid ${telat ? t.telat : dasar.garis}`,
    borderStyle: telat ? 'dashed' : 'solid',
    coret: kode === 'dibatalkan',
  };
};

/**
 * Kalender jadwal konseling (prototipe .jd-sc / .jd-mo / .jd-ag). Empat tampilan: minggu, hari,
 * bulan, dan agenda. Menekan kotak sesi membuka rinciannya; menekan kolom kosong membuat jadwal
 * baru pada jam itu.
 */
const KalenderBk = ({
  jadwalList,
  tampilan,
  tanggal,
  hariIni,
  sekarangMenit,
  onPilihSesi,
  onPilihSlot,
  onPilihHari,
}) => {
  const t = useToken();
  const hari = hariTampilan(tanggal, tampilan);
  const perHari = (ymd) =>
    jadwalList
      .filter((j) => j.tanggal === ymd)
      .sort((a, b) => String(a.jam_mulai).localeCompare(String(b.jam_mulai)));

  // Topik hanya muat bila kotaknya cukup tinggi; sesi pendek cukup jam dan nama murid.
  const kotakSesi = (j, gaya, telat, tinggi) => (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', fontSize: 13, lineHeight: 1.3, whiteSpace: 'nowrap' }}>
        <span>
          {j.jam_mulai}
          {j.jam_selesai ? `–${j.jam_selesai}` : ''}
        </span>
        {telat && <IconClock size={13} />}
      </Box>
      <Box
        component="b"
        sx={{
          font: `600 12px/1.35 ${FONT_ISI}`,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          textDecoration: gaya.coret ? 'line-through' : 'none',
        }}
      >
        {namaSesi(j)}
      </Box>
      {j.topik && tinggi >= 76 && (
        <Box component="small" sx={{ fontSize: 13, lineHeight: 1.35, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {j.topik}
        </Box>
      )}
    </>
  );

  // ─── Tampilan minggu dan hari: grid waktu ────────────────────────────────────
  if (tampilan === 'minggu' || tampilan === 'hari') {
    const tinggiBadan = (JAM_AKHIR - JAM_AWAL) * TINGGI_JAM;
    const jamList = Array.from({ length: JAM_AKHIR - JAM_AWAL }, (_, i) => JAM_AWAL + i);
    const isiHari = hari.map((d) => {
      const sesi = perHari(keYMD(d));
      const lajur = lajurSesi(sesi);
      const terbanyak = Math.max(1, ...[...lajur.values()].map((l) => l.jumlahLajur));
      return { sesi, lajur, lebar: Math.max(LEBAR_HARI, terbanyak * LEBAR_LAJUR) };
    });
    const kolomGrid = `${LEBAR_SUMBU}px ${isiHari.map((h) => `minmax(${h.lebar}px, 1fr)`).join(' ')}`;
    const lebarMin = isiHari.reduce((jumlah, h) => jumlah + h.lebar, LEBAR_SUMBU);

    return (
      <Box sx={{ position: 'relative', overflowX: 'auto', border: `1px solid ${t.garis}`, borderRadius: `${RADIUS}px`, bgcolor: t.kertas }}>
        <Box sx={{ minWidth: `${lebarMin}px` }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: kolomGrid, borderBottom: `1px solid ${t.garis}`, bgcolor: t.kabut }}>
            <Box />
            {hari.map((d) => {
              const ymd = keYMD(d);
              const iniHariIni = ymd === hariIni;
              return (
                <ButtonBase
                  key={ymd}
                  onClick={() => onPilihHari(d)}
                  aria-label={`Buka tampilan hari ${d.getDate()} ${labelBulanPendek(d)}`}
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '4px',
                    p: '12px 4px',
                    borderLeft: `1px solid ${t.garis}`,
                    borderRadius: 0,
                    color: t.t7,
                    '&:hover': { bgcolor: t.m50 },
                  }}
                >
                  <Box component="small" sx={{ font: `600 12px/1.2 ${FONT_ISI}` }}>
                    {labelHariPendek(d)}
                  </Box>
                  <Box
                    component="b"
                    sx={{
                      minWidth: 32,
                      px: '8px',
                      py: '3px',
                      borderRadius: '8px',
                      font: `600 16px/1.3 ${FONT_JUDUL}`,
                      textAlign: 'center',
                      color: iniHariIni ? '#fff' : t.t9,
                      bgcolor: iniHariIni ? t.m600 : 'transparent',
                    }}
                  >
                    {d.getDate()}
                  </Box>
                </ButtonBase>
              );
            })}
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: kolomGrid }}>
            <Box sx={{ position: 'relative', height: tinggiBadan }}>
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
            {hari.map((d, indeksHari) => {
              const ymd = keYMD(d);
              const iniHariIni = ymd === hariIni;
              const { sesi, lajur } = isiHari[indeksHari];
              return (
                <Box
                  key={ymd}
                  onClick={(e) => {
                    const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                    const jam = Math.min(JAM_AKHIR - 1, JAM_AWAL + Math.floor(y / TINGGI_JAM));
                    onPilihSlot(d, `${String(jam).padStart(2, '0')}:00`);
                  }}
                  sx={{
                    position: 'relative',
                    height: tinggiBadan,
                    borderLeft: `1px solid ${t.garis}`,
                    cursor: 'cell',
                    bgcolor: iniHariIni ? t.m50 : 'transparent',
                  }}
                >
                  {/* Garis jam digambar sebagai elemen garis; portal di repo ini tanpa gradasi. */}
                  {jamList.map((jam, i) =>
                    i === 0 ? null : (
                      <Box
                        key={`garis-${jam}`}
                        aria-hidden
                        sx={{
                          position: 'absolute',
                          left: 0,
                          right: 0,
                          top: i * TINGGI_JAM,
                          height: '1px',
                          bgcolor: t.garis,
                          pointerEvents: 'none',
                        }}
                      />
                    ),
                  )}
                  {iniHariIni && sekarangMenit != null && sekarangMenit >= JAM_AWAL * 60 && sekarangMenit <= JAM_AKHIR * 60 && (
                    <Box
                      aria-hidden
                      sx={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: ((sekarangMenit - JAM_AWAL * 60) / 60) * TINGGI_JAM,
                        height: 2,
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
                    const telat = sudahLewat(j, hariIni, sekarangMenit);
                    const gaya = gayaSesi(t, j, telat);
                    return (
                      <ButtonBase
                        key={j.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onPilihSesi(j);
                        }}
                        aria-label={`${j.jam_mulai} sampai ${j.jam_selesai}, ${namaSesi(j)}, ${j.status?.label || ''}. Buka rincian`}
                        sx={{
                          position: 'absolute',
                          ...(jumlahLajur === 1
                            ? { left: 4, right: 4 }
                            : { left: `calc(${ke * lebar}% + 2px)`, width: `calc(${lebar}% - 4px)` }),
                          top: pos.atas,
                          height: pos.tinggi,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'stretch',
                          justifyContent: 'flex-start',
                          gap: '2px',
                          p: '6px 8px',
                          borderRadius: '8px',
                          overflow: 'hidden',
                          textAlign: 'left',
                          zIndex: 1,
                          ...gaya,
                          '&:hover': { filter: 'brightness(0.97)' },
                        }}
                      >
                        {kotakSesi(j, gaya, telat, pos.tinggi)}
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
    const bulanAktif = tanggal.getMonth();
    return (
      <Box sx={{ overflowX: 'auto', border: `1px solid ${t.garis}`, borderRadius: `${RADIUS}px`, bgcolor: t.kertas }}>
        <Box sx={{ minWidth: 680 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', bgcolor: t.kabut }}>
            {hari.slice(0, 7).map((d) => (
              <Box key={keYMD(d)} component="span" sx={{ p: '12px', font: `600 12px/1.2 ${FONT_ISI}`, color: t.t7 }}>
                {labelHariPendek(d)}
              </Box>
            ))}
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
            {hari.map((d, i) => {
              const ymd = keYMD(d);
              const luar = d.getMonth() !== bulanAktif;
              const iniHariIni = ymd === hariIni;
              const isi = perHari(ymd);
              return (
                <Box
                  key={ymd}
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    minHeight: 120,
                    p: '8px',
                    borderTop: `1px solid ${t.garis}`,
                    borderLeft: i % 7 === 0 ? 0 : `1px solid ${t.garis}`,
                    bgcolor: luar ? t.kabut : iniHariIni ? t.m50 : 'transparent',
                  }}
                >
                  <ButtonBase
                    onClick={() => onPilihHari(d)}
                    aria-label={`Buka ${d.getDate()} ${labelBulanPendek(d)}`}
                    sx={{
                      alignSelf: 'flex-start',
                      minWidth: 28,
                      height: 28,
                      px: '6px',
                      borderRadius: '8px',
                      font: `600 13px/1 ${FONT_ISI}`,
                      color: iniHariIni ? '#fff' : luar ? t.t5 : t.t9,
                      bgcolor: iniHariIni ? t.m600 : 'transparent',
                    }}
                  >
                    {d.getDate()}
                  </ButtonBase>
                  {isi.slice(0, MAKS_ITEM_BULAN).map((j) => {
                    const telat = sudahLewat(j, hariIni, sekarangMenit);
                    const gaya = gayaSesi(t, j, telat);
                    return (
                      <ButtonBase
                        key={j.id}
                        onClick={() => onPilihSesi(j)}
                        aria-label={`${j.jam_mulai} ${namaSesi(j)}. Buka rincian`}
                        sx={{
                          display: 'flex',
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
                          bgcolor: gaya.bgcolor,
                          color: gaya.color,
                          textDecoration: gaya.coret ? 'line-through' : 'none',
                        }}
                      >
                        {j.jam_mulai}
                        <Box component="span" sx={{ fontWeight: 400, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {namaSesi(j)}
                        </Box>
                      </ButtonBase>
                    );
                  })}
                  {isi.length > MAKS_ITEM_BULAN && (
                    <ButtonBase
                      onClick={() => onPilihHari(d)}
                      sx={{ alignSelf: 'flex-start', minHeight: 28, px: '6px', color: t.m600, font: `600 12px/1 ${FONT_ISI}` }}
                    >
                      +{isi.length - MAKS_ITEM_BULAN} lainnya
                    </ButtonBase>
                  )}
                </Box>
              );
            })}
          </Box>
        </Box>
      </Box>
    );
  }

  // ─── Tampilan agenda ─────────────────────────────────────────────────────────
  const kelompok = [...jadwalList]
    .sort((a, b) => `${a.tanggal}${a.jam_mulai}`.localeCompare(`${b.tanggal}${b.jam_mulai}`))
    .reduce((acc, j) => {
      (acc[j.tanggal] = acc[j.tanggal] || []).push(j);
      return acc;
    }, {});
  const tanggalAgenda = Object.keys(kelompok);

  if (!tanggalAgenda.length) {
    return (
      <Box sx={{ p: '40px 20px', textAlign: 'center', border: `1px solid ${t.garis}`, borderRadius: `${RADIUS}px`, bgcolor: t.kertas, color: t.t5, fontSize: 15 }}>
        Tidak ada sesi pada rentang ini.
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {tanggalAgenda.map((ymd) => {
        const d = new Date(`${ymd}T12:00:00`);
        return (
          <Box key={ymd}>
            <Box component="h3" sx={{ display: 'flex', alignItems: 'center', gap: '12px', m: '0 0 12px', font: `600 14px/1.5 ${FONT_JUDUL}`, color: t.t9 }}>
              {labelHariPendek(d)}, {d.getDate()} {labelBulanPendek(d)} {d.getFullYear()}
              {ymd === hariIni && (
                <Box component="span" sx={{ px: '8px', py: '2px', borderRadius: `${RADIUS_TAG}px`, bgcolor: t.m100, color: t.m800, font: `600 12px/1.4 ${FONT_ISI}` }}>
                  Hari ini
                </Box>
              )}
              <Box component="small" sx={{ ml: 'auto', font: `400 13px/1.4 ${FONT_ISI}`, color: t.t5 }}>
                {kelompok[ymd].length} sesi
              </Box>
            </Box>
            <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, border: `1px solid ${t.garis}`, borderRadius: `${RADIUS}px`, overflow: 'hidden', bgcolor: t.kertas }}>
              {kelompok[ymd].map((j, i) => {
                const telat = sudahLewat(j, hariIni, sekarangMenit);
                return (
                  <Box component="li" key={j.id} sx={{ borderTop: i === 0 ? 0 : `1px solid ${t.garis}` }}>
                    <ButtonBase
                      onClick={() => onPilihSesi(j)}
                      aria-label={`${j.jam_mulai} ${namaSesi(j)}. Buka rincian`}
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: '64px minmax(0, 1fr)', sm: '64px minmax(0, 1fr) auto' },
                        gap: '16px',
                        width: '100%',
                        p: '16px 20px',
                        textAlign: 'left',
                        alignItems: 'start',
                        borderRadius: 0,
                        '&:hover': { bgcolor: t.kabut },
                      }}
                    >
                      <Box sx={{ font: `600 14px/1.5 ${FONT_JUDUL}`, color: t.t9, fontVariantNumeric: 'tabular-nums' }}>
                        {j.jam_mulai}
                        <Box component="small" sx={{ display: 'block', mt: '2px', font: `400 13px/1.5 ${FONT_ISI}`, color: t.t5 }}>
                          {j.jam_selesai}
                        </Box>
                      </Box>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                        <Box component="b" sx={{ font: `600 14px/1.5 ${FONT_ISI}` }}>
                          {(j.siswa || []).map((s) => s.nama).join(', ') || 'Tanpa murid'}
                        </Box>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '0 8px', fontSize: 14, lineHeight: 1.65, color: t.t7 }}>
                          <span>{j.jenis_layanan?.label}</span>
                          {j.lokasi && <span>· {j.lokasi}</span>}
                        </Box>
                        {j.topik && (
                          <Box component="small" sx={{ fontSize: 13, lineHeight: 1.65, color: t.t5 }}>
                            {j.topik}
                          </Box>
                        )}
                      </Box>
                      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: { xs: 'flex-start', sm: 'flex-end' }, gap: '8px', gridColumn: { xs: '2', sm: 'auto' } }}>
                        <TandaStatus kode={j.status?.kode} label={j.status?.label} />
                        {telat && (
                          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: t.telat, font: `600 13px/1.4 ${FONT_ISI}` }}>
                            <IconClock size={14} /> Belum diberi hasil
                          </Box>
                        )}
                      </Box>
                    </ButtonBase>
                  </Box>
                );
              })}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
};

/** Titik warna + nama status (prototipe .jd-s). Warna tidak pernah jadi satu-satunya penanda. */
export const TandaStatus = ({ kode, label }) => {
  const t = useToken();
  const warna =
    kode === 'selesai' ? t.sukses : kode === 'tidak_hadir' ? t.darurat : kode === 'dibatalkan' ? t.t5 : t.m500;
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: '8px', font: `600 13px/1.4 ${FONT_ISI}`, color: t.t9, whiteSpace: 'nowrap' }}>
      <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: warna }} />
      {label || 'Terjadwal'}
    </Box>
  );
};

TandaStatus.propTypes = { kode: PropTypes.string, label: PropTypes.string };

KalenderBk.propTypes = {
  jadwalList: PropTypes.array.isRequired,
  tampilan: PropTypes.oneOf(['minggu', 'hari', 'bulan', 'agenda']).isRequired,
  tanggal: PropTypes.instanceOf(Date).isRequired,
  hariIni: PropTypes.string.isRequired,
  sekarangMenit: PropTypes.number,
  onPilihSesi: PropTypes.func.isRequired,
  onPilihSlot: PropTypes.func.isRequired,
  onPilihHari: PropTypes.func.isRequired,
};

export default KalenderBk;
