// Lembar rincian satu dokumen (rancangan gpSheet): keadaan, catatan, meta, dan riwayat versi. Riwayat diminta sekali saat
// lembar dibuka. "Minta buka kunci" dan "Batalkan permintaan" hanya bila server mendukung permintaan buka kunci (K11).
import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import PanelSamping from 'src/apps/admin-sekolah/sesi/PanelSamping';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import 'src/apps/kepala-sekolah/desain/dasar.css';
import 'src/apps/kepala-sekolah/desain/dasar2.css';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/ph.css';
import { bolehLampirkanWord } from 'src/components/perangkat-ajar/lampiranWord';
import {
  formatTanggalWaktu, formatUkuranFile, labelPenugasan, statusUnggah, STATUS_CONFIG,
} from 'src/components/perangkat-ajar/perangkatAjarConfig';
import {
  KATEGORI, kategoriDokumen, LABEL_KATEGORI, LABEL_PERMINTAAN, teksKunciDibuka,
} from 'src/components/perangkat-ajar/statusGuru';
import {
  bisaBatalPermintaan, bisaMintaBukaKunci, catatanPermintaan, menungguKeputusan,
} from 'src/components/perangkat-ajar/permintaanBukaKunci';
import IkonGuru, { TiGuru } from '../desain/IkonGuru';
import { gayaTag, RUPA } from '../desain/tagKategori';
import { useRiwayatDokumen } from './useRiwayatDokumen';
import '../desain/guru.css';
import './perangkat.css';

const Tag = ({ nada, ikon, teks }) => (
  <span className="ph-tg" style={gayaTag(nada)}>{ikon && <IkonGuru nama={ikon} s={14} w={2} />}{teks}</span>
);
Tag.propTypes = { nada: PropTypes.string, ikon: PropTypes.string, teks: PropTypes.string.isRequired };

const Nt = ({ ikon, children }) => (
  <div className="kx-nt"><IkonGuru nama={ikon} s={16} w={1.8} /><span>{children}</span></div>
);
Nt.propTypes = { ikon: PropTypes.string.isRequired, children: PropTypes.node };

const catatanVersi = (item, dokumen) => {
  if (item.terkirim === false) return 'Belum dikirim ke Waka Kurikulum';
  if (item.keputusan?.status && STATUS_CONFIG[item.keputusan.status]) return STATUS_CONFIG[item.keputusan.status].label;
  return item.versi === dokumen.versi_terakhir ? STATUS_CONFIG.menunggu_validasi.label : 'Diganti versi baru';
};

const Riwayat = ({ kueri, dokumen, timezone, onLihat }) => {
  if (kueri.isLoading) return <span className="sk" style={{ height: 120, borderRadius: 12, display: 'block' }} />;
  if (kueri.isError) return <p className="ph-er" role="alert">Riwayat versi belum bisa dimuat. Tutup lembar ini lalu buka lagi.</p>;
  const daftar = [...(kueri.data ?? [])].sort((a, b) => b.versi - a.versi);
  if (!daftar.length) return <p className="kx-sb">Belum ada berkas yang diunggah.</p>;
  return (
    <ul className="gp-vl">
      {daftar.map((item) => {
        const judul = item.terkirim === false ? 'Draf' : item.versi === dokumen.versi_terakhir ? 'Versi sekarang' : 'Versi lama';
        return (
          <li key={item.versi}>
            <span className="v">v{item.versi}</span>
            <span className="tx">
              <b>{judul}</b>
              <small>{formatTanggalWaktu(item.diunggah_pada, timezone)} · {formatUkuranFile(item.ukuran)}</small>
              <small>{catatanVersi(item, dokumen)}</small>
              {item.keputusan?.catatan && <small>Catatan Waka: {item.keputusan.catatan}</small>}
            </span>
            <button type="button" className="ib" aria-label={`Lihat berkas versi ${item.versi}`} onClick={() => onLihat(item.versi, item.nama_file)}>
              <IkonGuru nama="eye" s={18} />
            </button>
          </li>
        );
      })}
    </ul>
  );
};
Riwayat.propTypes = {
  kueri: PropTypes.object.isRequired, dokumen: PropTypes.object.isRequired, timezone: PropTypes.string.isRequired, onLihat: PropTypes.func.isRequired,
};

