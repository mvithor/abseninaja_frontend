import { Suspense, lazy, useEffect, useId, useRef } from 'react';
import PropTypes from 'prop-types';
import { Link as RouterLink } from 'react-router-dom';
import { Box } from '@mui/material';
import { keyframes } from '@mui/material/styles';
import { IconAlertCircle, IconArrowUpRight, IconCheck, IconLoader2 } from '@tabler/icons-react';
import KolomForm from './KolomForm';
import PilihanForm from './PilihanForm';
import KotakIkon from './KotakIkon';
import TombolLanding from './TombolLanding';
import PenandaVerifikasi from './PenandaVerifikasi';
import useFormulir from '../lib/useFormulir';
import { KOLOM_JEBAKAN, LABEL_JEBAKAN, SKEMA, TEKS_FORMULIR as T } from '../data/formulir';
import { REGISTRI_RUTE } from '../data/nav';
import { waLink } from '../data/kontak';
import { colors, flags, gradients, huruf, layout, radius, shadows } from '../theme/tokens';
import { hanyaPembaca, resetDaftar } from '../theme/sx';

// Pemilih keadaan hanya ada di DEV: import dinamis di bawah import.meta.env.DEV
// dibuang bundler dari build produksi.
const PemilihKeadaan = import.meta.env.DEV ? lazy(() => import('./PemilihKeadaan')) : null;

const putar = keyframes`
  to { transform: rotate(360deg); }
`;

// Hanya angka kolom isian; batas keras ketikan lebih longgar dari batas validasi.
const BATAS_KETIK_WA = 40;
const batasKetik = (kolom) => (kolom.jenis === 'whatsapp' ? BATAS_KETIK_WA : kolom.maks ? kolom.maks * 2 : undefined);

const sxBanner = {
  display: 'flex',
  gap: '12px',
  alignItems: 'flex-start',
  boxSizing: 'border-box',
  mt: '16px',
  p: '14px 16px',
  borderRadius: radius.kartuKecil,
  fontSize: '14px',
  lineHeight: 1.55,
};

// Tautan di dalam teks kecil di bawah tombol kirim: bergaris bawah dan setinggi target sentuh.
const sxTautanTeks = {
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: layout.targetSentuh,
  color: colors.accent,
  fontWeight: 600,
  textDecoration: 'underline',
  textUnderlineOffset: '3px',
};

const sxKartu = {
  position: 'relative',
  boxSizing: 'border-box',
  textAlign: 'left',
  p: { xs: '26px 20px 22px', md: '32px 32px 26px' },
  borderRadius: radius.kartuXL,
  background: colors.white,
  border: `1px solid ${colors.border}`,
  boxShadow: shadows.formulir,
};

const jaminanType = PropTypes.arrayOf(
  PropTypes.shape({
    ikon: PropTypes.elementType,
    label: PropTypes.string,
    tautan: PropTypes.shape({ label: PropTypes.string.isRequired, rute: PropTypes.string.isRequired }),
    verifikasi: PropTypes.oneOfType([PropTypes.bool, PropTypes.string]),
  }),
);

// Baris keterangan di bawah tombol (kirim atau WhatsApp).
function DaftarJaminan({ jaminan }) {
  if (jaminan.length === 0) return null;
  return (
    <Box
      component="ul"
      role="list"
      sx={{
        ...resetDaftar,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        gap: '8px 18px',
        flexWrap: 'wrap',
        mt: '16px',
        fontSize: '12px',
        color: colors.muted,
      }}
    >
      {jaminan.map((j) => (
        <Box
          key={j.label}
          component="li"
          sx={{ display: 'inline-flex', flexWrap: 'wrap', justifyContent: 'center', gap: '6px', alignItems: 'center' }}
        >
          <j.ikon size={14} stroke={2} aria-hidden="true" style={{ flex: 'none' }} />
          {j.label}
          {j.tautan && (
            <Box component={RouterLink} to={REGISTRI_RUTE[j.tautan.rute].to} sx={sxTautanTeks}>
              {j.tautan.label}
            </Box>
          )}
          <PenandaVerifikasi verifikasi={j.verifikasi} />
        </Box>
      ))}
    </Box>
  );
}

DaftarJaminan.propTypes = { jaminan: jaminanType.isRequired };

