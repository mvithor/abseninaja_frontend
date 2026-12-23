import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton } from '@mui/material';
import { IconChevronDown, IconEdit, IconLock, IconNotebook, IconTrash } from '@tabler/icons-react';
import {
  chipAksesCatatan,
  formatTanggalPendek,
  isTindakLanjutLewat,
  statusPenangananMeta,
  STATUS_AKSES,
  STATUS_PENANGANAN,
} from 'src/components/jurnal-bk/jurnalConfig';
import { isiLewatDetail } from 'src/components/jurnal-bk/aksesBk';
import { formatTanggalWaktu } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import BilahGalatBk from '../tampilan/BilahGalatBk';
import { labelTanggal } from '../tampilan/hariBk';
import { FONT_ISI, FONT_JUDUL, PONSEL_BK, RADIUS, RADIUS_TAG, campurWarna, useToken } from '../tampilan/tokenBk';
import { AvatarInisialBk, Tag, TombolGaris, TombolKecil, TombolUtama } from '../tampilan/potonganBk';

// Linimasa Jurnal Harian (rancangan .jr-dy): satu judul per hari, tiap catatan menempel pada rel waktu, dan seluruh
// isinya dibentangkan di dalam kartu. Dipakai lewat `LinimasaJurnal harian`.

const warnaStatus = (t, kode) =>
  kode === STATUS_PENANGANAN.TINDAK_LANJUT ? t.telat : kode === STATUS_PENANGANAN.DIRUJUK ? t.izin : t.sukses;

const gayaKecil = (t) => ({ fontSize: 14, lineHeight: 1.5, color: t.t5 });
/** Rancangan menulis jam dengan titik: "13.00". */
const jamTampil = (jam) => String(jam ?? '').replace(':', '.');
const gayaTombolAksi = { minHeight: 40, px: '16px', fontSize: '15px', [PONSEL_BK]: { flex: '1 1 0', fontSize: '14px' } };

/** "X-1", "X-1, X-2", atau "3 kelas berbeda". */
const ringkasKelas = (siswa) => {
  const kelas = [...new Set(siswa.map((s) => s.kelas?.nama).filter(Boolean))];
  return kelas.length > 2 ? `${kelas.length} kelas berbeda` : kelas.join(', ');
};

/** Kotak keterangan (.jr-ro). */
const KotakKunci = ({ children }) => {
  const t = useToken();
  return (
    <Box sx={{ display: 'flex', gap: '12px', p: '14px 16px', borderRadius: `${RADIUS}px`, bgcolor: t.kabut, fontSize: 15, lineHeight: 1.7, color: t.t7 }}>
      <Box sx={{ flex: '0 0 16px', mt: '4px', display: 'flex' }}>
        <IconLock size={16} aria-hidden="true" />
      </Box>
      <Box sx={{ minWidth: 0 }}>{children}</Box>
    </Box>
  );
};

KotakKunci.propTypes = { children: PropTypes.node };

const Bagian = ({ judul, children }) => {
  const t = useToken();
  return (
    <Box component="section">
      <Box component="h4" sx={{ m: '0 0 8px', font: `600 12px/1.4 ${FONT_ISI}`, color: t.t5 }}>
        {judul}
      </Box>
      {children}
    </Box>
  );
};

Bagian.propTypes = { judul: PropTypes.string.isRequired, children: PropTypes.node };

