import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { IconCheck, IconClock } from '@tabler/icons-react';
import {
  FONT_ISI, FONT_JUDUL, LACI_BK, PONSEL_BK, RADIUS, RADIUS_TAG, useToken,
} from '../tampilan/tokenBk';
import { RangkaBaris, TombolKecil } from '../tampilan/potonganBk';
import { labelTanggal } from '../tampilan/hariBk';
import BarisSesi from './BarisSesi';
import { sudahLewat, urutWaktu } from './kalenderBkUtil';

const KartuRel = ({ judul, lencana, keterangan, children }) => {
  const t = useToken();
  return (
    <Box
      component="section"
      sx={{
        p: '20px 24px 12px',
        border: `1px solid ${t.garis}`,
        borderRadius: `${RADIUS}px`,
        bgcolor: t.kertas,
        minWidth: 0,
        [LACI_BK]: { flex: '1 1 320px' },
        [PONSEL_BK]: { p: '20px 16px 12px' },
      }}
    >
      <Box component="h3" sx={{ display: 'flex', alignItems: 'center', m: '0 0 4px', font: `600 15px/1.5 ${FONT_JUDUL}`, color: t.t9 }}>
        {judul}
        {lencana != null && (
          <Box
            component="b"
            sx={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: 24, height: 24, ml: '8px', px: '6px', borderRadius: `${RADIUS_TAG}px`, bgcolor: t.kabut, font: `600 12px/1 ${FONT_ISI}` }}
          >
            {lencana}
          </Box>
        )}
      </Box>
      {keterangan && <Box component="p" sx={{ m: '0 0 12px', fontSize: 13, lineHeight: 1.7, color: t.t5 }}>{keterangan}</Box>}
      {children}
    </Box>
  );
};

KartuRel.propTypes = {
  judul: PropTypes.string.isRequired,
  lencana: PropTypes.number,
  keterangan: PropTypes.node,
  children: PropTypes.node,
};

/** Kalimat keadaan di dalam kartu rel (rancangan .jd-no). */
const Kosong = ({ icon, children }) => {
  const Icon = icon;
  const t = useToken();
  return (
    <Box component="p" sx={{ display: 'flex', alignItems: 'center', gap: '8px', m: '8px 0 12px', fontSize: 14, lineHeight: 1.65, color: t.t7, '& svg': { flex: '0 0 16px', color: t.sukses } }}>
      <Icon size={16} stroke={2} />
      {children}
    </Box>
  );
};

Kosong.propTypes = { icon: PropTypes.elementType.isRequired, children: PropTypes.node };

const Gagal = ({ pesan, onMuatUlang }) => {
  const t = useToken();
  return (
    <Box role="alert" sx={{ pb: '12px', fontSize: 14, lineHeight: 1.65, color: t.t7 }}>
      <Box sx={{ mb: '10px' }}>{pesan}</Box>
      <TombolKecil onClick={onMuatUlang}>Coba lagi</TombolKecil>
    </Box>
  );
};

Gagal.propTypes = { pesan: PropTypes.string.isRequired, onMuatUlang: PropTypes.func };

const Daftar = ({ children }) => (
  <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, borderRadius: '0px' }}>{children}</Box>
);

Daftar.propTypes = { children: PropTypes.node };

/**
 * Rel samping Jadwal Konseling (rancangan .jd-rail): sesi hari ini yang waktunya belum lewat, dan semua sesi (hari ini
 * atau sebelumnya) yang waktunya sudah lewat tetapi masih Terjadwal. `perluHasil` null berarti belum dimuat.
 */
const RelJadwal = ({
  agendaHariIni,
  perluHasil = null,
  hariIni,
  sekarangMenit,
  tampilkanBk = false,
  onHasil,
  onPilihSesi,
  sedangKirim,
  memuat,
  galat,
  galatPerlu,
  onMuatUlang,
}) => {
  const telatkah = (j) => sudahLewat(j, hariIni, sekarangMenit);
  const sisa = agendaHariIni.filter((j) => !telatkah(j)).sort(urutWaktu);
  const lewat = perluHasil && perluHasil.filter(telatkah).sort(urutWaktu);
  const baris = (j, hasil) => (
    <BarisSesi
      key={j.id}
      jadwal={j}
      telat={telatkah(j)}
      rel
      tampilkanBk={tampilkanBk}
      onPilih={onPilihSesi}
      onHasil={hasil}
      sedangKirim={sedangKirim}
    />
  );

  // Agenda yang belum atau gagal dimuat tidak boleh terbaca sebagai "0 sesi".
  let isiHariIni;
  if (galat) isiHariIni = <Gagal pesan="Agenda hari ini gagal dimuat." onMuatUlang={onMuatUlang} />;
  else if (memuat) isiHariIni = <Box sx={{ pb: '12px' }}><RangkaBaris jumlah={2} /></Box>;
  else if (sisa.length) isiHariIni = <Daftar>{sisa.map((j) => baris(j))}</Daftar>;
  else {
    isiHariIni = (
      <Kosong icon={IconClock}>
        {agendaHariIni.length ? 'Tidak ada sesi berikutnya hari ini.' : 'Tidak ada jadwal hari ini.'}
      </Kosong>
    );
  }

  let isiLewat;
  if (galatPerlu) isiLewat = <Gagal pesan="Daftar yang perlu diberi hasil gagal dimuat." onMuatUlang={onMuatUlang} />;
  else if (!lewat) isiLewat = <Box sx={{ pb: '12px' }}><RangkaBaris jumlah={2} /></Box>;
  else if (lewat.length) isiLewat = <Daftar>{lewat.map((j) => baris(j, onHasil))}</Daftar>;
  else isiLewat = <Kosong icon={IconCheck}>Semua jadwal sudah diberi hasil.</Kosong>;

  return (
    <Box
      component="aside"
      aria-label="Ringkasan hari ini"
      sx={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0, borderRadius: '0px', [LACI_BK]: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' } }}
    >
      <KartuRel
        judul="Hari ini"
        keterangan={!memuat && !galat && (
          <>
            {labelTanggal(hariIni)}. {agendaHariIni.length} sesi, {agendaHariIni.length - sisa.length} sudah lewat waktunya.
          </>
        )}
      >
        {isiHariIni}
      </KartuRel>
      <KartuRel
        judul="Perlu diberi hasil"
        lencana={lewat && !galatPerlu ? lewat.length : null}
        keterangan="Jadwal yang waktunya sudah lewat dan masih Terjadwal."
      >
        {isiLewat}
      </KartuRel>
    </Box>
  );
};

RelJadwal.propTypes = {
  agendaHariIni: PropTypes.array.isRequired,
  perluHasil: PropTypes.array,
  hariIni: PropTypes.string.isRequired,
  sekarangMenit: PropTypes.number,
  tampilkanBk: PropTypes.bool,
  onHasil: PropTypes.func,
  onPilihSesi: PropTypes.func,
  sedangKirim: PropTypes.bool,
  memuat: PropTypes.bool,
  galat: PropTypes.bool,
  galatPerlu: PropTypes.bool,
  onMuatUlang: PropTypes.func,
};

export default RelJadwal;