// Pengganti formulir bila flags.formulirAktif mati: ajakan menghubungi tim lewat
// WhatsApp, tanpa form, kolom, kolom jebakan, atau tombol kirim. Tanpa tautan
// WhatsApp (KONTAK_RESMI false) hanya keterangan: tanpa tombol dan tanpa jaminan,
// karena jaminan berbicara tentang balasan dan data yang tidak bisa dikirim.
function AjakanWhatsapp({ judul, tingkatJudul = 'h2', ajakan, jaminan = [], pesanWa, sx }) {
  const linkWa = waLink(pesanWa);
  const teks = linkWa ? { judul, isi: ajakan } : T.ajakanWa.tanpaTautan;
  return (
    <Box sx={{ ...sxKartu, ...sx }}>
      <Box component={tingkatJudul} sx={{ m: 0, color: colors.ink, ...huruf.judulFormulir }}>
        {teks.judul}
      </Box>
      <Box component="p" sx={{ m: '8px 0 0', color: colors.muted, ...huruf.subjudul, fontSize: '15px' }}>
        {teks.isi}
      </Box>
      {linkWa && (
        <>
          <TombolLanding
            ukuran="xl"
            penuh
            href={linkWa}
            external
            ikonAkhir={<IconArrowUpRight size={20} stroke={2.2} aria-hidden="true" style={{ flex: 'none' }} />}
            sx={{ mt: '22px', height: 'auto', minHeight: 56, py: '12px', px: '16px', whiteSpace: 'normal' }}
          >
            <span>
              {T.ajakanWa.aksi}
              <Box component="span" sx={hanyaPembaca}>
                {' '}
                {T.ajakanWa.tabBaru}
              </Box>
            </span>
          </TombolLanding>
          <DaftarJaminan jaminan={jaminan} />
        </>
      )}
    </Box>
  );
}

// Panel sukses: fokus pindah ke judul (tabIndex -1) dan pengumuman lewat
// region aria-live di kartu. Langkah berikutnya (opsional) berupa daftar bernomor.
function PanelTerkirim({ judulRef, tingkatJudul = 'h2', sub, langkah = [] }) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: '16px',
        p: { xs: '10px 0 6px', md: '20px 0 12px' },
      }}
    >
      <KotakIkon ikon={IconCheck} ukuran={72} ikonUkuran={36} stroke={2.6} sudut="24px" />
      <Box
        component={tingkatJudul}
        ref={judulRef}
        tabIndex={-1}
        sx={{ m: 0, color: colors.ink, ...huruf.judulTerkirim, '&:focus-visible': { outline: 'none' } }}
      >
        {T.terkirimJudul}
      </Box>
      {sub && (
        <Box component="p" sx={{ m: 0, maxWidth: 380, color: colors.muted, ...huruf.subjudul, fontSize: '15px' }}>
          {sub}
        </Box>
      )}
      {langkah.length > 0 && (
        <Box
          component="ol"
          role="list"
          sx={{ ...resetDaftar, width: '100%', mt: '8px', display: 'flex', flexDirection: 'column', gap: '10px', textAlign: 'left' }}
        >
          {langkah.map((l, i) => (
            <Box
              key={l}
              component="li"
              sx={{
                display: 'flex',
                gap: '12px',
                alignItems: 'center',
                p: '12px 16px',
                borderRadius: radius.kartuKecil,
                background: colors.kartuLembut,
                fontSize: '14px',
                color: colors.ink,
              }}
            >
              <Box
                component="span"
                aria-hidden="true"
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 28,
                  height: 28,
                  flex: 'none',
                  borderRadius: '50%',
                  background: gradients.brand,
                  color: colors.white,
                  fontSize: '12px',
                  fontWeight: 700,
                }}
              >
                {i + 1}
              </Box>
              {l}
            </Box>
          ))}
        </Box>
      )}
      <TombolLanding varian="garis" to={T.kembali.to} sx={{ mt: '12px' }}>
        {T.kembali.label}
      </TombolLanding>
    </Box>
  );
}

PanelTerkirim.propTypes = {
  judulRef: PropTypes.object.isRequired,
  tingkatJudul: PropTypes.oneOf(['h2', 'h3']),
  sub: PropTypes.node,
  langkah: PropTypes.arrayOf(PropTypes.string),
};

