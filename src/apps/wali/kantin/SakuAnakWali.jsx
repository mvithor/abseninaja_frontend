// Bagian Saku Penyisihan (Pockets) anak pada Portal Orang Tua / Wali.
// Semua wali dapat memantau saku anak; hanya wali utama yang dapat membuat, mengubah,
// mengunci/membuka kunci, memindahkan dana, dan menutup saku anak.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel } from '@mui/material';
import { IconInfoCircle, IconLock, IconLockOpen, IconPigMoney, IconPlus } from '@tabler/icons-react';
import { Galat, Rangka } from 'src/apps/wali/data-anak/Keadaan';
import { Kosong } from 'src/apps/wali/pantau/komponen';
import { BATAS_KANTIN, buatKunciIdempotensi, formatRupiah, pesanGalatKantin } from 'src/apps/admin-kantin/kantin';
import { useKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import {
  DAFTAR_BANK_OUTBOUND_OPSI,
  KATEGORI_SAKU_OPSI,
  MAKS_SAKU_AKTIF_PER_DOMPET,
  PRESET_NOMINAL_SAKU,
  bangunPayloadSimpanSaku,
  labelKategoriSaku,
  sasaranCairTabunganSemester,
  sasaranPindahDanaSaku,
  validasiCairkanTabunganSemester,
  validasiPindahDanaSaku,
  validasiSimpanSaku,
  validasiTutupSaku,
} from 'src/apps/murid-edupay/aturanEdupayMurid';
import { pesanBaca } from './dataKantin';
import {
  useBuatSakuAnak,
  useCairkanTabunganSemesterAnak,
  usePindahDanaSakuAnak,
  useSakuAnak,
  useTutupSakuAnak,
  useUbahSakuAnak,
} from './useKantinWali';

const SakuAnakWali = ({ siswaId, dompet, isWaliUtama, muatAnak, onNotifikasi }) => {
  const q = useSakuAnak(siswaId);
  const data = q.data;
  const dompetNonaktif = dompet?.is_aktif === false;

  const [dialogForm, setDialogForm] = useState(null); // null | { mode: 'buat' | 'ubah', saku? }
  const [namaSaku, setNamaSaku] = useState('');
  const [kategoriSaku, setKategoriSaku] = useState('TABUNGAN');
  const [targetNominal, setTargetNominal] = useState('');
  const [dikunciWali, setDikunciWali] = useState(false);
  const [galatForm, setGalatForm] = useState('');

  const [dialogPindah, setDialogPindah] = useState(null); // null | { saku, arah }
  const [nominalPindah, setNominalPindah] = useState('');
  const [catatanPindah, setCatatanPindah] = useState('');
  const [galatPindah, setGalatPindah] = useState('');

  const [dialogTutup, setDialogTutup] = useState(null); // null | saku
  const [catatanTutup, setCatatanTutup] = useState('');
  const [galatTutup, setGalatTutup] = useState('');
  const [galatKunci, setGalatKunci] = useState('');

  // Tahap 4: Pencairan Berkala Tabungan Akhir Semester (wajib verifikasi Super Admin)
  const [dialogCairSem, setDialogCairSem] = useState(null); // null | saku
  const [bankSem, setBankSem] = useState('BCA');
  const [rekSem, setRekSem] = useState('');
  const [namaRekSem, setNamaRekSem] = useState('');
  const [catatanSem, setCatatanSem] = useState('');
  const [galatSem, setGalatSem] = useState('');

  const buatMut = useBuatSakuAnak(siswaId);
  const ubahMut = useUbahSakuAnak(siswaId);
  const tutupMut = useTutupSakuAnak(siswaId);
  const cairSemMut = useCairkanTabunganSemesterAnak(siswaId, {
    onBerhasil: (res, { sudahTercatat }) => {
      setGalatSem('');
      setDialogCairSem(null);
      onNotifikasi?.(
        sudahTercatat
          ? 'Pengajuan pencairan tabungan semester identik sudah tercatat.'
          : res?.msg || 'Pengajuan pencairan tabungan akhir semester berhasil dikirim untuk verifikasi Super Admin.',
      );
    },
    onGagal: (err, { belumPasti, pesan }) => {
      if (belumPasti) {
        setGalatSem(pesan);
        return;
      }
      setGalatSem(pesanGalatKantin(err, 'Gagal mengajukan pencairan tabungan semester.'));
    },
  });
  const pindahMut = usePindahDanaSakuAnak(siswaId, {
    onBerhasil: (res, { sudahTercatat }) => {
      setGalatPindah('');
      setDialogPindah(null);
      onNotifikasi?.(
        sudahTercatat
          ? 'Perpindahan dana saku identik sudah tercatat sebelumnya.'
          : res?.msg || 'Perpindahan dana saku anak berhasil diproses.',
      );
    },
    onGagal: (err, { belumPasti, pesan }) => {
      if (belumPasti) {
        setGalatPindah(pesan);
        return;
      }
      setGalatPindah(pesanGalatKantin(err, 'Gagal memindahkan dana saku anak.'));
    },
  });

  const sasaranPindah = dialogPindah?.saku
    ? sasaranPindahDanaSaku({
        siswaId,
        sakuId: dialogPindah.saku.id,
        arah: dialogPindah.arah,
        nominal: Number(String(nominalPindah || '').replace(/\D/g, '') || 0),
      })
    : null;
  const kunciPindah = useKunciHasilTidakPasti(sasaranPindah);
  const sasaranCairSem = dialogCairSem
    ? sasaranCairTabunganSemester({
        siswaId,
        sakuId: dialogCairSem.id,
        kodeBank: bankSem,
        nomorRekening: rekSem,
      })
    : null;
  const kunciCairSem = useKunciHasilTidakPasti(sasaranCairSem);

  const muatUlang = () => {
    if (q.error?.response?.status === 404) muatAnak?.();
    q.refetch();
  };

  if (q.isPending) return <Rangka tinggi={[160]} />;
  if (!data) return <Galat pesan={pesanBaca(q.error, 'Data saku anak gagal dimuat.')} onAksi={muatUlang} />;

  const daftarSaku = data.items || [];
  const biayaTransfer = Number(data.biaya_transfer ?? 2500);
  const jendelaTabungan = data.jendela_cair_tabungan || null;
  const jendelaTerbuka = Boolean(jendelaTabungan?.terbuka_sekarang);
  const saldoUtama = Number(data.saldo_utama ?? dompet?.saldo ?? 0);
  const totalSaku = Number(data.total_saldo_saku ?? 0);
  const maksSaku = Number(data.maks_saku_aktif ?? MAKS_SAKU_AKTIF_PER_DOMPET);
  const bisaKelola = Boolean(isWaliUtama) && !dompetNonaktif;

  const bukaBuat = () => {
    setNamaSaku('');
    setKategoriSaku('TABUNGAN');
    setTargetNominal('');
    setDikunciWali(false);
    setGalatForm('');
    setDialogForm({ mode: 'buat' });
  };

  const bukaUbah = (saku) => {
    setNamaSaku(saku.nama_saku || '');
    setKategoriSaku(saku.kategori || 'TABUNGAN');
    setTargetNominal(saku.target_nominal ? String(saku.target_nominal) : '');
    setDikunciWali(Boolean(saku.dikunci_wali));
    setGalatForm('');
    setDialogForm({ mode: 'ubah', saku });
  };

  const bukaPindah = (saku, arah) => {
    setNominalPindah('');
    setCatatanPindah('');
    setGalatPindah('');
    setDialogPindah({ saku, arah });
  };

  const bukaTutup = (saku) => {
    setCatatanTutup('');
    setGalatTutup('');
    setDialogTutup(saku);
  };

  const bukaCairSem = (saku) => {
    setBankSem('BCA');
    setRekSem('');
    setNamaRekSem('');
    setCatatanSem('');
    setGalatSem('');
    setDialogCairSem(saku);
  };

  const handleSubmitCairSem = (e) => {
    e.preventDefault();
    if (!dialogCairSem) return;
    const galat = validasiCairkanTabunganSemester({
      jendela: jendelaTabungan,
      saku: dialogCairSem,
      dompet,
      kode_bank: bankSem,
      nomor_rekening: rekSem,
      nama_pemilik_rekening: namaRekSem,
      biayaTransfer,
      catatan: catatanSem,
      kirimUlang: kunciCairSem.terkunci,
    });
    if (galat) {
      setGalatSem(galat);
      return;
    }
    setGalatSem('');
    const catatanBersih = String(catatanSem || '').trim();
    cairSemMut.ajukan({
      sakuId: dialogCairSem.id,
      payload: {
        kode_bank: bankSem.toUpperCase(),
        nomor_rekening: rekSem.replace(/\D/g, ''),
        nama_pemilik_rekening: namaRekSem.trim(),
        idempotency_key: buatKunciIdempotensi('wali-cair-sem'),
        ...(catatanBersih ? { catatan: catatanBersih } : {}),
      },
    });
  };

  const handleToggleKunci = (saku) => {
    if (!bisaKelola || ubahMut.isPending) return;
    setGalatKunci('');
    ubahMut.mutate(
      { sakuId: saku.id, payload: { dikunci_wali: !saku.dikunci_wali } },
      {
        onSuccess: () => {
          onNotifikasi?.(
            saku.dikunci_wali
              ? `Kunci saku "${saku.nama_saku}" dibuka.`
              : `Saku "${saku.nama_saku}" dikunci dari penarikan murid.`,
          );
        },
        onError: (err) => setGalatKunci(pesanGalatKantin(err, 'Gagal mengubah status kunci saku.')),
      },
    );
  };

  const handleSimpanForm = (e) => {
    e.preventDefault();
    const galat = validasiSimpanSaku({
      namaSaku,
      kategori: kategoriSaku,
      targetNominal,
      dikunciWali,
      daftarSakuAktif: daftarSaku,
      sakuIdDiedit: dialogForm?.mode === 'ubah' ? dialogForm.saku?.id : null,
      peran: 'wali_utama',
      dompet,
    });
    if (galat) {
      setGalatForm(galat);
      return;
    }
    setGalatForm('');
    const payload = bangunPayloadSimpanSaku({
      namaSaku,
      kategori: kategoriSaku,
      targetNominal,
      dikunciWali,
      peran: 'wali_utama',
    });
    if (dialogForm.mode === 'ubah') {
      ubahMut.mutate(
        { sakuId: dialogForm.saku.id, payload },
        {
          onSuccess: (res) => {
            setDialogForm(null);
            onNotifikasi?.(res?.msg || 'Data saku anak berhasil diperbarui.');
          },
          onError: (err) => setGalatForm(pesanGalatKantin(err, 'Gagal memperbarui data saku anak.')),
        },
      );
    } else {
      buatMut.mutate(payload, {
        onSuccess: (res) => {
          setDialogForm(null);
          onNotifikasi?.(res?.msg || 'Saku anak berhasil dibuat.');
        },
        onError: (err) => setGalatForm(pesanGalatKantin(err, 'Gagal membuat saku anak.')),
      });
    }
  };

  const handleSubmitPindah = (e) => {
    e.preventDefault();
    if (!dialogPindah?.saku) return;
    const teksNominal = String(nominalPindah || '').replace(/\D/g, '');
    const galat = validasiPindahDanaSaku({
      arah: dialogPindah.arah,
      nominal: teksNominal,
      saku: dialogPindah.saku,
      saldoUtama,
      dompet,
      peran: 'wali_utama',
      catatan: catatanPindah,
      kirimUlang: kunciPindah.terkunci,
    });
    if (galat) {
      setGalatPindah(galat);
      return;
    }
    setGalatPindah('');
    const catatanBersih = String(catatanPindah || '').trim();
    pindahMut.ajukan({
      sakuId: dialogPindah.saku.id,
      payload: {
        arah: dialogPindah.arah,
        nominal: Math.trunc(Number(teksNominal)),
        idempotency_key: buatKunciIdempotensi('wali-saku'),
        ...(catatanBersih ? { catatan: catatanBersih } : {}),
      },
    });
  };

  const handleSubmitTutup = (e) => {
    e.preventDefault();
    if (!dialogTutup) return;
    const galat = validasiTutupSaku({
      saku: dialogTutup,
      dompet,
      peran: 'wali_utama',
      catatan: catatanTutup,
    });
    if (galat) {
      setGalatTutup(galat);
      return;
    }
    setGalatTutup('');
    const catatanBersih = String(catatanTutup || '').trim();
    tutupMut.mutate(
      {
        sakuId: dialogTutup.id,
        payload: {
          idempotency_key: buatKunciIdempotensi('wali-tutup-saku'),
          ...(catatanBersih ? { catatan: catatanBersih } : {}),
        },
      },
      {
        onSuccess: (res) => {
          setDialogTutup(null);
          onNotifikasi?.(res?.msg || 'Saku anak ditutup dan sisa saldo dikembalikan ke Saku Utama.');
        },
        onError: (err) => setGalatTutup(pesanGalatKantin(err, 'Gagal menutup saku anak.')),
      },
    );
  };

  const sedangSimpanForm = buatMut.isPending || ubahMut.isPending;

  return (
    <section className="kt knsaku" aria-label="Saku penyisihan anak">
      <div className="kntag-bar">
        <div>
          <h3>Saku Penyisihan (Pockets)</h3>
          <span className="mt-s">
            {`Total di saku: ${formatRupiah(totalSaku)} (${daftarSaku.length}/${maksSaku} saku aktif)`}
          </span>
        </div>
        {isWaliUtama && (
          <button
            type="button"
            className="btn-p"
            disabled={!bisaKelola || daftarSaku.length >= maksSaku}
            onClick={bukaBuat}
          >
            <IconPlus size={16} aria-hidden="true" />
            Buat saku
          </button>
        )}
      </div>

      {jendelaTerbuka && (
        <div className="note" role="status">
          <span className="ico"><IconInfoCircle size={20} stroke={1.8} aria-hidden="true" /></span>
          <div className="tx">
            <span>
              {`Jendela pencairan tabungan akhir semester sedang dibuka oleh sekolah.${jendelaTabungan?.catatan ? ` (${jendelaTabungan.catatan})` : ''}`}
            </span>
          </div>
        </div>
      )}

      {!isWaliUtama && (
        <div className="note" role="status">
          <span className="ico"><IconInfoCircle size={20} stroke={1.8} aria-hidden="true" /></span>
          <div className="tx">
            <span>Pengelolaan, penguncian, dan perpindahan dana saku anak hanya dapat dilakukan oleh wali utama.</span>
          </div>
        </div>
      )}

      {galatKunci && <p className="kngalat" role="alert">{galatKunci}</p>}

      {daftarSaku.length === 0 ? (
        <Kosong ikon={IconPigMoney} judul="Belum ada saku penyisihan">
          Pisahkan dana tabungan, koperasi, atau kegiatan sekolah agar tidak terpotong saat jajan di kantin.
        </Kosong>
      ) : (
        <div className="knsaku-grid">
          {daftarSaku.map((saku) => (
            <article key={saku.id} className="knsaku-card">
              <div className="knsaku-head">
                <span className="tg">{labelKategoriSaku(saku.kategori)}</span>
                {saku.dikunci_wali ? (
                  <span className="tg kntag-tunggu">Dikunci wali utama</span>
                ) : (
                  <span className="tg">Dikelola bersama</span>
                )}
              </div>
              <b className="knsaku-nama">{saku.nama_saku}</b>
              <b className="knsaku-saldo">{formatRupiah(saku.saldo)}</b>
              {saku.target_nominal ? (
                <div className="knsaku-target">
                  <small>{`Target ${formatRupiah(saku.target_nominal)} (${saku.progres_persen ?? 0}%)`}</small>
                  <div className="pg" aria-hidden="true"><i style={{ width: `${saku.progres_persen ?? 0}%` }} /></div>
                </div>
              ) : (
                <small className="mt-s">Tanpa target nominal</small>
              )}
              {isWaliUtama && (
                <div className="knsaku-aksi">
                  <button type="button" className="btn-s" disabled={!bisaKelola} onClick={() => bukaPindah(saku, 'ISI_SAKU')}>
                    Isi
                  </button>
                  <button
                    type="button"
                    className="btn-s"
                    disabled={!bisaKelola || Number(saku.saldo) <= 0}
                    onClick={() => bukaPindah(saku, 'TARIK_SAKU')}
                  >
                    Tarik
                  </button>
                  <button
                    type="button"
                    className="btn-s"
                    disabled={!bisaKelola || ubahMut.isPending}
                    onClick={() => handleToggleKunci(saku)}
                  >
                    {saku.dikunci_wali ? (
                      <>
                        <IconLockOpen size={15} aria-hidden="true" />
                        Buka kunci
                      </>
                    ) : (
                      <>
                        <IconLock size={15} aria-hidden="true" />
                        Kunci
                      </>
                    )}
                  </button>
                  <button type="button" className="btn-s" disabled={!bisaKelola} onClick={() => bukaUbah(saku)}>
                    Ubah
                  </button>
                  <button type="button" className="btn-s" disabled={!bisaKelola} onClick={() => bukaTutup(saku)}>
                    Tutup
                  </button>
                  {jendelaTerbuka && String(saku.kategori || '').toUpperCase() === 'TABUNGAN' && Number(saku.saldo || 0) > biayaTransfer && (
                    <button type="button" className="btn-p" disabled={!bisaKelola} onClick={() => bukaCairSem(saku)}>
                      Cairkan semester
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Dialog Buat / Ubah Saku Anak */}
      <Dialog
        open={Boolean(dialogForm)}
        onClose={() => !sedangSimpanForm && setDialogForm(null)}
        maxWidth="xs"
        fullWidth
      >
        <form onSubmit={handleSimpanForm} noValidate>
          <DialogTitle>{dialogForm?.mode === 'ubah' ? 'Ubah Saku Anak' : 'Buat Saku Anak'}</DialogTitle>
          <DialogContent dividers className="bw knform" style={{ display: 'flex', flexDirection: 'column' }}>
            {galatForm && <p className="kngalat" role="alert">{galatForm}</p>}
            <label className="knnominal" htmlFor="wali-nama-saku">
              Nama saku
              <input
                id="wali-nama-saku"
                type="text"
                maxLength={60}
                value={namaSaku}
                onChange={(e) => setNamaSaku(e.target.value)}
                placeholder="Contoh: Study Tour Semester 2"
              />
            </label>
            <div className="knbank-wrap">
              <span className="mt-s">Kategori saku</span>
              <div className="knpreset">
                {KATEGORI_SAKU_OPSI.map((kat) => (
                  <button
                    key={kat.kode}
                    type="button"
                    className="btn-s"
                    aria-pressed={kategoriSaku === kat.kode}
                    onClick={() => setKategoriSaku(kat.kode)}
                  >
                    {kat.label}
                  </button>
                ))}
              </div>
            </div>
            <label className="knnominal" htmlFor="wali-target-saku">
              Target nominal (opsional, Rp)
              <input
                id="wali-target-saku"
                type="text"
                inputMode="numeric"
                value={targetNominal}
                onChange={(e) => setTargetNominal(e.target.value.replace(/\D/g, ''))}
                placeholder="Kosongkan jika tanpa target"
              />
            </label>
            <FormControlLabel
              control={
                <Checkbox
                  checked={dikunciWali}
                  onChange={(e) => setDikunciWali(e.target.checked)}
                />
              }
              label="Kunci saku (anak tetap bisa menabung, tetapi tidak bisa menarik atau menutup sendiri)"
            />
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <button type="button" className="btn-s" disabled={sedangSimpanForm} onClick={() => setDialogForm(null)}>
              Batal
            </button>
            <button type="submit" className="btn-p" disabled={sedangSimpanForm}>
              {sedangSimpanForm ? 'Menyimpan...' : 'Simpan'}
            </button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Dialog Pindah Dana Saku Anak */}
      <Dialog
        open={Boolean(dialogPindah)}
        onClose={() => !pindahMut.isPending && setDialogPindah(null)}
        maxWidth="xs"
        fullWidth
      >
        <form onSubmit={handleSubmitPindah} noValidate>
          <DialogTitle>
            {dialogPindah?.arah === 'TARIK_SAKU'
              ? `Tarik dari ${dialogPindah?.saku?.nama_saku || 'Saku'}`
              : `Isi ke ${dialogPindah?.saku?.nama_saku || 'Saku'}`}
          </DialogTitle>
          <DialogContent dividers className="bw knform" style={{ display: 'flex', flexDirection: 'column' }}>
            <span className="mt-s">
              {dialogPindah?.arah === 'TARIK_SAKU'
                ? `Saldo tersedia di saku: ${formatRupiah(dialogPindah?.saku?.saldo ?? 0)}`
                : `Saldo tersedia di Saku Utama: ${formatRupiah(saldoUtama)}`}
            </span>
            {kunciPindah.entri && <div className="knpesan" role="status">{kunciPindah.entri.pesan}</div>}
            {galatPindah && <p className="kngalat" role="alert">{galatPindah}</p>}
            <label className="knnominal" htmlFor="wali-pindah-nominal">
              Nominal (Rp)
              <input
                id="wali-pindah-nominal"
                type="text"
                inputMode="numeric"
                value={nominalPindah}
                onChange={(e) => setNominalPindah(e.target.value.replace(/\D/g, ''))}
                placeholder="Contoh: 25000"
              />
            </label>
            <div className="knpreset">
              {PRESET_NOMINAL_SAKU.map((n) => (
                <button
                  key={n}
                  type="button"
                  className="btn-s"
                  onClick={() => setNominalPindah(String(n))}
                >
                  {formatRupiah(n)}
                </button>
              ))}
            </div>
            <label className="knnominal" htmlFor="wali-pindah-catatan">
              Catatan (opsional)
              <input
                id="wali-pindah-catatan"
                type="text"
                maxLength={BATAS_KANTIN.CATATAN_MAX}
                value={catatanPindah}
                onChange={(e) => setCatatanPindah(e.target.value)}
                placeholder="Misal: Alokasi tabungan mingguan"
              />
            </label>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <button type="button" className="btn-s" disabled={pindahMut.isPending} onClick={() => setDialogPindah(null)}>
              Batal
            </button>
            <button type="submit" className="btn-p" disabled={pindahMut.isPending}>
              {pindahMut.isPending ? 'Memproses...' : 'Konfirmasi'}
            </button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Dialog Tutup Saku Anak */}
      <Dialog
        open={Boolean(dialogTutup)}
        onClose={() => !tutupMut.isPending && setDialogTutup(null)}
        maxWidth="xs"
        fullWidth
      >
        <form onSubmit={handleSubmitTutup} noValidate>
          <DialogTitle>{`Tutup saku "${dialogTutup?.nama_saku || ''}"`}</DialogTitle>
          <DialogContent dividers className="bw knform" style={{ display: 'flex', flexDirection: 'column' }}>
            {galatTutup && <p className="kngalat" role="alert">{galatTutup}</p>}
            <p className="knpesan">
              {Number(dialogTutup?.saldo || 0) > 0
                ? `Seluruh sisa saldo sebesar ${formatRupiah(dialogTutup.saldo)} akan dikembalikan otomatis ke Saku Utama anak.`
                : 'Saku bersaldo Rp 0 ini akan ditutup dari daftar saku aktif anak.'}
            </p>
            <label className="knnominal" htmlFor="wali-tutup-catatan">
              Catatan penutupan (opsional)
              <input
                id="wali-tutup-catatan"
                type="text"
                maxLength={BATAS_KANTIN.CATATAN_MAX}
                value={catatanTutup}
                onChange={(e) => setCatatanTutup(e.target.value)}
                placeholder="Misal: Dana sudah selesai digunakan"
              />
            </label>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <button type="button" className="btn-s" disabled={tutupMut.isPending} onClick={() => setDialogTutup(null)}>
              Batal
            </button>
            <button type="submit" className="btn-p" disabled={tutupMut.isPending}>
              {tutupMut.isPending ? 'Menutup...' : 'Tutup saku'}
            </button>
          </DialogActions>
        </form>
      </Dialog>
      {/* Dialog Pencairan Berkala Tabungan Akhir Semester (Tahap 4) */}
      <Dialog
        open={Boolean(dialogCairSem)}
        onClose={() => !cairSemMut.isPending && setDialogCairSem(null)}
        maxWidth="xs"
        fullWidth
      >
        <form onSubmit={handleSubmitCairSem} noValidate>
          <DialogTitle>{`Cairkan Saku Tabungan "${dialogCairSem?.nama_saku || ''}"`}</DialogTitle>
          <DialogContent dividers className="bw knform" style={{ display: 'flex', flexDirection: 'column' }}>
            <span className="mt-s">
              {`Saldo tabungan: ${formatRupiah(dialogCairSem?.saldo ?? 0)} · Biaya transfer bank ${formatRupiah(biayaTransfer)} · Diverifikasi Super Admin sebelum transfer.`}
            </span>
            {kunciCairSem.entri && <div className="knpesan" role="status">{kunciCairSem.entri.pesan}</div>}
            {galatSem && <p className="kngalat" role="alert">{galatSem}</p>}
            <div className="knbank-wrap">
              <span className="mt-s">Bank tujuan rekening wali</span>
              <div className="knpreset">
                {DAFTAR_BANK_OUTBOUND_OPSI.map((b) => (
                  <button
                    key={b.kode}
                    type="button"
                    className="btn-s"
                    aria-pressed={bankSem === b.kode}
                    onClick={() => setBankSem(b.kode)}
                  >
                    {b.kode}
                  </button>
                ))}
              </div>
            </div>
            <label className="knnominal" htmlFor="wali-sem-rek">
              Nomor rekening wali (6-25 digit)
              <input
                id="wali-sem-rek"
                type="text"
                inputMode="numeric"
                maxLength={25}
                value={rekSem}
                onChange={(e) => setRekSem(e.target.value.replace(/\D/g, '').slice(0, 25))}
                placeholder="Contoh: 1234567890"
              />
            </label>
            <label className="knnominal" htmlFor="wali-sem-nama">
              Nama pemilik rekening
              <input
                id="wali-sem-nama"
                type="text"
                maxLength={150}
                value={namaRekSem}
                onChange={(e) => setNamaRekSem(e.target.value)}
                placeholder="Sesuai buku tabungan wali"
              />
            </label>
            <label className="knnominal" htmlFor="wali-sem-catatan">
              Catatan (opsional)
              <input
                id="wali-sem-catatan"
                type="text"
                maxLength={BATAS_KANTIN.CATATAN_MAX}
                value={catatanSem}
                onChange={(e) => setCatatanSem(e.target.value)}
                placeholder="Misal: Pencairan tabungan semester genap"
              />
            </label>
          </DialogContent>
          <DialogActions sx={{ px: 3, py: 2 }}>
            <button type="button" className="btn-s" disabled={cairSemMut.isPending} onClick={() => setDialogCairSem(null)}>
              Batal
            </button>
            <button type="submit" className="btn-p" disabled={cairSemMut.isPending}>
              {cairSemMut.isPending ? 'Mengirim...' : 'Ajukan pencairan'}
            </button>
          </DialogActions>
        </form>
      </Dialog>
    </section>
  );
};

SakuAnakWali.propTypes = {
  siswaId: PropTypes.string.isRequired,
  dompet: PropTypes.object,
  isWaliUtama: PropTypes.bool,
  muatAnak: PropTypes.func,
  onNotifikasi: PropTypes.func,
};

export default SakuAnakWali;
