import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { formatTanggalWaktu, isKonflik, pesanGalat, STATUS_PERANGKAT, WAKA_API } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { KUNCI_SETELAH_VALIDASI } from './kanalValidasi';

const MIN_CATATAN = 10;
const MAX_CATATAN = 1000;

export const InfoDokumen = ({ dokumen, timezone }) => (
  <dl className="wif">
    <dt>Versi</dt>
    <dd>{dokumen.versi_terakhir ? `v${dokumen.versi_terakhir}` : '-'}</dd>
    <dt>Diunggah</dt>
    <dd>{formatTanggalWaktu(dokumen.diunggah_pada, timezone)}</dd>
    <dt>Tenggat</dt>
    <dd>{dokumen.deadline ? formatTanggalWaktu(dokumen.deadline, timezone) : 'Belum diatur'}</dd>
    <dt>Berkas</dt>
    <dd>{dokumen.file?.nama || '-'}</dd>
  </dl>
);

InfoDokumen.propTypes = { dokumen: PropTypes.object.isRequired, timezone: PropTypes.string };

// Form keputusan validasi (setujui / minta revisi) untuk satu dokumen berstatus menunggu_validasi.
const FormValidasi = ({
  dokumen, timezone, onSuccess, onBatal, onSibuk, onKonflik, tanpaBerkas = false, pratinjau = 'ada', onUlangPratinjau,
}) => {
  const queryClient = useQueryClient();
  const [keputusan, setKeputusan] = useState('');
  const [catatan, setCatatan] = useState('');
  const [konfirmasiSetuju, setKonfirmasiSetuju] = useState(false);
  const [error, setError] = useState('');
  // Penjaga sinkron: klik ganda sebelum render berikutnya tetap satu permintaan.
  const mengirimRef = useRef(false);

  const isRevisi = keputusan === STATUS_PERANGKAT.PERLU_REVISI;
  const isSetujui = keputusan === STATUS_PERANGKAT.DISETUJUI;
  const panjangCatatan = catatan.trim().length;
  const catatanKurang = isRevisi && panjangCatatan < MIN_CATATAN;
  // Setujui menunggu pratinjau memastikan berkasnya ada; minta revisi tidak bergantung pada berkas.
  const bisaSetujui = !tanpaBerkas && pratinjau === 'ada';
  const konfirmasi = konfirmasiSetuju && bisaSetujui;

  const mutation = useMutation({
    mutationKey: ['validasiPerangkatAjar'],
    // Tanpa jaringan permintaan gagal dengan pesan, tidak ditunda lalu terkirim sendiri nanti.
    networkMode: 'always',
    mutationFn: async () => {
      const res = await axiosInstance.post(`${WAKA_API}/perangkat-ajar/dokumen/${dokumen.id}/validasi`, {
        keputusan,
        catatan: catatan.trim() || null,
      });
      return res.data;
    },
    onSuccess: (data) => {
      KUNCI_SETELAH_VALIDASI.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }));
      onSuccess(
        data?.msg ||
          (isSetujui ? `${dokumen.jenis?.label} disetujui` : `Permintaan revisi ${dokumen.jenis?.label} dikirim ke guru`),
        keputusan,
      );
    },
    onError: (err) => {
      setKonfirmasiSetuju(false);
      const pesan = pesanGalat(err, 'Terjadi kesalahan saat menyimpan validasi');
      // 409: dokumen sudah divalidasi Waka lain atau semester diarsipkan; segarkan data.
      if (isKonflik(err)) {
        queryClient.invalidateQueries({ queryKey: ['waka-perangkat-guru-detail'] });
        queryClient.invalidateQueries({ queryKey: ['waka-perangkat-guru-list'] });
        queryClient.invalidateQueries({ queryKey: ['waka-perangkat-ringkasan'] });
        // Sesudah disegarkan form bisa hilang; pesannya dititipkan ke pop up supaya tetap terbaca.
        onKonflik?.(pesan);
      }
      setError(pesan);
    },
    onSettled: () => {
      mengirimRef.current = false;
      onSibuk?.(false);
    },
  });

  const handleKeputusan = (e) => {
    setKeputusan(e.target.value);
    setKonfirmasiSetuju(false);
    setError('');
  };

  const handleSimpan = () => {
    if (!keputusan) {
      setError('Pilih keputusan validasi terlebih dahulu');
      return;
    }
    if (catatanKurang) {
      setError(`Catatan revisi wajib diisi minimal ${MIN_CATATAN} karakter`);
      return;
    }
    if (isSetujui && !bisaSetujui) return;
    // Persetujuan mengunci dokumen, jadi minta konfirmasi sekali lagi.
    if (isSetujui && !konfirmasiSetuju) {
      setKonfirmasiSetuju(true);
      return;
    }
    if (mengirimRef.current) return;
    mengirimRef.current = true;
    setError('');
    onSibuk?.(true);
    mutation.mutate();
  };

  let labelKirim = 'Setujui dokumen';
  if (mutation.isPending) labelKirim = 'Menyimpan...';
  else if (isRevisi) labelKirim = 'Kirim permintaan revisi';
  else if (konfirmasi) labelKirim = 'Ya, setujui';

  return (
    <>
      <InfoDokumen dokumen={dokumen} timezone={timezone} />

      {dokumen.versi_terakhir > 1 && (
        <p className="tg-pra">
          Ini unggahan ulang setelah revisi. Lihat catatan sebelumnya di Riwayat Versi pada halaman detail guru.
        </p>
      )}

      <fieldset className="wkp-f">
        <legend>Keputusan</legend>
        {[[STATUS_PERANGKAT.DISETUJUI, 'Setujui'], [STATUS_PERANGKAT.PERLU_REVISI, 'Minta revisi']].map(([nilai, label]) => (
          <label className="wpil" key={nilai}>
            <input type="radio" name="w-kep" value={nilai} checked={keputusan === nilai} onChange={handleKeputusan} />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>

      <div className="wct">
        <label htmlFor="w-cat">{isRevisi ? 'Catatan (wajib diisi)' : 'Catatan (opsional)'}</label>
        <textarea
          className="txa"
          id="w-cat"
          rows={5}
          maxLength={MAX_CATATAN}
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          placeholder={isRevisi ? 'Tulis bagian yang perlu diperbaiki' : 'Catatan tambahan untuk guru'}
          aria-invalid={Boolean(error) && catatanKurang}
          aria-describedby="w-hit w-err"
        />
        <small id="w-hit">
          {panjangCatatan}/{MAX_CATATAN}
          {isRevisi && ` · minimal ${MIN_CATATAN} karakter`}
        </small>
        <p className="werr" id="w-err" role="alert">{error}</p>
      </div>

      {isRevisi && <p className="tg-pra">Guru akan bisa mengunggah ulang dokumen ini setelah catatan dikirim.</p>}
      {tanpaBerkas && <p className="tg-pra" role="status">Berkas dokumen ini tidak ditemukan, jadi tidak bisa disetujui.</p>}
      {!tanpaBerkas && pratinjau === 'memuat' && isSetujui && (
        <p className="tg-pra" role="status">Berkas masih dimuat. Setujui aktif sesudah pratinjaunya tampil.</p>
      )}
      {!tanpaBerkas && pratinjau === 'gagal' && (
        <>
          <p className="tg-pra awas" role="status">Pratinjau berkas gagal dimuat, jadi dokumen belum bisa disetujui.</p>
          <button type="button" className="dabt lunak wk-tutup" onClick={onUlangPratinjau}>Muat ulang pratinjau</button>
        </>
      )}
      {konfirmasi && (
        <p className="tg-awas" role="status">
          <span>
            Dokumen akan terkunci dan guru tidak bisa mengunggah ulang. Klik <strong>Ya, setujui</strong> untuk melanjutkan.
          </span>
        </p>
      )}

      <div className="wsd-f">
        <button type="button" className="dabt lunak wk-tutup" onClick={onBatal} disabled={mutation.isPending}>Batal</button>
        <button type="button" className="dabt utama" onClick={handleSimpan} disabled={!keputusan || mutation.isPending || (!isRevisi && !bisaSetujui)}>
          {labelKirim}
        </button>
      </div>
    </>
  );
};

FormValidasi.propTypes = {
  dokumen: PropTypes.object.isRequired,
  timezone: PropTypes.string,
  onSuccess: PropTypes.func.isRequired,
  onBatal: PropTypes.func.isRequired,
  onSibuk: PropTypes.func,
  onKonflik: PropTypes.func,
  tanpaBerkas: PropTypes.bool,
  // Keadaan pratinjau berkas: 'memuat', 'ada', atau 'gagal' (sebab selain berkas tidak ada).
  pratinjau: PropTypes.oneOf(['memuat', 'ada', 'gagal']),
  onUlangPratinjau: PropTypes.func,
};

export default FormValidasi;
