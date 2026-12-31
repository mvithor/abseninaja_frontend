// Daftar program / tagihan kegiatan resmi sekolah (Study Tour, Kas Kelas, Kegiatan Lainnya) pada Portal Wali.
// Semua wali dapat memantau status tagihan anak; hanya wali utama yang dapat membayarnya langsung.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { IconCalendarEvent, IconInfoCircle } from '@tabler/icons-react';
import { Galat, Rangka } from 'src/apps/wali/data-anak/Keadaan';
import { BATAS_KANTIN, buatKunciIdempotensi, formatRupiah, formatWaktu, pesanGalatKantin } from 'src/apps/admin-kantin/kantin';
import { useKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import {
  labelJenisKegiatan,
  sasaranBayarKegiatan,
  validasiBayarKegiatan,
} from 'src/apps/murid-edupay/aturanEdupayMurid';
import { pesanBaca } from './dataKantin';
import { useBayarKegiatanAnak, useKegiatanAnak, useSakuAnak } from './useKantinWali';

const KegiatanAnakWali = ({ siswaId, dompet, isWaliUtama, zona = 'Asia/Jakarta', muatAnak, onNotifikasi }) => {
  const q = useKegiatanAnak(siswaId);
  const qSaku = useSakuAnak(siswaId);
  const [target, setTarget] = useState(null);
  const [sumberSakuId, setSumberSakuId] = useState('');
  const [catatan, setCatatan] = useState('');
  const [galat, setGalat] = useState('');

  const sakuKegiatanList = (qSaku.data?.items || []).filter(
    (s) => String(s.kategori || '').toUpperCase() === 'KEGIATAN',
  );
  const sakuTerpilih = sakuKegiatanList.find((s) => String(s.id) === String(sumberSakuId)) || null;

  const sasaranAktif = target
    ? sasaranBayarKegiatan({ siswaId, kegiatanId: target.id, sumberSakuId: sakuTerpilih?.id || null })
    : null;
  const kunciBayar = useKunciHasilTidakPasti(sasaranAktif);

  const bayarMut = useBayarKegiatanAnak(siswaId, {
    onBerhasil: (res, { sudahTercatat }) => {
      setGalat('');
      setTarget(null);
      onNotifikasi?.(
        sudahTercatat
          ? 'Pembayaran kegiatan identik sudah tercatat sebelumnya.'
          : res?.msg || 'Tagihan kegiatan anak berhasil dibayar.',
      );
    },
    onGagal: (err, { belumPasti, pesan }) => {
      if (belumPasti) {
        setGalat(pesan);
        return;
      }
      setGalat(pesanGalatKantin(err, 'Gagal membayar tagihan kegiatan anak.'));
    },
  });

  if (q.isPending) return <Rangka tinggi={[110]} />;
  if (q.isError) {
    return (
      <Galat
        pesan={pesanBaca(q.error, 'Daftar kegiatan sekolah anak gagal dimuat.')}
        onAksi={() => {
          if (q.error?.response?.status === 404) muatAnak?.();
          q.refetch();
        }}
      />
    );
  }

  const items = q.data?.items || [];
  if (items.length === 0) return null;

  const dompetNonaktif = dompet?.is_aktif === false;
  const bukaBayar = (keg) => {
    const sakuCukup = sakuKegiatanList.find((s) => Number(s.saldo || 0) >= Number(keg.nominal_tagihan || 0));
    setTarget(keg);
    setSumberSakuId(sakuCukup ? String(sakuCukup.id) : '');
    setCatatan('');
    setGalat('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!target) return;
    const err = validasiBayarKegiatan({
      kegiatan: target,
      dompet,
      sumberSaku: sakuTerpilih,
      peran: 'wali_utama',
      catatan,
      kirimUlang: kunciBayar.terkunci,
    });
    if (err) {
      setGalat(err);
      return;
    }
    setGalat('');
    const catatanBersih = String(catatan || '').trim();
    bayarMut.ajukan({
      kegiatanId: target.id,
      payload: {
        ...(sakuTerpilih ? { sumber_saku_id: sakuTerpilih.id } : {}),
        idempotency_key: buatKunciIdempotensi('wali-keg'),
        ...(catatanBersih ? { catatan: catatanBersih } : {}),
      },
    });
  };

  return (
    <section className="kt knsaku" aria-label="Program kegiatan resmi sekolah">
      <div className="kntag-bar">
        <div>
          <h3>Program Kegiatan Resmi Sekolah</h3>
          <span className="mt-s">Tagihan study tour, kas kelas resmi, dan kegiatan sekolah lainnya.</span>
        </div>
      </div>

      {!isWaliUtama && (
        <div className="note" role="status">
          <span className="ico"><IconInfoCircle size={20} stroke={1.8} aria-hidden="true" /></span>
          <div className="tx">
            <span>Pembayaran kegiatan dari portal wali hanya dapat dilakukan oleh wali utama.</span>
          </div>
        </div>
      )}

      <div className="knsaku-grid">
        {items.map((keg) => (
          <article key={keg.id} className="knsaku-card">
            <div className="knsaku-head">
              <span className="tg">{labelJenisKegiatan(keg.jenis_kegiatan)}</span>
              {keg.sudah_bayar ? (
                <span className="tg">Lunas</span>
              ) : keg.lewat_batas_bayar ? (
                <span className="tg kntag-tunggu">Lewat batas</span>
              ) : (
                <span className="tg kntag-tunggu">Belum bayar</span>
              )}
            </div>
            <b className="knsaku-nama">{keg.nama_kegiatan}</b>
            <b className="knsaku-saldo">{formatRupiah(keg.nominal_tagihan)}</b>
            <small className="mt-s">
              {keg.batas_bayar ? `Batas bayar: ${formatWaktu(keg.batas_bayar, zona)}` : `Kode: ${keg.kode_kegiatan}`}
            </small>
            {keg.sudah_bayar ? (
              <small className="mt-s">
                {`Dibayar ${formatWaktu(keg.pembayaran?.dibuat_pada, zona)}`}
              </small>
            ) : (
              isWaliUtama && (
                <div className="knsaku-aksi">
                  <button
                    type="button"
                    className="btn-p"
                    disabled={!keg.bisa_bayar || dompetNonaktif}
                    onClick={() => bukaBayar(keg)}
                  >
                    <IconCalendarEvent size={15} aria-hidden="true" />
                    Bayar kegiatan
                  </button>
                </div>
              )
            )}
          </article>
        ))}
      </div>

      <Dialog
        open={Boolean(target)}
        onClose={() => !bayarMut.isPending && setTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <form onSubmit={handleSubmit} noValidate>
          <DialogTitle>Bayar Kegiatan Anak</DialogTitle>
          <DialogContent dividers className="bw knform" style={{ display: 'flex', flexDirection: 'column' }}>
            <b className="knsaku-nama">{target?.nama_kegiatan}</b>
            <span className="mt-s">{`Tagihan: ${formatRupiah(target?.nominal_tagihan ?? 0)}`}</span>
            {kunciBayar.entri && <div className="knpesan" role="status">{kunciBayar.entri.pesan}</div>}
            {galat && <p className="kngalat" role="alert">{galat}</p>}
            <div className="knbank-wrap">
              <span className="mt-s">Sumber dana pembayaran</span>
              <div className="knpreset">
                <button
                  type="button"
                  className="btn-s"
                  aria-pressed={!sumberSakuId}
                  onClick={() => setSumberSakuId('')}
                >
                  {`Saku Utama (${formatRupiah(dompet?.saldo ?? 0)})`}
                </button>
                {sakuKegiatanList.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="btn-s"
                    aria-pressed={String(sumberSakuId) === String(s.id)}
                    onClick={() => setSumberSakuId(String(s.id))}
                  >
                    {`${s.nama_saku} (${formatRupiah(s.saldo)})`}
                  </button>
                ))}
              </div>
            </div>
            <label className="knnominal" htmlFor="wali-keg-catatan">
              Catatan (opsional)
              <input
                id="wali-keg-catatan"
                type="text"
                maxLength={BATAS_KANTIN.CATATAN_MAX}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Misal: Pembayaran study tour"
              />
            </label>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <button type="button" className="btn-s" disabled={bayarMut.isPending} onClick={() => setTarget(null)}>
              Batal
            </button>
            <button type="submit" className="btn-p" disabled={bayarMut.isPending}>
              {bayarMut.isPending ? 'Memproses...' : 'Konfirmasi bayar'}
            </button>
          </DialogActions>
        </form>
      </Dialog>
    </section>
  );
};

KegiatanAnakWali.propTypes = {
  siswaId: PropTypes.string.isRequired,
  dompet: PropTypes.object,
  isWaliUtama: PropTypes.bool,
  zona: PropTypes.string,
  muatAnak: PropTypes.func,
  onNotifikasi: PropTypes.func,
};

export default KegiatanAnakWali;