// Isian formulir: kolom berasal dari SKEMA di data/formulir.js; logika di lib/.
// Empat keadaan: isian, mengirim, terkirim, gagal.
//
// Aksesibilitas: form `noValidate` dengan pesan galat sendiri (aria-invalid,
// aria-describedby), fokus ke kolom bergalat pertama, region aria-live untuk
// status, fokus ke panel sukses atau banner galat, tombol kirim ditandai
// aria-disabled saat mengirim.
function FormulirIsian({
  jenis,
  judul,
  tingkatJudul = 'h2',
  teksKirim,
  terkirim,
  jaminan = [],
  sx,
}) {
  const dasarId = useId();
  const { nilai, galat, status, kodeGagal, pesanLive, ubah, kirim, daftarkanKolom, pratinjau } = useFormulir(jenis);
  const judulId = `${dasarId}-judul`;
  const gagalId = `${dasarId}-gagal`;
  const panelRef = useRef(null);
  const bannerRef = useRef(null);

  // Pindahkan fokus ke hasil: panel sukses atau banner galat kirim.
  useEffect(() => {
    if (status === 'terkirim') panelRef.current?.focus();
    else if (status === 'gagal') bannerRef.current?.focus();
  }, [status]);

  const mengirim = status === 'mengirim';
  const teksGagal = kodeGagal === 'ditolak' ? T.gagalDitolak : kodeGagal === 'waktu' ? T.gagalWaktu : T.gagal;
  const teksTombol = mengirim ? T.tombolMengirim : status === 'gagal' ? T.tombolCoba : teksKirim;

  return (
    <Box sx={{ ...sxKartu, ...sx }}>
      {/* Region aria-live selalu terpasang supaya perubahan teksnya diumumkan. Isinya
          hanya keadaan "mengirim" dan ringkasan galat validasi; hasil akhir diumumkan
          lewat pemindahan fokus ke panel sukses atau banner galat. */}
      <Box role="status" aria-live="polite" sx={hanyaPembaca}>
        {pesanLive}
      </Box>

      {status === 'terkirim' ? (
        <PanelTerkirim judulRef={panelRef} tingkatJudul={tingkatJudul} sub={terkirim.sub} langkah={terkirim.langkah} />
      ) : (
        <Box component="form" noValidate onSubmit={kirim} aria-labelledby={judulId} aria-busy={mengirim || undefined} sx={{ position: 'relative' }}>
          <Box id={judulId} component={tingkatJudul} sx={{ m: 0, color: colors.ink, ...huruf.judulFormulir }}>
            {judul}
          </Box>
          <Box component="p" sx={{ m: '2px 0 0', fontSize: '13px', color: colors.muted }}>
            {T.catatanWajib}
          </Box>

          {status === 'gagal' && (
            <Box
              ref={bannerRef}
              role="group"
              aria-labelledby={gagalId}
              tabIndex={-1}
              sx={{
                ...sxBanner,
                background: colors.galatBg,
                border: `1px solid ${colors.galatBgGaris}`,
                color: colors.galat,
                '&:focus-visible': { outline: `2px solid ${colors.galat}`, outlineOffset: '2px' },
              }}
            >
              <IconAlertCircle size={20} stroke={2} aria-hidden="true" style={{ flex: 'none' }} />
              <Box>
                <strong id={gagalId}>{teksGagal.judul}</strong> {teksGagal.isi}
              </Box>
            </Box>
          )}

          <Box
            component="fieldset"
            aria-labelledby={judulId}
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'repeat(2, minmax(0,1fr))' },
              gap: '16px',
              m: 0,
              mt: '20px',
              p: 0,
              border: 0,
              minWidth: 0,
              opacity: mengirim ? 0.55 : 1,
            }}
          >
            {SKEMA[jenis].map((k) => {
              const id = `${dasarId}-${k.nama}`;
              const sxKolom = k.lebar === 'penuh' ? { gridColumn: { md: '1 / -1' } } : undefined;
              return k.jenis === 'pilihan' ? (
                <PilihanForm
                  key={k.nama}
                  id={id}
                  nama={k.nama}
                  label={k.label}
                  nilai={nilai[k.nama]}
                  onUbah={ubah}
                  opsi={k.opsi}
                  placeholderPilih={k.placeholderPilih}
                  galat={galat[k.nama]}
                  wajib={k.wajib}
                  autoComplete={k.autoComplete}
                  inputRef={daftarkanKolom(k.nama)}
                  terkunci={mengirim}
                  sx={sxKolom}
                />
              ) : (
                <KolomForm
                  key={k.nama}
                  id={id}
                  nama={k.nama}
                  label={k.label}
                  nilai={nilai[k.nama]}
                  onUbah={ubah}
                  galat={galat[k.nama]}
                  wajib={k.wajib}
                  type={k.jenis === 'whatsapp' ? 'tel' : k.jenis === 'email' ? 'email' : 'text'}
                  inputMode={k.jenis === 'whatsapp' ? 'tel' : undefined}
                  placeholder={k.placeholder}
                  autoComplete={k.autoComplete}
                  batasKetik={batasKetik(k)}
                  inputRef={daftarkanKolom(k.nama)}
                  terkunci={mengirim}
                  multiBaris={k.jenis === 'teksPanjang'}
                  tanpaKoreksi={k.jenis === 'kontak'}
                  sx={sxKolom}
                />
              );
            })}
          </Box>

          {/* Kolom jebakan spam: tak terlihat dan tak terbaca pembaca layar, di luar urutan tab.
              Nama dan atribut sengaja netral agar tidak diisi pengisi otomatis atau pengelola
              kata sandi; bila tetap terisi, formulir tetap dikirim dengan penanda `curiga`. */}
          <Box aria-hidden="true" sx={hanyaPembaca}>
            <label>
              {LABEL_JEBAKAN}
              <input
                type="text"
                name={KOLOM_JEBAKAN}
                value={nilai[KOLOM_JEBAKAN]}
                onChange={(e) => ubah(KOLOM_JEBAKAN, e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                data-1p-ignore="true"
                data-lpignore="true"
                data-bwignore="true"
                data-form-type="other"
              />
            </label>
          </Box>

          <TombolLanding
            type="submit"
            ukuran="xl"
            penuh
            aria-disabled={mengirim ? 'true' : undefined}
            onClick={(e) => {
              if (mengirim) e.preventDefault();
            }}
            sx={{
              mt: '22px',
              ...(mengirim
                ? {
                    background: colors.muted,
                    color: colors.white,
                    boxShadow: shadows.tombol,
                    cursor: 'progress',
                    '&:hover': { background: colors.muted },
                  }
                : null),
            }}
          >
            {mengirim && (
              <Box component="span" aria-hidden="true" sx={{ display: 'inline-flex', animation: `${putar} 900ms linear infinite` }}>
                <IconLoader2 size={20} stroke={2.4} />
              </Box>
            )}
            {teksTombol}
          </TombolLanding>

          <Box component="p" sx={{ m: '14px 0 0', textAlign: 'center', fontSize: '12px', lineHeight: 1.6, color: colors.muted }}>
            {T.privasi[jenis] && `${T.privasi[jenis]} `}
            <Box
              component={RouterLink}
              to={REGISTRI_RUTE.kebijakanPrivasi.to}
              sx={sxTautanTeks}
            >
              {T.privasi.tautan}
            </Box>
          </Box>

          {/* Tautan Kebijakan Privasi sudah ada di kalimat privasi di atas, jadi
              jaminan tampil tanpa tautan: satu tautan saja per kartu. */}
          <DaftarJaminan jaminan={jaminan.map((j) => ({ ...j, tautan: undefined }))} />
        </Box>
      )}

      {PemilihKeadaan && flags.pratinjauTombolAktif && (
        <Suspense fallback={null}>
          <PemilihKeadaan status={status} onPilih={pratinjau} />
        </Suspense>
      )}
    </Box>
  );
}