/** Uraian, tindakan, hasil, dan rencana tindak lanjut; isi catatan terbatas diganti keterangan. */
export const IsiHarian = ({ entri: e, hariIni }) => {
  const t = useToken();
  if (e.terbatas) {
    return (
      <KotakKunci>
        {/* Nama bergelar sudah berakhir titik ("M.Psi."). */}
        {`Catatan rahasia milik ${(e.bk?.nama || 'penulisnya').replace(/\.$/, '')}. Hanya ringkasan yang tampil; isinya dapat dibaca penulisnya atau koordinator yang diberi izin.`}
      </KotakKunci>
    );
  }
  const lewat = isTindakLanjutLewat(e, hariIni);
  const { rencana, tanggal } = e.tindak_lanjut || {};
  const seksi = [
    ['Uraian dan kronologi', e.uraian],
    ['Tindakan dan layanan yang diberikan', e.tindakan],
    ['Hasil', e.hasil],
    [
      e.status?.kode === STATUS_PENANGANAN.DIRUJUK ? 'Dirujuk ke' : 'Rencana tindak lanjut',
      [rencana, tanggal && `${lewat ? 'Terlewat, ' : 'Tanggal '}${formatTanggalPendek(tanggal)}`].filter(Boolean).join('\n'),
    ],
  ];
  return (
    <>
      {seksi.filter(([, isi]) => isi).map(([judul, isi]) => (
        <Bagian key={judul} judul={judul}>
          <Box component="p" sx={{ m: 0, fontSize: 14, lineHeight: 1.75, color: t.t9, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
            {isi}
          </Box>
        </Bagian>
      ))}
    </>
  );
};

IsiHarian.propTypes = { entri: PropTypes.object.isRequired, hariIni: PropTypes.string };

/** Isi kartu yang dibentangkan (.jr-ed). `Rahasia` mengambil isi catatan rahasia lewat GET rinciannya. */
const RincianKartu = ({ entri: e, hariIni, zona, komponenRahasia, konfirmasi, onDetail, onUbah, onHapus }) => {
  const t = useToken();
  const Rahasia = komponenRahasia;
  const siswa = e.siswa || [];
  const hanyaPenulis = e.rahasia && e.bisa_ubah && e.akses_koordinator?.status !== STATUS_AKSES.DISETUJUI;
  const adaAksi = e.rahasia || (e.bisa_ubah && (onUbah || onHapus));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '24px', p: '4px 24px 24px', borderRadius: '0px', [PONSEL_BK]: { gap: '20px', p: '0 16px 20px' } }}>
      <Bagian judul={siswa.length > 1 ? `Murid (${siswa.length})` : 'Murid'}>
        <Box component="ul" sx={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '8px', m: 0, p: 0 }}>
          {siswa.map((s) => (
            <Box component="li" key={s.id} sx={{ display: 'flex', alignItems: 'center', gap: '12px', p: '10px 14px', borderRadius: `${RADIUS}px`, bgcolor: t.kabut }}>
              <AvatarInisialBk inisial={inisial(s.nama)} />
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                <Box component="b" sx={{ font: `600 14px/1.4 ${FONT_ISI}`, color: t.t9, overflowWrap: 'anywhere' }}>{s.nama}</Box>
                <Box component="small" sx={gayaKecil(t)}>{s.kelas?.nama || '-'}</Box>
              </Box>
            </Box>
          ))}
        </Box>
      </Bagian>

      {isiLewatDetail(e) ? <Rahasia id={e.id} hariIni={hariIni} isi={IsiHarian} /> : <IsiHarian entri={e} hariIni={hariIni} />}

      <Box sx={{ fontSize: 14, lineHeight: 1.7, color: t.t5 }}>
        {`Dicatat oleh ${e.bk?.nama || '-'} · ${formatTanggalWaktu(e.dibuat_pada, zona)}`}
        {e.diubah_pada ? ` · diubah ${formatTanggalWaktu(e.diubah_pada, zona)}` : ''}
        {hanyaPenulis ? ' · Rahasia, hanya penulis yang dapat membaca isinya' : ''}
      </Box>

      {konfirmasi || (adaAksi && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '12px', borderRadius: '0px' }}>
          {e.bisa_ubah && onUbah && (
            <TombolGaris icon={IconEdit} onClick={() => onUbah(e)} sx={gayaTombolAksi}>Ubah</TombolGaris>
          )}
          {e.bisa_ubah && onHapus && (
            <TombolGaris
              icon={IconTrash}
              onClick={() => onHapus(e)}
              sx={{ ...gayaTombolAksi, color: t.darurat, borderColor: campurWarna(t.darurat, t.garis, 45), '&:hover': { bgcolor: campurWarna(t.darurat, t.kertas, 6) }, '&:active': { bgcolor: campurWarna(t.darurat, t.kertas, 12) } }}
            >
              Hapus
            </TombolGaris>
          )}
          {/* Izin baca catatan rahasia (minta, setujui, cabut) tetap diurus di dialog rincian. */}
          {e.rahasia && (
            <TombolGaris onClick={() => onDetail(e)} sx={{ ...gayaTombolAksi, borderColor: t.garis, color: t.t7 }}>Izin baca</TombolGaris>
          )}
        </Box>
      ))}
    </Box>
  );
};

RincianKartu.propTypes = {
  entri: PropTypes.object.isRequired,
  hariIni: PropTypes.string,
  zona: PropTypes.string,
  komponenRahasia: PropTypes.elementType.isRequired,
  konfirmasi: PropTypes.node,
  onDetail: PropTypes.func.isRequired,
  onUbah: PropTypes.func,
  onHapus: PropTypes.func,
};