const LembarRincian = ({
  buka, onTutup, penugasan, dokumen, semesterLabel, arsip, timezone, now, lampiranWord, onUnggah, onLampirkan, onLihat,
  onMinta = undefined, onBatalMinta = undefined,
}) => {
  const kueri = useRiwayatDokumen(dokumen?.id, buka);
  const tampil = penugasan && dokumen;
  const kategori = tampil ? kategoriDokumen(dokumen, now) : null;
  const rupa = kategori ? RUPA[kategori] : null;
  const bisaUnggah = tampil && !arsip && statusUnggah(dokumen, now).bisaUnggah;
  const perbaikan = tampil && (dokumen.status === 'perlu_revisi');
  const lampirkan = tampil && bolehLampirkanWord(dokumen, { lampiranWord, bacaSaja: arsip });
  const kunci = tampil ? teksKunciDibuka(dokumen, timezone, now) : '';
  const bisaMinta = tampil && bisaMintaBukaKunci(dokumen, now, { arsip });
  const bisaBatal = tampil && bisaBatalPermintaan(dokumen, { arsip });
  const hasilMinta = tampil && !arsip ? catatanPermintaan(dokumen, now) : '';
  return (
    <PanelSamping buka={buka} onTutup={onTutup} labelledby="judul-rincian-perangkat" lebar={460}>
      <Box className="kp" style={VARIABEL} sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', p: '28px 28px 12px' }}>
          <Box>
            <Box component="h2" id="judul-rincian-perangkat" sx={{ m: 0, fontSize: '18px', lineHeight: 1.4, fontWeight: 600 }}>Rincian perangkat ajar</Box>
            <Box component="p" sx={{ m: '2px 0 0', fontSize: '15px', lineHeight: '24px', color: 'var(--t5)' }}>{semesterLabel}</Box>
          </Box>
          <button type="button" className="dlg-x" aria-label="Tutup" onClick={onTutup}><IkonGuru nama="x" s={20} w={1.8} /></button>
        </Box>
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: '12px 28px 20px' }}>
          {tampil && (
            <div className="ph-sh gp-sh">
              <div className="gp-shh">
                <TiGuru nama="doc" s={22} />
                <div><b>{dokumen.jenis?.label}</b><small>{labelPenugasan(penugasan)}</small></div>
              </div>
              <div className="ph-fl2">
                <Tag nada={rupa.nada} ikon={rupa.ikon} teks={LABEL_KATEGORI[kategori]} />
                {dokumen.terlambat && <Tag ikon="clk" teks="Terlambat" />}
                {menungguKeputusan(dokumen) && <Tag ikon="snd" teks={LABEL_PERMINTAAN.MENUNGGU} />}
              </div>
              {kategori === KATEGORI.TERKUNCI && (
                <Nt ikon="lock">Terkunci otomatis karena tenggat sudah lewat. Hubungi Waka Kurikulum bila perlu dibuka kembali.</Nt>
              )}
              {hasilMinta && <Nt ikon="info">{hasilMinta}</Nt>}
              {kategori === KATEGORI.KUNCI_DIBUKA && (
                <Nt ikon="upl">{kunci}.{dokumen.kunci_dibuka.alasan ? ` Alasan: ${dokumen.kunci_dibuka.alasan}` : ''}</Nt>
              )}
              {dokumen.draf && <Nt ikon="doc">Versi {dokumen.draf.versi} tersimpan sebagai draf dan belum dikirim ke Waka Kurikulum.</Nt>}
              {dokumen.status === 'perlu_revisi' && dokumen.feedback_terakhir?.catatan && (
                <Nt ikon="info">Catatan Waka: {dokumen.feedback_terakhir.catatan}</Nt>
              )}
              <dl className="gp-meta">
                <div><dt>Tenggat</dt><dd>{dokumen.deadline ? formatTanggalWaktu(dokumen.deadline, timezone) : '-'}</dd></div>
                <div><dt>Versi sekarang</dt><dd>{dokumen.versi_terakhir ? `v${dokumen.versi_terakhir}` : 'Belum ada'}</dd></div>
                <div><dt>Diunggah</dt><dd>{dokumen.diunggah_pada ? formatTanggalWaktu(dokumen.diunggah_pada, timezone) : '-'}</dd></div>
                {lampiranWord && (
                  <div>
                    <dt>Lampiran Word</dt>
                    <dd>
                      {dokumen.sumber_word ? 'Terlampir' : 'Belum ada'}
                      {lampirkan && (
                        <button type="button" className="gp-chp" onClick={() => onLampirkan(penugasan, dokumen)}>
                          <IkonGuru nama="clip" s={14} w={2} />Lampirkan Word
                        </button>
                      )}
                    </dd>
                  </div>
                )}
              </dl>
              <h3>Riwayat versi</h3>
              <Riwayat
                kueri={kueri}
                dokumen={dokumen}
                timezone={timezone}
                onLihat={(versi, nama) => onLihat(penugasan, dokumen, versi, nama)}
              />
            </div>
          )}
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', p: '16px 28px 28px' }}>
          <button type="button" className="btn-t" onClick={onTutup}>Tutup</button>
          {bisaMinta && (
            <button type="button" className="btn-s" onClick={() => onMinta(penugasan, dokumen)}>Minta buka kunci</button>
          )}
          {bisaBatal && (
            <button type="button" className="btn-s" onClick={() => onBatalMinta(dokumen)}>Batalkan permintaan</button>
          )}
          {bisaUnggah && (
            <button type="button" className="btn-s" onClick={() => onUnggah(penugasan, dokumen)}>
              <IkonGuru nama="upl" s={16} w={2} />{perbaikan ? 'Unggah perbaikan' : 'Unggah'}
            </button>
          )}
        </Box>
      </Box>
    </PanelSamping>
  );
};

LembarRincian.propTypes = {
  buka: PropTypes.bool.isRequired,
  onTutup: PropTypes.func.isRequired,
  penugasan: PropTypes.object,
  dokumen: PropTypes.object,
  semesterLabel: PropTypes.string,
  arsip: PropTypes.bool,
  timezone: PropTypes.string.isRequired,
  now: PropTypes.instanceOf(Date).isRequired,
  lampiranWord: PropTypes.bool,
  onUnggah: PropTypes.func.isRequired,
  onLampirkan: PropTypes.func.isRequired,
  onLihat: PropTypes.func.isRequired,
  onMinta: PropTypes.func,
  onBatalMinta: PropTypes.func,
};

export default LembarRincian;
