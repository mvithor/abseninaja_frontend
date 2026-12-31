import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton } from '@mui/material';
import {
  IconAlertTriangle,
  IconClock,
  IconEdit,
  IconEye,
  IconHistory,
  IconTrash,
  IconUser,
} from '@tabler/icons-react';
import {
  chipAksesCatatan,
  formatBulanTahun,
  formatTanggalPendek,
  isTindakLanjutLewat,
  statusPenangananMeta,
  STATUS_PENANGANAN,
} from 'src/components/jurnal-bk/jurnalConfig';
import { isiLewatDetail } from 'src/components/jurnal-bk/aksesBk';
import { useIsiCatatan } from 'src/components/jurnal-bk/useIsiCatatan';
import { formatTanggalWaktu } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import useGenerasiSesi from 'src/hooks/useGenerasiSesi';
import { TZ_LABEL } from 'src/hooks/useSchoolTimezone';
import { FONT_ISI, FONT_JUDUL, KASAR_BK, PONSEL_BK, RADIUS, useToken } from '../tampilan/tokenBk';
import { ChipFaktor, KeadaanKosongBk, RangkaBaris, Tag, TombolGaris, TombolKecil } from '../tampilan/potonganBk';

const jam = (nilai) => String(nilai || '').slice(0, 5).replace(':', '.');

/** "07.30 sampai 08.15 WIB"; zona mengikuti sekolah. */
const rentangJam =(entri, zona) =>
  [[jam(entri.jam_mulai), jam(entri.jam_selesai)].filter(Boolean).join(' sampai '), TZ_LABEL[zona]]
    .filter(Boolean)
    .join(' ');

/** Kotak keterangan di dalam rincian (rahasia, ditolak, atau gagal dimuat). */
const Keterangan = ({ children }) => {
  const t = useToken();
  return <Box sx={{ fontSize: 14, lineHeight: 1.6, color: t.t7 }}>{children}</Box>;
};

Keterangan.propTypes = { children: PropTypes.node };

const Butir = ({ judul, isi }) => {
  const t = useToken();
  return (
    <div>
      <Box component="dt" sx={{ m: 0, font: `600 12px/1.4 ${FONT_ISI}`, color: t.t5 }}>{judul}</Box>
      <Box component="dd" sx={{ m: '2px 0 0', fontSize: 14, lineHeight: 1.6, color: isi ? t.t9 : t.t5, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
        {isi || 'Belum diisi'}
      </Box>
    </div>
  );
};

Butir.propTypes = { judul: PropTypes.string.isRequired, isi: PropTypes.node };

/** Daftar rincian satu catatan (rancangan .dl2). */
export const IsiEntri = ({ entri: e, hariIni, murid }) => {
  if (e.terbatas) {
    return <Keterangan>Catatan rahasia. Isi hanya dapat dibaca penulisnya atau koordinator yang diberi izin.</Keterangan>;
  }
  const lanjut = e.tindak_lanjut;
  const tanggal = lanjut?.tanggal
    ? `(${isTindakLanjutLewat(e, hariIni) ? 'terlewat ' : ''}${formatTanggalPendek(lanjut.tanggal)})`
    : '';
  return (
    <Box component="dl" sx={{ m: 0, display: 'grid', gap: '12px' }}>
      <Butir judul="Murid" isi={murid} />
      <Butir judul="Uraian dan kronologi masalah" isi={e.uraian} />
      <Butir judul="Tindakan atau layanan yang diberikan" isi={e.tindakan} />
      <Butir judul="Hasil" isi={e.hasil} />
      <Butir
        judul={e.status?.kode === STATUS_PENANGANAN.DIRUJUK ? 'Rujukan' : 'Tindak lanjut'}
        isi={[lanjut?.rencana, tanggal].filter(Boolean).join(' ')}
      />
    </Box>
  );
};

IsiEntri.propTypes = { entri: PropTypes.object.isRequired, hariIni: PropTypes.string, murid: PropTypes.string };

/** Isi catatan rahasia: diminta ke server saat barisnya dibuka, jadi keputusan akses terbaru yang berlaku. */
export const IsiLewatDetail = ({ id, hariIni, murid }) => {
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
  if (!data) return <Skeleton variant="rounded" height={72} sx={{ borderRadius: `${RADIUS}px` }} />;
  return <IsiEntri entri={data} hariIni={hariIni} murid={murid} />;
};

IsiLewatDetail.propTypes = { id: PropTypes.string.isRequired, hariIni: PropTypes.string, murid: PropTypes.string };

const TombolIkon = ({ label, icon: Ikon, onClick, bahaya = false }) => {
  const t = useToken();
  const Icon = Ikon;
  return (
    <ButtonBase
      onClick={onClick}
      aria-label={label}
      title={label}
      sx={{
        width: 44,
        height: 44,
        borderRadius: `${RADIUS}px`,
        color: t.t7,
        '&:hover': { bgcolor: t.kabut, color: bahaya ? t.darurat : t.t9 },
      }}
    >
      <Icon size={20} stroke={1.6} />
    </ButtonBase>
  );
};

TombolIkon.propTypes = {
  label: PropTypes.string.isRequired,
  icon: PropTypes.elementType.isRequired,
  onClick: PropTypes.func.isRequired,
  bahaya: PropTypes.bool,
};

const Meta = ({ icon: Ikon, children }) => {
  const Icon = Ikon;
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '5px', minWidth: 0 }}>
      <Icon size={14} stroke={1.8} />
      {children}
    </Box>
  );
};