const Titik = () => {
  const t = useToken();
  return <Box component="i" aria-hidden sx={{ width: 3, height: 3, borderRadius: '50%', bgcolor: t.t4, [PONSEL_BK]: { display: 'none' } }} />;
};

/** Satu catatan pada rel waktu (.jr-ev). */
const Catatan = ({ entri: e, terakhir, buka, onBuka, ...rincian }) => {
  const t = useToken();
  const siswa = e.siswa || [];
  const nama = siswa.map((s) => s.nama).join(', ') || 'Tanpa murid';
  const status = statusPenangananMeta(e.status?.kode);
  const chipAkses = chipAksesCatatan(e);
  return (
    <Box
      component="li"
      sx={{ display: 'grid', gridTemplateColumns: '60px 14px minmax(0, 1fr)', gap: '0 16px', borderRadius: '0px', [PONSEL_BK]: { display: 'block' } }}
    >
      <Box sx={{ pt: '21px', textAlign: 'right', borderRadius: '0px', fontVariantNumeric: 'tabular-nums', [PONSEL_BK]: { display: 'flex', alignItems: 'baseline', gap: '6px', p: '0 0 8px', textAlign: 'left' } }}>
        <Box component="b" sx={{ display: 'block', font: `600 13px/1.5 ${FONT_ISI}`, color: t.t9, [PONSEL_BK]: { fontSize: '14px' } }}>
          {jamTampil(e.jam_mulai)}
        </Box>
        {e.jam_selesai && (
          <Box component="small" sx={{ display: 'block', mt: '2px', ...gayaKecil(t), [PONSEL_BK]: { mt: 0 } }}>
            <Box component="span" sx={{ display: 'none', [PONSEL_BK]: { display: 'inline' } }}>sampai </Box>
            {jamTampil(e.jam_selesai)}
          </Box>
        )}
      </Box>

      <Box
        aria-hidden
        sx={{
          position: 'relative',
          borderRadius: '0px',
          '&::before': { content: '""', position: 'absolute', left: 6, top: 0, bottom: terakhir ? 'auto' : -16, height: terakhir ? 30 : 'auto', width: 2, bgcolor: t.garis },
          '&::after': { content: '""', position: 'absolute', left: 1, top: 25, width: 12, height: 12, borderRadius: '50%', bgcolor: warnaStatus(t, e.status?.kode), boxShadow: `0 0 0 3px ${t.kertas}` },
          [PONSEL_BK]: { display: 'none' },
        }}
      />

      <Box sx={{ mb: '16px', minWidth: 0, border: `1px solid ${buka ? t.m300 : t.garis}`, borderRadius: `${RADIUS}px`, bgcolor: t.kertas, overflow: 'hidden', [PONSEL_BK]: { mb: '12px' } }}>
        <ButtonBase
          onClick={onBuka}
          aria-expanded={buka}
          sx={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) auto 16px',
            alignItems: 'start',
            gap: '20px',
            width: '100%',
            p: '20px 24px',
            textAlign: 'left',
            borderRadius: 0,
            fontFamily: FONT_ISI,
            color: t.t9,
            '&:hover': { bgcolor: t.kabut },
            '&.Mui-focusVisible': { boxShadow: `inset 0 0 0 3px ${t.m300}` },
            [PONSEL_BK]: { gridTemplateColumns: 'minmax(0, 1fr) 16px', gap: '12px', p: '16px' },
          }}
        >
          <Box component="span" sx={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0, borderRadius: '0px' }}>
            <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '0 10px', borderRadius: '0px' }}>
              <Box component="b" sx={{ font: `600 14px/1.5 ${FONT_ISI}`, overflowWrap: 'anywhere' }}>{nama}</Box>
              <Box component="small" sx={gayaKecil(t)}>{ringkasKelas(siswa)}</Box>
            </Box>
            <Box component="span" sx={{ fontSize: 14, lineHeight: 1.65, overflowWrap: 'anywhere' }}>{e.judul}</Box>
            <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 10px', fontSize: 14, lineHeight: 1.6, color: t.t5, borderRadius: '0px', [PONSEL_BK]: { gap: '4px 14px' } }}>
              <span>{e.jenis_layanan?.label}</span>
              <Titik />
              <span>{e.kategori?.label}</span>
              {e.rahasia && (
                <>
                  <Titik />
                  <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: t.t7 }}>
                    <IconLock size={12} aria-hidden="true" /> Rahasia
                  </Box>
                </>
              )}
              <Titik />
              <span>{e.bk?.nama}</span>
            </Box>
            {chipAkses && (
              <Box component="span">
                <Tag nada="netral">{chipAkses.label}</Tag>
              </Box>
            )}
          </Box>

          <Box component="span" sx={{ font: `600 13px/1.4 ${FONT_ISI}`, whiteSpace: 'nowrap', [PONSEL_BK]: { gridColumn: 1, gridRow: 2 } }}>
            {status.label}
          </Box>

          <Box
            component="span"
            aria-hidden
            sx={{
              display: 'flex',
              pt: '3px',
              color: t.t5,
              transform: buka ? 'rotate(180deg)' : 'none',
              transition: 'transform .15s ease',
              '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
              [PONSEL_BK]: { gridColumn: 2, gridRow: 1 },
            }}
          >
            <IconChevronDown size={16} />
          </Box>
        </ButtonBase>

        {buka && <RincianKartu entri={e} {...rincian} />}
      </Box>
    </Box>
  );
};

