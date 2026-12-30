// Pengembalian saldo murid lulus / pindah (khusus wali utama). Tampil otomatis bila akun wali memiliki anak berstatus
// alumni atau mutasi keluar yang masih memiliki saldo atau riwayat pengembalian.
import { useId, useRef, useState } from 'react';
import { Snackbar } from '@mui/material';
import { IconBuildingBank, IconInfoCircle } from '@tabler/icons-react';
import { Galat } from 'src/apps/wali/data-anak/Keadaan';
import DialogWali from 'src/apps/wali/prestasi/DialogWali';
import PilihanDaftar from 'src/apps/wali/masukan/PilihanDaftar';
import { formatRupiah } from 'src/apps/admin-kantin/kantin';
import { sasaranRefundWali } from 'src/apps/admin-kantin/kunciKirim';
import { penyimpanKunciHasilTidakPasti, useKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import {
  buatIdempotencyKeyTopup,
  cocokNamaWali,
  galatIsianRefund,
  hasilAjukanRefund,
  infoStatusRefund,
  pesanBaca,
} from './dataKantin';
import { useAjukanRefund, useAnakLayakRefund, useTagihanPerluRefundWali } from './useKantinWali';
import 'src/apps/wali/data-anak/da.css';
import './kantin.css';

const LABEL_STATUS_MURID = {
  alumni: 'Lulus',
  mutasi_keluar: 'Pindah / Keluar',
};

const PengembalianSaldoWali = () => {
  const formId = useId();
  const q = useAnakLayakRefund();
  const qPerluRefund = useTagihanPerluRefundWali();
  const ajukan = useAjukanRefund();
  const mengirim = useRef(false);
  const kunciIdem = useRef(buatIdempotencyKeyTopup());

  const [target, setTarget] = useState(null);
  const [kodeBank, setKodeBank] = useState('BCA');
  const [nomorRekening, setNomorRekening] = useState('');
  const [namaPemilik, setNamaPemilik] = useState('');
  const [catatan, setCatatan] = useState('');
  const [galat, setGalat] = useState('');
  const [pesanTakPasti, setPesanTakPasti] = useState('');
  const [notifikasi, setNotifikasi] = useState('');

  const kunciRefund = useKunciHasilTidakPasti(target ? sasaranRefundWali(target.siswa_id) : null);

  const data = q.data;
  const items = data?.items || [];
  const itemsTopupPerluRefund = qPerluRefund.data?.items || [];
  const adaGalatAnak = q.isError;
  const adaGalatPerluRefund = qPerluRefund.isError;

  if (q.isPending && qPerluRefund.isPending) return null;
  if (!adaGalatAnak && !adaGalatPerluRefund && items.length === 0 && itemsTopupPerluRefund.length === 0) {
    return null;
  }

  const biayaTransfer = data?.biaya_transfer ?? 2500;
  const namaWali = data?.nama_wali || '';
  const daftarBank = data?.daftar_bank || [
    { kode: 'BCA', nama: 'Bank Central Asia (BCA)' },
    { kode: 'BNI', nama: 'Bank Negara Indonesia (BNI)' },
    { kode: 'BRI', nama: 'Bank Rakyat Indonesia (BRI)' },
    { kode: 'MANDIRI', nama: 'Bank Mandiri' },
    { kode: 'BSI', nama: 'Bank Syariah Indonesia (BSI)' },
    { kode: 'PERMATA', nama: 'Bank Permata' },
  ];

  const bukaDialog = (anak) => {
    setTarget(anak);
    setGalat('');
    const tersimpan = penyimpanKunciHasilTidakPasti.ambil(sasaranRefundWali(anak.siswa_id));
    if (tersimpan?.konteks?.kunciIdem) {
      // Pertahankan kunci idempotensi, isian, dan peringatan bila hasil percobaan sebelumnya belum pasti.
      kunciIdem.current = tersimpan.konteks.kunciIdem;
      setKodeBank(tersimpan.konteks.kodeBank || 'BCA');
      setNomorRekening(tersimpan.konteks.nomorRekening || '');
      setNamaPemilik(tersimpan.konteks.namaPemilik || namaWali);
      setCatatan(tersimpan.konteks.catatan || '');
      setPesanTakPasti(tersimpan.pesan || '');
      return;
    }
    setKodeBank('BCA');
    setNomorRekening('');
    setNamaPemilik(namaWali);
    setCatatan('');
    setPesanTakPasti('');
    kunciIdem.current = buatIdempotencyKeyTopup();
  };

  const tutupDialog = () => {
    if (!ajukan.isPending) setTarget(null);
  };

  const namaCocok = target ? cocokNamaWali(namaPemilik, namaWali) : false;

  const kirim = (e) => {
    e.preventDefault();
    if (!target || mengirim.current || ajukan.isPending) return;
    const salah = galatIsianRefund({ kodeBank, nomorRekening, namaPemilik });
    setGalat(salah);
    setPesanTakPasti('');
    if (salah) return;
    const nomorBersih = nomorRekening.replace(/[\s-]+/g, '').trim();
    const namaBersih = namaPemilik.trim();
    const catatanBersih = catatan.trim();
    const siswaId = target.siswa_id;
    const sasaran = sasaranRefundWali(siswaId);
    const kunciAktif = penyimpanKunciHasilTidakPasti.ambil(sasaran)?.konteks?.kunciIdem || kunciIdem.current;
    kunciIdem.current = kunciAktif;

    mengirim.current = true;
    ajukan.mutate(
      {
        siswaId,
        badan: {
          kode_bank: kodeBank,
          nomor_rekening: nomorBersih,
          nama_pemilik_rekening: namaBersih,
          idempotency_key: kunciAktif,
          ...(catatanBersih ? { catatan: catatanBersih } : {}),
        },
      },
      {
        onSuccess: (res) => {
          penyimpanKunciHasilTidakPasti.lepas(sasaran);
          setTarget(null);
          setPesanTakPasti('');
          kunciIdem.current = buatIdempotencyKeyTopup();
          setNotifikasi(res?.msg || 'Pengajuan pengembalian saldo berhasil dikirim.');
        },
        onError: (err) => {
          const hasil = hasilAjukanRefund(err);
          if (hasil.takPasti) {
            // Simpan kunci idempotensi & peringatan di penyimpan sesi agar tutup-buka dialog tetap aman.
            penyimpanKunciHasilTidakPasti.pasang(sasaran, {
              pesan: hasil.pesan,
              konteks: {
                kunciIdem: kunciAktif,
                kodeBank,
                nomorRekening: nomorBersih,
                namaPemilik: namaBersih,
                catatan: catatanBersih,
              },
            });
            setGalat('');
            setPesanTakPasti(hasil.pesan);
          } else {
            const httpStatus = err?.response?.status;
            if (httpStatus !== 401 && httpStatus !== 408 && httpStatus !== 429) {
              penyimpanKunciHasilTidakPasti.lepas(sasaran);
            }
            setPesanTakPasti('');
            setGalat(hasil.pesan);
          }
        },
        onSettled: () => { mengirim.current = false; },
      }
    );
  };

  return (
    <>
      {(adaGalatAnak || items.length > 0) && (
        <section className="kt" aria-label="Pengembalian saldo murid lulus atau pindah">
          <div className="kt-h">
            <h2>Pengembalian saldo murid lulus / pindah</h2>
          </div>
          {adaGalatAnak && (
            <Galat
              pesan={pesanBaca(q.error, 'Data pengembalian saldo gagal dimuat.')}
              onAksi={() => q.refetch()}
            />
          )}
          {items.length > 0 && (
            <>
              <p className="catatan">
                Pengembalian saldo hanya dapat diajukan wali utama sesudah sekolah menandai murid lulus atau pindah. Admin sekolah menerima notifikasi setiap pengajuan.
              </p>
              <ul>
                {items.map((anak) => {
                  const terakhir = anak.pengembalian_terakhir;
                  const stRefund = terakhir ? infoStatusRefund(terakhir.status) : null;
                  return (
                    <li key={anak.siswa_id} className="row knrfd-row" style={{ cursor: 'default' }}>
                      <span className="knrfd-head" style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flex: '1 1 0', minWidth: 0 }}>
                        <span className="ico" aria-hidden="true"><IconBuildingBank size={18} stroke={1.8} /></span>
                        <span className="tx">
                          <span className="tt">{anak.nama}</span>
                          <span className="mt">
                            <span>{LABEL_STATUS_MURID[anak.status] || anak.status}</span>
                            <span>{anak.nama_sekolah}</span>
                            {anak.nis && <span>{`NISN ${anak.nis}`}</span>}
                          </span>
                          {stRefund && (
                            <span className={`tg ${stRefund.kelas}`.trim()} style={{ marginTop: 4, display: 'inline-block' }}>
                              {stRefund.label}
                            </span>
                          )}
                          {terakhir?.ditahan_chargeback && (
                            <span className="catatan" style={{ display: 'block', marginTop: 4 }}>
                              Pengajuan ditahan sementara karena terdapat koreksi/chargeback top-up pada dompet.
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="knjml knrfd-aksi">
                        <b>{formatRupiah(anak.saldo)}</b>
                        {anak.bisa_ajukan ? (
                          <button type="button" className="btn-p" onClick={() => bukaDialog(anak)}>
                            Ajukan pengembalian
                          </button>
                        ) : anak.perlu_penutupan_tunai ? (
                          <small>
                            {`Saldo ≤ biaya transfer (${formatRupiah(biayaTransfer)}): pengembalian dilakukan tunai oleh sekolah dan dicatat Super Admin.`}
                          </small>
                        ) : !anak.is_wali_utama ? (
                          <small>Khusus wali utama</small>
                        ) : null}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      )}

      {(adaGalatPerluRefund || itemsTopupPerluRefund.length > 0) && (
        <section className="kt" aria-label="Status dana top-up yang perlu dikembalikan">
          <div className="kt-h">
            <h2>Status pengembalian dana top-up</h2>
          </div>
          {adaGalatPerluRefund && (
            <Galat
              pesan={pesanBaca(qPerluRefund.error, 'Data pengembalian dana top-up gagal dimuat.')}
              onAksi={() => qPerluRefund.refetch()}
            />
          )}
          {itemsTopupPerluRefund.length > 0 && (
            <>
              <p className="catatan">
                Pembayaran top-up yang masuk sesudah murid lulus/pindah atau dompet dinonaktifkan ditangani oleh Super Admin untuk dikembalikan ke pembayar.
              </p>
              <ul>
                {itemsTopupPerluRefund.map((t) => {
                  const biaya = Number(t.biaya_layanan ?? 0);
                  const totalBayar = t.total_bayar ?? (Number(t.nominal || 0) + biaya);
                  return (
                    <li key={t.id} className="row knrfd-row" style={{ cursor: 'default' }}>
                      <span className="knrfd-head" style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flex: '1 1 0', minWidth: 0 }}>
                        <span className="ico" aria-hidden="true"><IconInfoCircle size={18} stroke={1.8} /></span>
                        <span className="tx">
                          <span className="tt">{`${t.kode_tagihan}${t.nama_siswa ? ` · ${t.nama_siswa}` : ''}`}</span>
                          <span className="mt">
                            <span>{`${t.metode} (${t.kanal})`}</span>
                            {t.nama_sekolah && <span>{t.nama_sekolah}</span>}
                          </span>
                          <span
                            className={`tg ${t.status === 'DIKEMBALIKAN' ? 'hadir' : 'kntag-tunggu'}`}
                            style={{ marginTop: 4, display: 'inline-block' }}
                          >
                            {t.status === 'DIKEMBALIKAN' ? 'Dana Dikembalikan' : 'Menunggu Pengembalian Super Admin'}
                          </span>
                          {t.bukti_pengembalian && (
                            <span className="catatan" style={{ display: 'block', marginTop: 4 }}>
                              {`Bukti pengembalian: ${t.bukti_pengembalian}`}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="knjml knrfd-aksi">
                        <b>{formatRupiah(totalBayar)}</b>
                        <small>
                          {biaya > 0
                            ? `Nominal ${formatRupiah(t.nominal)} + biaya layanan ${formatRupiah(biaya)}`
                            : `Nominal saldo ${formatRupiah(t.nominal)}`}
                        </small>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      )}

      {target && (
        <DialogWali
          buka
          onTutup={tutupDialog}
          ikon={IconBuildingBank}
          judul="Ajukan pengembalian saldo"
          sub={[target.nama, formatRupiah(target.saldo)]}
          kaki={(
            <>
              <button type="button" className="btn-t" onClick={tutupDialog} disabled={ajukan.isPending}>Batal</button>
              <button type="submit" form={formId} className="btn-p" disabled={ajukan.isPending}>
                {ajukan.isPending ? 'Memproses...' : 'Kirim pengajuan'}
              </button>
            </>
          )}
        >
          <form id={formId} className="da knform" noValidate onSubmit={kirim}>
            {(kunciRefund.entri?.pesan || pesanTakPasti) && (
              <p className="knpesan" role="status">{kunciRefund.entri?.pesan || pesanTakPasti}</p>
            )}
            {galat && <p className="kngalat" role="alert">{galat}</p>}

            <div className="knkode">
              <span className="mt-l">Rincian pengembalian</span>
              <span>{`Saldo dikembalikan: ${formatRupiah(target.saldo)}`}</span>
              <span>{`Biaya transfer: ${formatRupiah(biayaTransfer)}`}</span>
              <b>{`Dana diterima: ${formatRupiah(Math.max(0, target.saldo - biayaTransfer))}`}</b>
            </div>

            <div className="knnominal">
              <span>Bank tujuan</span>
              <PilihanDaftar
                id={`${formId}-bank`}
                label="Bank tujuan"
                opsi={daftarBank.map((b) => ({ kode: b.kode, label: b.nama }))}
                nilai={kodeBank}
                onChange={(kode) => {
                  setKodeBank(kode);
                  if (!kunciRefund.terkunci) kunciIdem.current = buatIdempotencyKeyTopup();
                }}
              />
            </div>

            <label className="knnominal">
              <span>Nomor rekening</span>
              <input
                className="inp"
                inputMode="numeric"
                value={nomorRekening}
                onChange={(e) => {
                  setNomorRekening(e.target.value);
                  setGalat('');
                  if (!kunciRefund.terkunci) kunciIdem.current = buatIdempotencyKeyTopup();
                }}
                placeholder="Contoh: 1234567890"
              />
            </label>

            <label className="knnominal">
              <span>Nama pemilik rekening</span>
              <input
                className="inp"
                value={namaPemilik}
                onChange={(e) => {
                  setNamaPemilik(e.target.value);
                  setGalat('');
                  if (!kunciRefund.terkunci) kunciIdem.current = buatIdempotencyKeyTopup();
                }}
                placeholder="Sesuai buku tabungan"
              />
            </label>

            {namaPemilik.trim().length >= 3 && (
              <div className="note" role="status">
                <span className="ico"><IconInfoCircle size={20} stroke={1.8} aria-hidden="true" /></span>
                <div className="tx">
                  <b>{namaCocok ? 'Nama cocok dengan akun wali (verifikasi Super Admin)' : 'Nama berbeda dengan akun wali (verifikasi Super Admin)'}</b>
                  <span>
                    Saldo murid akan langsung diamankan saat pengajuan dikirim, lalu diverifikasi oleh Super Admin sebelum dana ditransfer ke rekening tujuan.
                  </span>
                </div>
              </div>
            )}

            <label className="knnominal">
              <span>Catatan (opsional)</span>
              <input
                className="inp"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
              />
            </label>
          </form>
        </DialogWali>
      )}

      <Snackbar
        open={Boolean(notifikasi)}
        autoHideDuration={4500}
        onClose={() => setNotifikasi('')}
        message={notifikasi}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </>
  );
};

export default PengembalianSaldoWali;