Meta.propTypes = { icon: PropTypes.elementType.isRequired, children: PropTypes.node };

/** Satu catatan: kotak tanggal, judul yang membentangkan rincian, tombol aksi, keterangan, dan chip. */
const Entri = ({ entri: e, buka, onBuka, hariIni, zona, murid, onDetail, onUbah, onHapus }) => {
  const t = useToken();
  const [, , hari] = String(e.tanggal).split('-');
  const bulan = formatTanggalPendek(e.tanggal).split(' ')[1];
  const chipAkses = chipAksesCatatan(e);

  return (
    <Box
      component="li"
      sx={{
        display: 'grid',
        gridTemplateColumns: '52px minmax(0, 1fr)',
        gap: '4px 16px',
        py: '14px',
        borderTop: `1px solid ${t.garis}`,
        borderRadius: '0px',
        '&:first-of-type': { borderTop: 0, pt: '4px' },
        [PONSEL_BK]: { gridTemplateColumns: '44px minmax(0, 1fr)', gap: '4px 12px' },
      }}
    >
      <Box
        aria-hidden
        sx={{ alignSelf: 'start', display: 'flex', flexDirection: 'column', alignItems: 'center', py: '6px', borderRadius: `${RADIUS}px`, bgcolor: t.kabut, fontVariantNumeric: 'tabular-nums' }}
      >
        <Box component="b" sx={{ font: `600 18px/1.1 ${FONT_JUDUL}`, color: t.t9 }}>{Number(hari)}</Box>
        <Box component="span" sx={{ font: `600 12px/1.3 ${FONT_ISI}`, color: t.t5 }}>{bulan}</Box>
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
          <ButtonBase
            onClick={onBuka}
            aria-expanded={buka}
            sx={{
              flex: 1,
              minWidth: 0,
              minHeight: 44,
              m: '-8px 0',
              // Isi setinggi margin negatifnya, supaya judul panjang tidak menimpa baris di bawahnya.
              py: '8px',
              justifyContent: 'flex-start',
              textAlign: 'left',
              font: `600 15px/1.4 ${FONT_ISI}`,
              color: t.t9,
              overflowWrap: 'anywhere',
              '&:hover': { textDecoration: 'underline' },
            }}
          >
            {e.judul}
          </ButtonBase>
          <Box sx={{ display: 'flex', m: '-8px -10px 0 0' }}>
            <TombolIkon label="Lihat rincian" icon={IconEye} onClick={() => onDetail(e)} />
            {e.bisa_ubah && onUbah && <TombolIkon label="Ubah catatan" icon={IconEdit} onClick={() => onUbah(e)} />}
            {e.bisa_ubah && onHapus && <TombolIkon label="Hapus catatan" icon={IconTrash} bahaya onClick={() => onHapus(e)} />}
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '2px 14px', fontSize: 14, color: t.t5 }}>
          <Meta icon={IconClock}>{rentangJam(e, zona)}</Meta>
          {e.bk?.nama && <Meta icon={IconUser}>{e.bk.nama}</Meta>}
        </Box>

        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', mt: '8px' }}>
          <ChipFaktor>{e.jenis_layanan?.label}</ChipFaktor>
          <ChipFaktor lembut>{e.kategori?.label}</ChipFaktor>
          <Tag nada={e.status?.kode === STATUS_PENANGANAN.TINDAK_LANJUT ? 'penanda' : 'merek'}>
            {statusPenangananMeta(e.status?.kode).label}
          </Tag>
          {e.rahasia && <Tag nada="netral">Rahasia</Tag>}
          {chipAkses && <Tag nada="netral">{chipAkses.label}</Tag>}
        </Box>

        {buka && (
          <Box sx={{ mt: '12px', p: '14px 16px', borderRadius: `${RADIUS}px`, bgcolor: t.kabut }}>
            {isiLewatDetail(e) ? (
              <IsiLewatDetail id={e.id} hariIni={hariIni} murid={murid} />
            ) : (
              <IsiEntri entri={e} hariIni={hariIni} murid={murid} />
            )}
            <Box sx={{ mt: '14px', pt: '10px', borderTop: `1px solid ${t.garis}`, borderRadius: '0px', fontSize: 14, color: t.t5 }}>
              Dicatat oleh {e.bk?.nama}
              {e.dibuat_pada && ` · ${formatTanggalWaktu(e.dibuat_pada, zona)}`}
              {e.diubah_pada && ` · diubah ${formatTanggalWaktu(e.diubah_pada, zona)}`}
            </Box>
          </Box>
        )}
      </Box>
    </Box>
  );
};

