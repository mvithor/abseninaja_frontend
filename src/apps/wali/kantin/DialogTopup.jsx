// Dialog isi saldo online (VA & QRIS) sekaligus tampilan instruksi pembayaran dan pemeriksaan status tagihan.
// Kunci idempotensi mengikuti isi tagihan (`useMutasiUang`): isi yang belum pasti memakai kunci lama walau nominal sempat
// diubah atau dialog ditutup, sehingga pengiriman ulang tidak menggandakan tagihan.
import { useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { IconAlertTriangle, IconCheck, IconCopy, IconDownload, IconRefresh, IconWallet } from '@tabler/icons-react';
import DialogWali from 'src/apps/wali/prestasi/DialogWali';
import PilihanKartu from 'src/apps/wali/masukan/PilihanKartu';
import useDebouncedValue from 'src/hooks/useDebouncedValue';
import { formatRupiah, formatWaktu } from 'src/apps/admin-kantin/kantin';
import { ISI_SALDO_DARING_DIRILIS } from 'src/apps/admin-kantin/isiSaldoDaring';
import { penandaTopupDaring, percobaanBelumPasti, sasaranTopupDaring } from 'src/apps/admin-kantin/kunciKirim';
import { penyimpanKunciHasilTidakPasti, teksServerAman, useKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import {
  badanTagihanTopup,
  buatIdempotencyKeyTopup,
  galatIsianTopup,
  hasilSinkronTagihan,
  infoStatusTagihan,
  KANAL_VA_PG,
  labelKanalPg,
  METODE_TOPUP_PG,
  PRESET_TOPUP_PG,
  rincianKodeBayar,
} from './dataKantin';
import PilihanSudahBerhasil from './PilihanSudahBerhasil';
import { useBuatTagihanTopup, usePratinjauTopup, useSinkronTagihanTopup } from './useKantinWali';
import 'src/apps/wali/data-anak/da.css';
import 'src/apps/wali/prestasi/prestasi.css';
import './kantin.css';

/**
 * Selagi isi saldo daring belum dirilis, dialog ini hanya membuka tagihan yang sudah ada dan tidak pernah membuat yang baru.
 * `isiSaldoDaring` hanya diisi uji.
 */
const DialogTopup = ({
  siswaId, namaAnak = '', zona = 'Asia/Jakarta', tagihanAwal = null, isiSaldoDaring = ISI_SALDO_DARING_DIRILIS, onTutup, onLunas,
}) => {
  const formId = useId();
  const sinkron = useSinkronTagihanTopup(siswaId);
  const menyinkron = useRef(false);

  // Tagihan yang belum pasti dipasang lagi di isian, supaya kirim ulang membawa isi yang sama.
  const [isiAwal] = useState(
    () => percobaanBelumPasti(penyimpanKunciHasilTidakPasti.ambil(penandaTopupDaring(siswaId))).at(-1)?.nilai,
  );
  const [nominal, setNominal] = useState(String(isiAwal?.nominal ?? 50000));
  const [metode, setMetode] = useState(isiAwal?.metode ?? 'QRIS');
  const [kanal, setKanal] = useState(isiAwal?.metode === 'VA' ? isiAwal.kanal : 'VA_BCA');
  const [galatIsian, setGalatIsian] = useState('');
  const [pesan, setPesan] = useState('');
  const [tagihan, setTagihan] = useState(tagihanAwal);
  const [disalin, setDisalin] = useState('');
  const [pesanSinkron, setPesanSinkron] = useState('');

  const buat = useBuatTagihanTopup(siswaId, {
    onBerhasil: (hasil) => {
      if (!hasil?.tagihan) return;
      setTagihan(hasil.tagihan);
      setPesan('');
      setPesanSinkron('');
    },
    // Kunci lama dijawab dengan tagihan yang gagal dibuat: tidak ada yang dapat dibayar, jadi tetap di formulir.
    onTidakBerjalan: () => {
      setPesan('Tagihan pada percobaan sebelumnya gagal dibuat, jadi belum ada yang perlu dibayar. Tekan Buat tagihan untuk mencoba lagi.');
    },
    onGagal: (hasil) => {
      setPesan(hasil.pesan);
      setGalatIsian(hasil.isian);
    },
  });

  const nominalPratinjau = useDebouncedValue(nominal, 350);
  // Ringkasan mengikuti isian yang tampil: angka lama tidak boleh menggantung selama jeda ketik.
  const isianValid = isiSaldoDaring && !tagihan && !galatIsianTopup({ nominal, metode, kanal });
  const menyusul = nominal !== nominalPratinjau;
  const pratinjauQuery = usePratinjauTopup(
    siswaId,
    { nominal: nominalPratinjau, metode, kanal },
    { aktif: isianValid && !menyusul },
  );
  const pratinjau = pratinjauQuery?.data || null;
  const statusPratinjau = pratinjauQuery?.error?.response?.status;
  const dataPratinjauErr = pratinjauQuery?.error?.response?.data;
  const galatObjekPratinjau =
    dataPratinjauErr?.errors && !Array.isArray(dataPratinjauErr.errors) && typeof dataPratinjauErr.errors === 'object'
      ? Object.values(dataPratinjauErr.errors)[0]
      : '';
  const pesan422Pratinjau =
    pratinjauQuery?.isError && statusPratinjau === 422
      ? [dataPratinjauErr?.errors?.[0]?.message, galatObjekPratinjau, dataPratinjauErr?.msg].map(teksServerAman).find(Boolean) ||
        'Nominal atau metode pembayaran melebihi batas yang diizinkan.'
      : '';
  const menghitung = isianValid && (menyusul || Boolean(pratinjauQuery?.isFetching && !pratinjau));
  const ringkasanSiap = Boolean(pratinjau) && !menghitung && !pratinjauQuery.isError;
  // Tagihan baru hanya dibuat untuk angka yang ringkasan biayanya sudah tampil. Isi yang masih belum pasti boleh dikirim ulang
  // tanpa ringkasan: kuncinya lama, jadi server memulihkan tagihan yang sama.
  const { terkunci: pemulihan } = useKunciHasilTidakPasti(
    isianValid ? sasaranTopupDaring(siswaId, { nominal, metode, kanal }) : null,
  );
  const { entri: penandaTagihan } = useKunciHasilTidakPasti(penandaTopupDaring(siswaId));
  const tahanKirim = isianValid && !pemulihan && !ringkasanSiap;
  const pesanTampil = pesan || penandaTagihan?.pesan;

  const sibuk = buat.isPending || sinkron.isPending;
  const tutup = () => { if (!sibuk) onTutup(); };

  const ubahNominal = (nilai) => {
    setNominal(nilai);
    setGalatIsian('');
    setPesan('');
  };

  const ubahMetode = (kode) => {
    setMetode(kode);
    setGalatIsian('');
    setPesan('');
  };

  const ubahKanal = (kode) => {
    setKanal(kode);
    setGalatIsian('');
    setPesan('');
  };

  const kirim = (e) => {
    e.preventDefault();
    if (!isiSaldoDaring || sibuk || tahanKirim) return;
    const salah = galatIsianTopup({ nominal, metode, kanal });
    setGalatIsian(salah);
    setPesan('');
    if (salah) return;

    buat.ajukan(badanTagihanTopup({
      nominal,
      metode,
      kanal,
      // Selalu kunci baru; `useMutasiUang` menggantinya dengan kunci lama selama isi yang sama belum pasti.
      idempotencyKey: buatIdempotencyKeyTopup(),
    }));
  };

  const periksaStatus = () => {
    if (!tagihan || menyinkron.current || sibuk) return;
    menyinkron.current = true;
    setPesanSinkron('');
    sinkron.mutate(tagihan.id, {
      onSuccess: (res) => {
        if (res?.tagihan) {
          setTagihan(res.tagihan);
          if (res.tagihan.status === 'DIBAYAR') {
            onLunas?.(res.tagihan);
          } else if (res.tagihan.status === 'MENUNGGU') {
            setPesanSinkron('Pembayaran belum diterima penyedia. Selesaikan pembayaran lalu periksa lagi.');
          }
        }
      },
      onError: (err) => {
        setPesanSinkron(hasilSinkronTagihan(err));
      },
      onSettled: () => { menyinkron.current = false; },
    });
  };

  const salin = async (label, nilai) => {
    if (!nilai) return;
    try {
      await globalThis.navigator?.clipboard?.writeText(nilai);
      setDisalin(label);
      setTimeout(() => setDisalin(''), 2500);
    } catch {
      setDisalin('');
    }
  };

  if (tagihan) {
    const statusInfo = infoStatusTagihan(tagihan.status);
    const rincian = rincianKodeBayar(tagihan);
    const menunggu = tagihan.status === 'MENUNGGU';
    const bisaPeriksa = menunggu || tagihan.status === 'KEDALUWARSA';
    return (
      <DialogWali
        buka
        onTutup={tutup}
        ikon={IconWallet}
        judul="Instruksi isi saldo"
        sub={[namaAnak, tagihan.kode_tagihan].filter(Boolean)}
        kaki={(
          <>
            <button type="button" className="btn-t" onClick={tutup} disabled={sibuk}>Tutup</button>
            {bisaPeriksa && (
              <button type="button" className="btn-p" onClick={periksaStatus} disabled={sibuk}>
                <IconRefresh size={16} stroke={1.9} aria-hidden="true" />
                <span>{sinkron.isPending ? 'Memeriksa...' : 'Periksa status'}</span>
              </button>
            )}
          </>
        )}
      >
        <div className="da knform">
          <div className="kntag-head">
            <span className={`tg ${statusInfo.kelas}`.trim()}>{statusInfo.label}</span>
            <b>{formatRupiah(tagihan.total_bayar)}</b>
          </div>

          {pesanSinkron && <p className="knpesan" role="status">{pesanSinkron}</p>}
          {tagihan.status === 'DIBAYAR' && (
            <div className="note" role="status">
              <span className="ico"><IconCheck size={20} stroke={2} aria-hidden="true" /></span>
              <div className="tx">
                <b>Pembayaran diterima</b>
                <span>{`Saldo sebesar ${formatRupiah(tagihan.nominal)} sudah masuk ke dompet anak.`}</span>
              </div>
            </div>
          )}

          {menunggu && rincian.jenis === 'va' && (
            <div className="knkode">
              <span className="mt-l">{`Nomor ${labelKanalPg(tagihan.metode, tagihan.kanal)}`}</span>
              <div className="knkode-baris">
                <code className="knkode-nilai">{rincian.nomor}</code>
                <button type="button" className="btn-s" onClick={() => salin('va', rincian.teksSalin)}>
                  {disalin === 'va' ? <IconCheck size={15} stroke={2} aria-hidden="true" /> : <IconCopy size={15} stroke={1.8} aria-hidden="true" />}
                  <span>{disalin === 'va' ? 'Tersalin' : 'Salin'}</span>
                </button>
              </div>
            </div>
          )}

          {menunggu && rincian.jenis === 'mandiri' && (
            <div className="knkode">
              <span className="mt-l">Mandiri Bill Payment</span>
              <div className="knkode-baris">
                <div>
                  <small>Kode perusahaan</small>
                  <code className="knkode-nilai">{rincian.kodePerusahaan}</code>
                </div>
                <button type="button" className="btn-s" onClick={() => salin('biller', rincian.kodePerusahaan)}>
                  {disalin === 'biller' ? 'Tersalin' : 'Salin'}
                </button>
              </div>
              <div className="knkode-baris">
                <div>
                  <small>Kode bayar</small>
                  <code className="knkode-nilai">{rincian.kodeBayar}</code>
                </div>
                <button type="button" className="btn-s" onClick={() => salin('billkey', rincian.kodeBayar)}>
                  {disalin === 'billkey' ? 'Tersalin' : 'Salin'}
                </button>
              </div>
            </div>
          )}

          {menunggu && (rincian.jenis === 'qris_gambar' || rincian.jenis === 'qris_url') && (
            <div className="knkode knqris">
              <span className="mt-l">Pindai QRIS atau simpan gambar untuk membayar</span>
              <img src={rincian.url} alt="Kode QRIS pembayaran isi saldo" className="knqris-img" />
              {rincian.dapatDiunduh ? (
                <a className="btn-s knqris-unduh" href={rincian.url} download={rincian.namaBerkas}>
                  <IconDownload size={16} stroke={1.9} aria-hidden="true" />
                  <span>Simpan gambar QRIS</span>
                </a>
              ) : (
                <a className="btn-s knqris-unduh" href={rincian.url} target="_blank" rel="noopener noreferrer">
                  <IconDownload size={16} stroke={1.9} aria-hidden="true" />
                  <span>Buka gambar QRIS</span>
                </a>
              )}
            </div>
          )}

          {menunggu && (tagihan.kode_bayar_ditahan || rincian.jenis === 'kosong') && (
            <div className="warn" role="status">
              <span className="ico"><IconAlertTriangle size={20} stroke={1.9} aria-hidden="true" /></span>
              <div className="tx">
                <b>Kode pembayaran belum tersedia / sedang ditahan</b>
                <span>
                  {tagihan.alasan_gagal || 'Kode pembayaran sedang disiapkan atau ditahan sementara oleh penyedia. Tekan Periksa status beberapa saat lagi sebelum melakukan transfer.'}
                </span>
              </div>
            </div>
          )}

          {menunggu && rincian.jenis === 'qris_kode' && (
            <div className="knkode knqris">
              <span className="mt-l">Gambar QRIS sedang disiapkan</span>
              <p className="catatan">Tekan Periksa status untuk memuat ulang gambar QRIS.</p>
            </div>
          )}

          <dl className="prdl">
            <div><dt>Metode</dt><dd>{labelKanalPg(tagihan.metode, tagihan.kanal)}</dd></div>
            <div><dt>Nominal saldo</dt><dd>{formatRupiah(tagihan.nominal)}</dd></div>
            {(tagihan.biaya_layanan !== undefined && tagihan.biaya_layanan !== null) && (
              <div><dt>Biaya layanan</dt><dd>{formatRupiah(tagihan.biaya_layanan)}</dd></div>
            )}
            <div><dt>Total bayar</dt><dd>{formatRupiah(tagihan.total_bayar ?? tagihan.nominal)}</dd></div>
            <div><dt>Batas bayar</dt><dd>{formatWaktu(tagihan.kedaluwarsa_pada, zona)}</dd></div>
            {tagihan.dibayar_pada && (
              <div><dt>Dibayar pada</dt><dd>{formatWaktu(tagihan.dibayar_pada, zona)}</dd></div>
            )}
            {tagihan.alasan_gagal && (
              <div><dt>Keterangan</dt><dd>{tagihan.alasan_gagal}</dd></div>
            )}
          </dl>
        </div>
      </DialogWali>
    );
  }

  if (!isiSaldoDaring) return null;

  return (
    <DialogWali
      buka
      onTutup={tutup}
      ikon={IconWallet}
      judul="Isi saldo kantin"
      sub={[namaAnak].filter(Boolean)}
      kaki={(
        <>
          <button type="button" className="btn-t" onClick={tutup} disabled={sibuk}>Batal</button>
          <button type="submit" form={formId} className="btn-p" disabled={sibuk || tahanKirim}>
            {buat.isPending ? 'Membuat tagihan...' : 'Buat tagihan'}
          </button>
        </>
      )}
    >
      <form id={formId} className="da knform" noValidate onSubmit={kirim}>
        {pesanTampil && <p className="knpesan" role="alert">{pesanTampil}</p>}

        <div className="knpreset" role="group" aria-label="Pilihan cepat nominal">
          {PRESET_TOPUP_PG.map((nilai) => (
            <button
              key={nilai}
              type="button"
              className="btn-s"
              aria-pressed={nominal === String(nilai)}
              onClick={() => ubahNominal(String(nilai))}
            >
              {formatRupiah(nilai)}
            </button>
          ))}
        </div>

        <label className="knnominal">
          <span>Nominal isi saldo (Rp)</span>
          <input
            className="inp"
            name="nominal"
            inputMode="numeric"
            autoComplete="off"
            value={nominal}
            onChange={(e) => ubahNominal(e.target.value.replace(/[.\s]/g, ''))}
            aria-invalid={galatIsian ? true : undefined}
          />
          {!galatIsian && /^[1-9]\d{0,9}$/.test(nominal) && (
            <small>{`Saldo masuk ${formatRupiah(nominal)}`}</small>
          )}
        </label>

        <PilihanKartu
          ariaLabel="Metode pembayaran"
          opsi={METODE_TOPUP_PG}
          nilai={metode}
          onChange={ubahMetode}
        />

        {metode === 'VA' && (
          <div className="knbank-wrap">
            <span className="mt-l">Pilih bank Virtual Account</span>
            <div className="knbank" role="group" aria-label="Bank Virtual Account">
              {KANAL_VA_PG.map((b) => (
                <button
                  key={b.kode}
                  type="button"
                  className="btn-s"
                  aria-pressed={kanal === b.kode}
                  onClick={() => ubahKanal(b.kode)}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {isianValid && (
          <div className="knkode" aria-live="polite">
            <span className="mt-l">Ringkasan pembayaran</span>
            {menghitung ? (
              <small>Menghitung biaya layanan...</small>
            ) : pesan422Pratinjau ? (
              <p className="kngalat" role="alert" style={{ margin: 0 }}>{pesan422Pratinjau}</p>
            ) : !ringkasanSiap ? (
              <div>
                <small>Rincian biaya layanan belum dapat dimuat.</small>
                {' '}
                <button type="button" className="btn-t" onClick={() => pratinjauQuery.refetch?.()}>
                  Coba lagi
                </button>
              </div>
            ) : (
              <>
                <span>{`Nominal saldo masuk: ${formatRupiah(pratinjau.nominal ?? nominal)}`}</span>
                <span>{`Biaya layanan: ${formatRupiah(pratinjau.biaya_layanan ?? 0)}`}</span>
                <b>{`Total bayar: ${formatRupiah(pratinjau.total_bayar ?? nominal)}`}</b>
              </>
            )}
          </div>
        )}

        {galatIsian && <p className="kngalat" role="alert">{galatIsian}</p>}
      </form>
      <PilihanSudahBerhasil mutasi={buat} />
    </DialogWali>
  );
};

DialogTopup.propTypes = {
  siswaId: PropTypes.string.isRequired,
  namaAnak: PropTypes.string,
  zona: PropTypes.string,
  tagihanAwal: PropTypes.object,
  isiSaldoDaring: PropTypes.bool,
  onTutup: PropTypes.func.isRequired,
  onLunas: PropTypes.func,
};

export default DialogTopup;