const propsKartu = {
  judul: PropTypes.string.isRequired,
  tingkatJudul: PropTypes.oneOf(['h2', 'h3']),
  jaminan: jaminanType,
  sx: PropTypes.object,
};

const propsIsian = {
  ...propsKartu,
  jenis: PropTypes.oneOf(['demo', 'guru', 'kerjaSama', 'afiliator']).isRequired,
  teksKirim: PropTypes.string.isRequired,
  terkirim: PropTypes.shape({ sub: PropTypes.node, langkah: PropTypes.arrayOf(PropTypes.string) }).isRequired,
};

const propsAjakan = {
  ...propsKartu,
  ajakan: PropTypes.string,
  pesanWa: PropTypes.string,
};

FormulirIsian.propTypes = propsIsian;
AjakanWhatsapp.propTypes = propsAjakan;

// Formulir konversi bersama (Jadwalkan Demo, Akun Guru Mandiri, Kerja Sama, dan
// Afiliator). Satu-satunya penentu: flags.formulirAktif (theme/tokens.js). Aktif:
// isian formulir; tidak aktif (produksi tanpa endpoint): ajakan WhatsApp.
//  jenis      : 'demo' | 'guru' | 'kerjaSama' | 'afiliator' (kunci SKEMA)
//  judul      : judul kartu (`tingkatJudul`, bawaan h2)
//  teksKirim  : teks tombol pada keadaan isian
//  terkirim   : { sub, langkah? }
//  jaminan    : [{ ikon, label, tautan?, verifikasi? }] baris keterangan di bawah tombol;
//               `tautan` = { label, rute } (kunci REGISTRI_RUTE) di sisi label, hanya
//               di kartu ajakan (isian formulir sudah menaut Kebijakan Privasi);
//               `verifikasi` (true atau teks label) = penanda desain di sisi label
//  ajakan     : kalimat kartu ajakan WhatsApp (tidak aktif)
//  pesanWa    : pesan awal tautan WhatsApp (tidak aktif)
export default function FormulirKonversi(props) {
  return flags.formulirAktif ? <FormulirIsian {...props} /> : <AjakanWhatsapp {...props} />;
}

FormulirKonversi.propTypes = { ...propsIsian, ...propsAjakan };