Catatan.propTypes = {
  entri: PropTypes.object.isRequired,
  terakhir: PropTypes.bool,
  buka: PropTypes.bool,
  onBuka: PropTypes.func.isRequired,
};

/** .jr-sk: empat batang di dalam kotak bergaris. */
const Rangka = () => {
  const t = useToken();
  return (
    <Box aria-busy="true" aria-label="Memuat jurnal" sx={{ display: 'flex', flexDirection: 'column', gap: '12px', p: '20px', border: `1px solid ${t.garis}`, borderRadius: `${RADIUS}px` }}>
      {['40%', '100%', '100%', '100%'].map((lebar, i) => (
        <Skeleton key={i} variant="rounded" animation="wave" width={lebar} height={i ? 48 : 32} sx={{ borderRadius: '8px', '@media (prefers-reduced-motion: reduce)': { animation: 'none', '&::after': { display: 'none' } } }} />
      ))}
    </Box>
  );
};

/** .jr-em: keadaan kosong. */
const Kosong = ({ judul, teks, children }) => {
  const t = useToken();
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', p: '56px 24px 52px', border: `1px solid ${t.garis}`, borderRadius: `${RADIUS}px`, bgcolor: t.kertas }}>
      <Box aria-hidden sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 48, height: 48, borderRadius: `${RADIUS_TAG * 2}px`, bgcolor: t.m50, border: `1px solid ${t.m100}`, color: t.m600 }}>
        <IconNotebook size={24} stroke={1.6} />
      </Box>
      <Box component="h3" sx={{ m: '20px 0 8px', font: `600 15px/1.4 ${FONT_JUDUL}`, color: t.t9 }}>{judul}</Box>
      <Box component="p" sx={{ m: 0, maxWidth: '46ch', fontSize: 15, lineHeight: 1.7, color: t.t5 }}>{teks}</Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '12px', mt: '24px', borderRadius: '0px' }}>{children}</Box>
    </Box>
  );
};

Kosong.propTypes = { judul: PropTypes.string.isRequired, teks: PropTypes.string.isRequired, children: PropTypes.node };

