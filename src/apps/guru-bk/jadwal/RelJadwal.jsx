import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconCircleCheck, IconClock } from '@tabler/icons-react';
import { FONT_ISI, FONT_JUDUL, RADIUS, RADIUS_TAG, useToken } from '../tampilan/tokenBk';
import { TandaStatus } from './KalenderBk';
import { RangkaBaris, TombolKecil } from '../tampilan/potonganBk';
import { keMenit, sudahLewat } from './kalenderBkUtil';

const KartuRel = ({ judul, lencana, keterangan, children }) => {
  const t = useToken();
  return (
    <Box sx={{ p: '20px 24px 12px', border: `1px solid ${t.garis}`, borderRadius: `${RADIUS}px`, bgcolor: t.kertas }}>
      <Box component="h3" sx={{ display: 'flex', alignItems: 'center', gap: '8px', m: '0 0 4px', font: `600 15px/1.5 ${FONT_JUDUL}`, color: t.t9 }}>
        {judul}
        {lencana != null && (
          <Box component="span" sx={{ minWidth: 24, px: '6px', borderRadius: `${RADIUS_TAG}px`, bgcolor: t.kabut, font: `600 12px/24px ${FONT_ISI}`, textAlign: 'center' }}>
            {lencana}
          </Box>
        )}
      </Box>
      {keterangan && <Box sx={{ m: '0 0 12px', fontSize: 13, lineHeight: 1.7, color: t.t5 }}>{keterangan}</Box>}
      {children}
    </Box>
  );
};

KartuRel.propTypes = {
  judul: PropTypes.node.isRequired,
  lencana: PropTypes.number,
  keterangan: PropTypes.node,
  children: PropTypes.node,
};

/**
 * Rel samping Jadwal Konseling (prototipe .jd-rail): ringkasan hari ini dan daftar sesi yang
 * waktunya sudah lewat tetapi statusnya masih Terjadwal, lengkap dengan aksi cepat.
 *
 * "Catat hasil" membuka form jurnal (di aplikasi ini sesi dinyatakan selesai lewat catatan jurnal),
 * sedangkan "Tidak hadir" langsung mengubah status sesi.
 */