Entri.propTypes = {
  entri: PropTypes.object.isRequired,
  buka: PropTypes.bool,
  onBuka: PropTypes.func.isRequired,
  hariIni: PropTypes.string,
  zona: PropTypes.string,
  murid: PropTypes.string,
  onDetail: PropTypes.func.isRequired,
  onUbah: PropTypes.func,
  onHapus: PropTypes.func,
};

/**
 * Timeline penanganan satu murid (rancangan .tgm dan .en): dikelompokkan per bulan, rinciannya dibentangkan di tempat.
 * `entriList` sudah disaring pemanggil; `kategori` adalah label saringan yang terpasang.
 */
const TimelinePenanganan = ({
  entriList,
  isLoading = false,
  isError = false,
  onCobaLagi,
  kategori = '',
  onSemua,
  namaMurid,
  murid,
  hariIni,
  zona,
  onDetail,
  onUbah,
  onHapus,
  onTambah,
  onJadwalkan,
}) => {
  const t = useToken();
  const [terbuka, setTerbuka] = useState(null);

  if (isLoading) return <RangkaBaris jumlah={3} tinggi={96} />;

  if (isError) {
    return (
      <KeadaanKosongBk icon={IconAlertTriangle} judul="Riwayat gagal dimuat" aksiLabel="Coba lagi" onAksi={onCobaLagi}>
        Periksa koneksi lalu coba lagi.
      </KeadaanKosongBk>
    );
  }

  if (!entriList.length && kategori) {
    return (
      <KeadaanKosongBk
        icon={IconHistory}
        judul={`Tidak ada penanganan kategori ${kategori}`}
        aksiLabel="Tampilkan semua"
        onAksi={onSemua}
        ringkas
      >
        Lepas penyaring untuk melihat semua catatan.
      </KeadaanKosongBk>
    );
  }

  if (!entriList.length) {
    return (
      <>
        <KeadaanKosongBk icon={IconHistory} judul="Belum ada catatan penanganan">
          Catatan konseling dan penanganan untuk {namaMurid || 'murid ini'} muncul di sini. Mulai dengan mencatat
          penanganan atau menjadwalkan konseling.
        </KeadaanKosongBk>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '10px', mt: '-18px', [KASAR_BK]: { gap: '12px' } }}>
          <TombolGaris onClick={onTambah}>Catat penanganan</TombolGaris>
          <TombolGaris onClick={onJadwalkan}>Jadwalkan konseling</TombolGaris>
        </Box>
      </>
    );
  }

  // Server sudah mengurutkan terbaru dulu; pengelompokan menjaga urutan itu.
  const kelompok = entriList.reduce((acc, e) => {
    const bulan = String(e.tanggal).slice(0, 7);
    (acc[bulan] = acc[bulan] || []).push(e);
    return acc;
  }, {});

  return (
    <Box>
      {Object.keys(kelompok).map((bulan, i) => (
        <Box key={bulan} sx={{ mt: i === 0 ? 0 : '18px' }}>
          <Box component="h3" sx={{ m: '0 0 6px', font: `600 12px/1.4 ${FONT_ISI}`, color: t.t5 }}>
            {formatBulanTahun(bulan)}
          </Box>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {kelompok[bulan].map((e) => (
              <Entri
                key={e.id}
                entri={e}
                buka={terbuka === e.id}
                onBuka={() => setTerbuka(terbuka === e.id ? null : e.id)}
                hariIni={hariIni}
                zona={zona}
                murid={murid}
                onDetail={onDetail}
                onUbah={onUbah}
                onHapus={onHapus}
              />
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
};

TimelinePenanganan.propTypes = {
  entriList: PropTypes.array.isRequired,
  isLoading: PropTypes.bool,
  isError: PropTypes.bool,
  onCobaLagi: PropTypes.func,
  kategori: PropTypes.string,
  onSemua: PropTypes.func,
  namaMurid: PropTypes.string,
  murid: PropTypes.string,
  hariIni: PropTypes.string,
  zona: PropTypes.string,
  onDetail: PropTypes.func.isRequired,
  onUbah: PropTypes.func,
  onHapus: PropTypes.func,
  onTambah: PropTypes.func,
  onJadwalkan: PropTypes.func,
};

export default TimelinePenanganan;