const LinimasaHarian = ({
  entriList,
  total,
  hariIni,
  zona,
  semuaTanggal = false,
  isLoading,
  isError,
  pesanGalat,
  onCobaLagi,
  adaSaringan,
  onAturUlang,
  onDetail,
  onUbah,
  onHapus,
  onTambah,
  onMuatLagi,
  labelMuat = 'Tampilkan lebih banyak',
  sedangMuat = false,
  onAwal,
  konfirmasiHapus,
  Rahasia,
}) => {
  const t = useToken();
  const [terbuka, setTerbuka] = useState(null);

  if (isLoading) return <Rangka />;

  if (isError) {
    return (
      <BilahGalatBk judul="Jurnal belum bisa dimuat" onCobaLagi={onCobaLagi}>
        {pesanGalat || 'Sambungan ke data terputus. Catatan yang sudah disimpan tetap aman.'}
      </BilahGalatBk>
    );
  }

  if (!entriList.length) {
    if (adaSaringan) {
      return (
        <Kosong judul="Tidak ada catatan yang cocok" teks="Coba kata kunci lain, pilih periode yang lebih panjang, atau atur ulang saringan untuk melihat semua catatan.">
          <TombolGaris onClick={onAturUlang} sx={{ minHeight: 40, fontSize: '15px' }}>Atur ulang saringan</TombolGaris>
        </Kosong>
      );
    }
    return (
      <Kosong
        judul={semuaTanggal ? 'Belum ada catatan penanganan' : 'Belum ada catatan pada periode ini'}
        teks={
          semuaTanggal
            ? 'Catatan konseling, panggilan orang tua, dan layanan lain yang diberikan tampil di sini. Catat penanganan pertama setelah bertemu murid.'
            : 'Catatan konseling, panggilan orang tua, dan layanan lain tampil di sini. Pilih periode yang lebih panjang, atau catat penanganan setelah bertemu murid.'
        }
      >
        <TombolUtama onClick={onTambah} sx={{ minHeight: 40, fontSize: '15px' }}>Catat Penanganan</TombolUtama>
      </Kosong>
    );
  }

  // Server sudah mengurutkan terbaru dulu; pengelompokan per hari menjaga urutan itu.
  const hari = entriList.reduce((acc, e) => {
    (acc[e.tanggal] = acc[e.tanggal] || []).push(e);
    return acc;
  }, {});

  return (
    <Box sx={{ borderRadius: '0px' }}>
      {Object.entries(hari).map(([ymd, daftar], iHari) => (
        <Box component="section" key={ymd} sx={{ mt: iHari === 0 ? 0 : '36px', [PONSEL_BK]: { mt: iHari === 0 ? 0 : '28px' } }}>
          <Box component="h3" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', m: '0 0 16px', font: `600 14px/1.5 ${FONT_JUDUL}`, color: t.t9, [PONSEL_BK]: { mb: '12px' } }}>
            {labelTanggal(ymd)}
            {ymd === hariIni && (
              <Box component="span" sx={{ px: '6px', minHeight: 20, borderRadius: `${RADIUS_TAG}px`, bgcolor: t.kabut, color: t.t7, font: `600 11px/20px ${FONT_ISI}` }}>
                Hari ini
              </Box>
            )}
            <Box component="small" sx={{ ml: 'auto', font: `400 14px/1.5 ${FONT_ISI}`, color: t.t5 }}>{daftar.length} catatan</Box>
          </Box>
          <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {daftar.map((e, i) => (
              <Catatan
                key={e.id}
                entri={e}
                terakhir={i === daftar.length - 1}
                buka={terbuka === e.id}
                onBuka={() => setTerbuka(terbuka === e.id ? null : e.id)}
                hariIni={hariIni}
                zona={zona}
                komponenRahasia={Rahasia}
                konfirmasi={konfirmasiHapus?.props.entri?.id === e.id ? konfirmasiHapus : null}
                onDetail={onDetail}
                onUbah={onUbah}
                onHapus={onHapus}
              />
            ))}
          </Box>
        </Box>
      ))}

      {(entriList.length < total || onAwal) && (
        <Box sx={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '12px', mt: '8px', borderRadius: '0px' }}>
          {onAwal && <TombolKecil onClick={onAwal}>Kembali ke catatan terbaru</TombolKecil>}
          {entriList.length < total && (
            <TombolKecil onClick={sedangMuat ? undefined : onMuatLagi}>{sedangMuat ? 'Memuat...' : labelMuat}</TombolKecil>
          )}
        </Box>
      )}
    </Box>
  );
};

LinimasaHarian.propTypes = {
  entriList: PropTypes.array.isRequired,
  total: PropTypes.number,
  hariIni: PropTypes.string.isRequired,
  zona: PropTypes.string,
  semuaTanggal: PropTypes.bool,
  isLoading: PropTypes.bool,
  isError: PropTypes.bool,
  pesanGalat: PropTypes.string,
  onCobaLagi: PropTypes.func,
  adaSaringan: PropTypes.bool,
  onAturUlang: PropTypes.func,
  onDetail: PropTypes.func.isRequired,
  onUbah: PropTypes.func,
  onHapus: PropTypes.func,
  onTambah: PropTypes.func,
  onMuatLagi: PropTypes.func.isRequired,
  labelMuat: PropTypes.string,
  sedangMuat: PropTypes.bool,
  onAwal: PropTypes.func,
  konfirmasiHapus: PropTypes.element,
  Rahasia: PropTypes.elementType.isRequired,
};

export default LinimasaHarian;