const RelJadwal = ({
  agendaHariIni,
  labelHariIni,
  hariIni,
  sekarangMenit,
  onCatatHasil,
  onTidakHadir,
  onPilihSesi,
  sedangKirim,
  memuat,
  galat,
  onMuatUlang,
}) => {
  const t = useToken();
  const lewat = agendaHariIni.filter((j) => sudahLewat(j, hariIni, sekarangMenit));
  const berikutnya = agendaHariIni
    .filter((j) => j.status?.kode === 'terjadwal' && (keMenit(j.jam_mulai) ?? 0) > (sekarangMenit ?? 0))
    .sort((a, b) => String(a.jam_mulai).localeCompare(String(b.jam_mulai)))[0];

  // Agenda yang belum atau gagal dimuat tidak boleh terbaca sebagai "0 sesi".
  if (memuat || galat) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <KartuRel judul="Hari ini">
          {galat ? (
            <Box role="alert" sx={{ pb: '12px', fontSize: 14, lineHeight: 1.65, color: t.t7 }}>
              <Box sx={{ mb: '10px' }}>Agenda hari ini gagal dimuat.</Box>
              <TombolKecil onClick={onMuatUlang}>Coba lagi</TombolKecil>
            </Box>
          ) : (
            <Box sx={{ py: '8px' }}>
              <RangkaBaris jumlah={2} />
            </Box>
          )}
        </KartuRel>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <KartuRel
        judul="Hari ini"
        keterangan={
          <>
            {labelHariIni}. {agendaHariIni.length} sesi
            {lewat.length ? `, ${lewat.length} sudah lewat waktunya` : ''}.
          </>
        }
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: '8px', m: '8px 0 12px', fontSize: 14, lineHeight: 1.65, color: t.t7 }}>
          <Box sx={{ flex: '0 0 16px', display: 'flex', color: berikutnya ? t.m600 : t.sukses }}>
            {berikutnya ? <IconClock size={16} /> : <IconCircleCheck size={16} />}
          </Box>
          {berikutnya
            ? `Berikutnya pukul ${berikutnya.jam_mulai}, ${(berikutnya.siswa || []).map((s) => s.nama).join(', ')}.`
            : 'Tidak ada sesi berikutnya hari ini.'}
        </Box>
      </KartuRel>

      {lewat.length > 0 && (
        <KartuRel
          judul="Perlu diberi hasil"
          lencana={lewat.length}
          keterangan="Jadwal yang waktunya sudah lewat dan masih Terjadwal."
        >
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {lewat.map((j) => (
              <Box component="li" key={j.id}>
                <ButtonBase
                  onClick={() => onPilihSesi(j)}
                  aria-label={`${j.jam_mulai} ${(j.siswa || []).map((s) => s.nama).join(', ')}. Buka rincian`}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: '56px minmax(0, 1fr)',
                    gap: '8px 16px',
                    width: '100%',
                    p: '16px 0',
                    textAlign: 'left',
                    alignItems: 'start',
                    borderRadius: `${RADIUS_TAG}px`,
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
                    <Box sx={{ fontSize: 14, lineHeight: 1.65, color: t.t7 }}>{j.jenis_layanan?.label}</Box>
                    {j.lokasi && <Box sx={{ fontSize: 14, lineHeight: 1.65, color: t.t7 }}>{j.lokasi}</Box>}
                    {j.topik && (
                      <Box component="small" sx={{ fontSize: 13, lineHeight: 1.65, color: t.t5 }}>
                        {j.topik}
                      </Box>
                    )}
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 16px', mt: '4px' }}>
                      <TandaStatus kode={j.status?.kode} label={j.status?.label} />
                      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: t.telat, font: `600 13px/1.4 ${FONT_ISI}` }}>
                        <IconClock size={14} /> Belum diberi hasil
                      </Box>
                    </Box>
                  </Box>
                </ButtonBase>
                {j.bisa_ubah !== false && (
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '8px', p: '0 0 16px 72px' }}>
                    <ButtonBase
                      onClick={() => onCatatHasil(j)}
                      sx={{
                        minHeight: 36,
                        px: '14px',
                        border: `1px solid ${t.m500}`,
                        borderRadius: '8px',
                        bgcolor: t.kertas,
                        color: t.m600,
                        font: `600 13px/1 ${FONT_ISI}`,
                        '&:hover': { bgcolor: t.m50 },
                      }}
                    >
                      Catat hasil
                    </ButtonBase>
                    <ButtonBase
                      onClick={() => onTidakHadir(j)}
                      disabled={sedangKirim}
                      sx={{
                        minHeight: 36,
                        px: '14px',
                        border: `1px solid ${t.m500}`,
                        borderRadius: '8px',
                        bgcolor: t.kertas,
                        color: t.m600,
                        font: `600 13px/1 ${FONT_ISI}`,
                        '&:hover': { bgcolor: t.m50 },
                        '&.Mui-disabled': { opacity: 0.5 },
                      }}
                    >
                      Tidak hadir
                    </ButtonBase>
                  </Box>
                )}
              </Box>
            ))}
          </Box>
        </KartuRel>
      )}
    </Box>
  );
};

RelJadwal.propTypes = {
  agendaHariIni: PropTypes.array.isRequired,
  labelHariIni: PropTypes.string,
  hariIni: PropTypes.string.isRequired,
  sekarangMenit: PropTypes.number,
  onCatatHasil: PropTypes.func.isRequired,
  onTidakHadir: PropTypes.func.isRequired,
  onPilihSesi: PropTypes.func.isRequired,
  sedangKirim: PropTypes.bool,
  memuat: PropTypes.bool,
  galat: PropTypes.bool,
  onMuatUlang: PropTypes.func,
};

export default RelJadwal;
